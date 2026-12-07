"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { canManageRoleTarget, getManagedFolderIds, getUserRoleInOrg } from "@/lib/data/organizations";
import { canUserAccessFile } from "@/lib/data/file-access";
import { logAuditEvent } from "@/lib/data/audit-log";

export type ActionResult = { success: true } | { success: false; error: string };
export type CreateOrgResult = { success: true; id: string } | { success: false; error: string };

const SIGN_IN_ERROR = "You must be signed in.";
const NOT_FOUND_ERROR = "Not found.";
const NOT_ALLOWED_ERROR = "You don't have permission to do that.";

function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === "23505";
}

function revalidateDashboard() {
  revalidatePath("/dashboard", "layout");
}

function parseFolderGrants(
  formData: FormData,
  managed: "all" | string[],
): { folderIds: string[]; manageFolderIds: string[] } | { error: string } {
  const submittedFolderIds = formData.getAll("folderIds").map(String);
  const submittedManageFolderIds = formData.getAll("manageFolderIds").map(String);
  const folderIds = Array.from(new Set([...submittedFolderIds, ...submittedManageFolderIds]));
  const manageFolderIds = Array.from(new Set(submittedManageFolderIds));

  if (managed !== "all") {
    if (folderIds.length === 0) return { error: "Select at least one folder for this role." };
    if (!folderIds.every((id) => managed.includes(id))) {
      return { error: "You can only grant roles access to folders you manage." };
    }
  }

  return { folderIds, manageFolderIds };
}

async function canGrantExceptions(orgId: string, userId: string): Promise<boolean> {
  const access = await getUserRoleInOrg(orgId, userId);
  return access === "owner" || (access !== null && access.canGrantFileAccess);
}

async function canGrantExceptionForFile(orgId: string, userId: string, fileId: string): Promise<boolean> {
  if (await canGrantExceptions(orgId, userId)) return true;

  const managed = await getManagedFolderIds(orgId, userId);
  if (managed === "all") return true;
  if (managed.length === 0) return false;

  const supabase = createSupabaseServerClient();
  const { data: sharedFile } = await supabase
    .from("organization_shared_files")
    .select("folder_id")
    .eq("org_id", orgId)
    .eq("file_id", fileId)
    .maybeSingle();

  return sharedFile?.folder_id !== null && sharedFile?.folder_id !== undefined && managed.includes(sharedFile.folder_id);
}

export async function createOrganization(formData: FormData): Promise<CreateOrgResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { success: false, error: "Organization name is required." };

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("organizations")
    .insert({ name, owner_id: user.id })
    .select("id")
    .single();

  if (error || !data) return { success: false, error: "Could not create organization." };

  await logAuditEvent({
    eventType: "org_created",
    actorId: user.id,
    orgId: data.id,
    detail: { actorName: user.full_name, actorEmail: user.email, orgName: name },
  });

  revalidateDashboard();
  return { success: true, id: data.id };
}

export async function deleteOrganization(orgId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const access = await getUserRoleInOrg(orgId, user.id);
  if (access !== "owner") return { success: false, error: NOT_ALLOWED_ERROR };

  const supabase = createSupabaseServerClient();
  const { data: org } = await supabase.from("organizations").select("name").eq("id", orgId).maybeSingle();

  const { error } = await supabase.from("organizations").delete().eq("id", orgId);
  if (error) return { success: false, error: "Could not delete organization." };

  await logAuditEvent({
    eventType: "org_deleted",
    actorId: user.id,
    orgId: null,
    detail: { actorName: user.full_name, actorEmail: user.email, orgName: org?.name },
  });

  revalidateDashboard();
  return { success: true };
}

export async function createFolder(orgId: string, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const access = await getUserRoleInOrg(orgId, user.id);
  if (!access) return { success: false, error: NOT_ALLOWED_ERROR };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { success: false, error: "Folder name is required." };

  const rawParentId = String(formData.get("parentFolderId") ?? "").trim();
  const parentFolderId = rawParentId.length > 0 ? rawParentId : null;

  const isOwner = access === "owner";
  if (!isOwner) {
    if (!parentFolderId) return { success: false, error: NOT_ALLOWED_ERROR };
    const managed = await getManagedFolderIds(orgId, user.id);
    if (managed !== "all" && !managed.includes(parentFolderId)) {
      return { success: false, error: "You can only create folders inside folders you manage." };
    }
  }

  const supabase = createSupabaseServerClient();

  if (parentFolderId) {
    const { data: parent } = await supabase
      .from("organization_folders")
      .select("id")
      .eq("id", parentFolderId)
      .eq("org_id", orgId)
      .maybeSingle();
    if (!parent) return { success: false, error: "That parent folder doesn't belong to this organization." };
  }

  const { data: insertedFolder, error } = await supabase
    .from("organization_folders")
    .insert({ org_id: orgId, name, parent_folder_id: parentFolderId })
    .select("id")
    .single();

  if (error || !insertedFolder) {
    if (isUniqueViolation(error)) return { success: false, error: "A folder with that name already exists here." };
    return { success: false, error: "Could not create folder." };
  }

  await logAuditEvent({
    eventType: "folder_created",
    actorId: user.id,
    orgId,
    folderId: insertedFolder.id,
    detail: { actorName: user.full_name, actorEmail: user.email, folderName: name },
  });

  revalidateDashboard();
  return { success: true };
}

export async function deleteFolder(folderId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const supabase = createSupabaseServerClient();
  const { data: folder } = await supabase
    .from("organization_folders")
    .select("org_id, name")
    .eq("id", folderId)
    .maybeSingle();
  if (!folder) return { success: false, error: NOT_FOUND_ERROR };

  const managed = await getManagedFolderIds(folder.org_id, user.id);
  if (managed !== "all" && !managed.includes(folderId)) {
    return { success: false, error: NOT_ALLOWED_ERROR };
  }

  const { error } = await supabase.from("organization_folders").delete().eq("id", folderId);
  if (error) return { success: false, error: "Could not delete folder." };

  await logAuditEvent({
    eventType: "folder_deleted",
    actorId: user.id,
    orgId: folder.org_id,
    folderId: null,
    detail: { actorName: user.full_name, actorEmail: user.email, folderName: folder.name },
  });

  revalidateDashboard();
  return { success: true };
}

export async function createRole(orgId: string, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const access = await getUserRoleInOrg(orgId, user.id);
  if (!access) return { success: false, error: NOT_ALLOWED_ERROR };

  const managed = await getManagedFolderIds(orgId, user.id);
  if (managed !== "all" && managed.length === 0) return { success: false, error: NOT_ALLOWED_ERROR };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { success: false, error: "Role name is required." };

  const isOwner = access === "owner";
  const canManage = isOwner && formData.get("canManageMembers") === "on";
  const canGrant = isOwner && formData.get("canGrantFileAccess") === "on";

  const grants = parseFolderGrants(formData, managed);
  if ("error" in grants) return { success: false, error: grants.error };

  const supabase = createSupabaseServerClient();
  const { data: insertedRole, error } = await supabase
    .from("organization_roles")
    .insert({ org_id: orgId, name, can_manage_members: canManage, can_grant_file_access: canGrant })
    .select("id")
    .single();

  if (error || !insertedRole) {
    if (isUniqueViolation(error)) return { success: false, error: "A role with that name already exists." };
    return { success: false, error: "Could not create role." };
  }

  if (grants.folderIds.length > 0) {
    const { error: folderError } = await supabase.from("organization_role_folders").insert(
      grants.folderIds.map((folderId) => ({
        role_id: insertedRole.id,
        folder_id: folderId,
        can_manage: grants.manageFolderIds.includes(folderId),
      })),
    );
    if (folderError) {
      await supabase.from("organization_roles").delete().eq("id", insertedRole.id);
      return { success: false, error: "Could not assign folders to role." };
    }
  }

  await logAuditEvent({
    eventType: "org_role_created",
    actorId: user.id,
    orgId,
    detail: { actorName: user.full_name, actorEmail: user.email, roleName: name, folderIds: grants.folderIds },
  });

  revalidateDashboard();
  return { success: true };
}

export async function updateRole(roleId: string, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const supabase = createSupabaseServerClient();
  const { data: role } = await supabase
    .from("organization_roles")
    .select("org_id")
    .eq("id", roleId)
    .maybeSingle();
  if (!role) return { success: false, error: NOT_FOUND_ERROR };

  const canEdit = await canManageRoleTarget(role.org_id, user.id, roleId);
  if (!canEdit) return { success: false, error: NOT_ALLOWED_ERROR };

  const access = await getUserRoleInOrg(role.org_id, user.id);
  const isOwner = access === "owner";
  const managed = await getManagedFolderIds(role.org_id, user.id);

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { success: false, error: "Role name is required." };

  const canManage = isOwner && formData.get("canManageMembers") === "on";
  const canGrant = isOwner && formData.get("canGrantFileAccess") === "on";

  const grants = parseFolderGrants(formData, managed);
  if ("error" in grants) return { success: false, error: grants.error };

  const { error } = await supabase
    .from("organization_roles")
    .update({ name, can_manage_members: canManage, can_grant_file_access: canGrant })
    .eq("id", roleId);

  if (error) {
    if (isUniqueViolation(error)) return { success: false, error: "A role with that name already exists." };
    return { success: false, error: "Could not update role." };
  }

  await supabase.from("organization_role_folders").delete().eq("role_id", roleId);
  if (grants.folderIds.length > 0) {
    await supabase.from("organization_role_folders").insert(
      grants.folderIds.map((folderId) => ({
        role_id: roleId,
        folder_id: folderId,
        can_manage: grants.manageFolderIds.includes(folderId),
      })),
    );
  }

  await logAuditEvent({
    eventType: "org_role_updated",
    actorId: user.id,
    orgId: role.org_id,
    detail: { actorName: user.full_name, actorEmail: user.email, roleName: name, folderIds: grants.folderIds },
  });

  revalidateDashboard();
  return { success: true };
}

export async function deleteRole(roleId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const supabase = createSupabaseServerClient();
  const { data: role } = await supabase
    .from("organization_roles")
    .select("org_id, name")
    .eq("id", roleId)
    .maybeSingle();
  if (!role) return { success: false, error: NOT_FOUND_ERROR };

  const canManage = await canManageRoleTarget(role.org_id, user.id, roleId);
  if (!canManage) return { success: false, error: NOT_ALLOWED_ERROR };

  const { count } = await supabase
    .from("organization_members")
    .select("id", { count: "exact", head: true })
    .eq("role_id", roleId);

  if ((count ?? 0) > 0) {
    return { success: false, error: "Reassign members away from this role before deleting it." };
  }

  const { data: roleFolders } = await supabase
    .from("organization_role_folders")
    .select("folder_id")
    .eq("role_id", roleId);

  const { error } = await supabase.from("organization_roles").delete().eq("id", roleId);
  if (error) return { success: false, error: "Could not delete role." };

  await logAuditEvent({
    eventType: "org_role_deleted",
    actorId: user.id,
    orgId: role.org_id,
    detail: {
      actorName: user.full_name,
      actorEmail: user.email,
      roleName: role.name,
      folderIds: (roleFolders ?? []).map((f) => f.folder_id),
    },
  });

  revalidateDashboard();
  return { success: true };
}

export async function inviteMember(orgId: string, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const roleId = String(formData.get("roleId") ?? "");
  if (!email || !roleId) return { success: false, error: "Email and role are required." };

  const supabase = createSupabaseServerClient();

  const { data: role } = await supabase
    .from("organization_roles")
    .select("id, name")
    .eq("id", roleId)
    .eq("org_id", orgId)
    .maybeSingle();
  if (!role) return { success: false, error: "That role doesn't belong to this organization." };

  if (!(await canManageRoleTarget(orgId, user.id, roleId))) return { success: false, error: NOT_ALLOWED_ERROR };

  const { data: targetUser } = await supabase
    .from("users")
    .select("id, email, full_name")
    .eq("email", email)
    .maybeSingle();
  if (!targetUser) return { success: false, error: "No SecureShare account found for that email." };

  const { data: existingMember } = await supabase
    .from("organization_members")
    .select("id")
    .eq("org_id", orgId)
    .eq("user_id", targetUser.id)
    .maybeSingle();
  if (existingMember) return { success: false, error: "That person is already a member." };

  const { error } = await supabase
    .from("organization_invites")
    .insert({ org_id: orgId, invited_user_id: targetUser.id, role_id: roleId, invited_by: user.id });

  if (error) {
    if (isUniqueViolation(error)) return { success: false, error: "That person already has a pending invite." };
    return { success: false, error: "Could not send invite." };
  }

  const { data: roleFolders } = await supabase
    .from("organization_role_folders")
    .select("folder_id")
    .eq("role_id", roleId);

  await logAuditEvent({
    eventType: "org_invite_sent",
    actorId: user.id,
    targetUserId: targetUser.id,
    orgId,
    detail: {
      actorName: user.full_name,
      actorEmail: user.email,
      targetName: targetUser.full_name,
      targetEmail: targetUser.email,
      roleName: role.name,
      folderIds: (roleFolders ?? []).map((f) => f.folder_id),
    },
  });

  revalidateDashboard();
  return { success: true };
}

export async function cancelInvite(orgId: string, inviteId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const supabase = createSupabaseServerClient();
  const { data: invite } = await supabase
    .from("organization_invites")
    .select("role_id, invited_user_id")
    .eq("id", inviteId)
    .eq("org_id", orgId)
    .maybeSingle();
  if (!invite) return { success: false, error: NOT_FOUND_ERROR };

  if (!(await canManageRoleTarget(orgId, user.id, invite.role_id))) {
    return { success: false, error: NOT_ALLOWED_ERROR };
  }

  const [{ data: invitedUser }, { data: role }, { data: roleFolders }] = await Promise.all([
    supabase.from("users").select("id, email, full_name").eq("id", invite.invited_user_id).maybeSingle(),
    supabase.from("organization_roles").select("name").eq("id", invite.role_id).maybeSingle(),
    supabase.from("organization_role_folders").select("folder_id").eq("role_id", invite.role_id),
  ]);

  const { error } = await supabase.from("organization_invites").delete().eq("id", inviteId).eq("org_id", orgId);
  if (error) return { success: false, error: "Could not cancel invite." };

  await logAuditEvent({
    eventType: "org_invite_cancelled",
    actorId: user.id,
    targetUserId: invite.invited_user_id,
    orgId,
    detail: {
      actorName: user.full_name,
      actorEmail: user.email,
      targetName: invitedUser?.full_name,
      targetEmail: invitedUser?.email,
      roleName: role?.name,
      folderIds: (roleFolders ?? []).map((f) => f.folder_id),
    },
  });

  revalidateDashboard();
  return { success: true };
}

export async function acceptInvite(inviteId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const supabase = createSupabaseServerClient();
  const { data: invite } = await supabase
    .from("organization_invites")
    .select("org_id, role_id, invited_user_id")
    .eq("id", inviteId)
    .maybeSingle();
  if (!invite || invite.invited_user_id !== user.id) return { success: false, error: NOT_FOUND_ERROR };

  const { error: insertError } = await supabase
    .from("organization_members")
    .insert({ org_id: invite.org_id, user_id: user.id, role_id: invite.role_id });
  if (insertError && !isUniqueViolation(insertError)) {
    return { success: false, error: "Could not join organization." };
  }

  await supabase.from("organization_invites").delete().eq("id", inviteId);

  const [{ data: role }, { data: roleFolders }] = await Promise.all([
    supabase.from("organization_roles").select("name").eq("id", invite.role_id).maybeSingle(),
    supabase.from("organization_role_folders").select("folder_id").eq("role_id", invite.role_id),
  ]);

  await logAuditEvent({
    eventType: "org_member_added",
    actorId: user.id,
    orgId: invite.org_id,
    detail: {
      actorName: user.full_name,
      actorEmail: user.email,
      roleName: role?.name,
      folderIds: (roleFolders ?? []).map((f) => f.folder_id),
    },
  });

  revalidateDashboard();
  return { success: true };
}

export async function declineInvite(inviteId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const supabase = createSupabaseServerClient();
  const { data: invite } = await supabase
    .from("organization_invites")
    .select("invited_user_id, org_id")
    .eq("id", inviteId)
    .maybeSingle();
  if (!invite || invite.invited_user_id !== user.id) return { success: false, error: NOT_FOUND_ERROR };

  const { error } = await supabase.from("organization_invites").delete().eq("id", inviteId);
  if (error) return { success: false, error: "Could not decline invite." };

  await logAuditEvent({
    eventType: "org_invite_declined",
    actorId: user.id,
    orgId: invite.org_id,
    detail: { actorName: user.full_name, actorEmail: user.email },
  });

  revalidateDashboard();
  return { success: true };
}

export async function leaveOrganization(orgId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const access = await getUserRoleInOrg(orgId, user.id);
  if (access === "owner") {
    return { success: false, error: "Organization owners can't leave. Delete the organization instead." };
  }
  if (!access) return { success: false, error: NOT_FOUND_ERROR };

  const supabase = createSupabaseServerClient();

  const { data: sharedFiles } = await supabase
    .from("organization_shared_files")
    .select("file_id")
    .eq("org_id", orgId);
  const fileIds = (sharedFiles ?? []).map((f) => f.file_id);

  if (fileIds.length > 0) {
    await supabase.from("file_permissions").delete().eq("user_id", user.id).in("file_id", fileIds);
  }

  const roleFolderIds =
    access.roleId &&
    (await supabase.from("organization_role_folders").select("folder_id").eq("role_id", access.roleId)).data;

  const { error } = await supabase.from("organization_members").delete().eq("org_id", orgId).eq("user_id", user.id);
  if (error) return { success: false, error: "Could not leave organization." };

  await logAuditEvent({
    eventType: "org_member_left",
    actorId: user.id,
    orgId,
    detail: {
      actorName: user.full_name,
      actorEmail: user.email,
      folderIds: (roleFolderIds || []).map((f) => f.folder_id),
    },
  });

  revalidateDashboard();
  return { success: true };
}

export async function removeMember(orgId: string, memberId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const supabase = createSupabaseServerClient();
  const { data: member } = await supabase
    .from("organization_members")
    .select("role_id, user_id")
    .eq("id", memberId)
    .eq("org_id", orgId)
    .maybeSingle();
  if (!member) return { success: false, error: NOT_FOUND_ERROR };

  if (!(await canManageRoleTarget(orgId, user.id, member.role_id))) {
    return { success: false, error: NOT_ALLOWED_ERROR };
  }

  const [{ data: targetUser }, { data: roleFolders }] = await Promise.all([
    supabase.from("users").select("email, full_name").eq("id", member.user_id).maybeSingle(),
    supabase.from("organization_role_folders").select("folder_id").eq("role_id", member.role_id),
  ]);

  const { error } = await supabase
    .from("organization_members")
    .delete()
    .eq("id", memberId)
    .eq("org_id", orgId);

  if (error) return { success: false, error: "Could not remove member." };

  await logAuditEvent({
    eventType: "org_member_removed",
    actorId: user.id,
    targetUserId: member.user_id,
    orgId,
    detail: {
      actorName: user.full_name,
      actorEmail: user.email,
      targetName: targetUser?.full_name,
      targetEmail: targetUser?.email,
      folderIds: (roleFolders ?? []).map((f) => f.folder_id),
    },
  });

  revalidateDashboard();
  return { success: true };
}

export async function changeMemberRole(
  orgId: string,
  memberId: string,
  newRoleId: string,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const supabase = createSupabaseServerClient();

  const { data: member } = await supabase
    .from("organization_members")
    .select("role_id, user_id")
    .eq("id", memberId)
    .eq("org_id", orgId)
    .maybeSingle();
  if (!member) return { success: false, error: NOT_FOUND_ERROR };

  const { data: role } = await supabase
    .from("organization_roles")
    .select("id, name")
    .eq("id", newRoleId)
    .eq("org_id", orgId)
    .maybeSingle();
  if (!role) return { success: false, error: "That role doesn't belong to this organization." };

  const [canManageCurrent, canManageNew] = await Promise.all([
    canManageRoleTarget(orgId, user.id, member.role_id),
    canManageRoleTarget(orgId, user.id, newRoleId),
  ]);
  if (!canManageCurrent || !canManageNew) return { success: false, error: NOT_ALLOWED_ERROR };

  const [{ data: targetUser }, { data: oldRole }, { data: oldRoleFolders }, { data: newRoleFolders }] =
    await Promise.all([
      supabase.from("users").select("email, full_name").eq("id", member.user_id).maybeSingle(),
      supabase.from("organization_roles").select("name").eq("id", member.role_id).maybeSingle(),
      supabase.from("organization_role_folders").select("folder_id").eq("role_id", member.role_id),
      supabase.from("organization_role_folders").select("folder_id").eq("role_id", newRoleId),
    ]);

  const { error } = await supabase
    .from("organization_members")
    .update({ role_id: newRoleId })
    .eq("id", memberId)
    .eq("org_id", orgId);

  if (error) return { success: false, error: "Could not change member's role." };

  await logAuditEvent({
    eventType: "org_member_role_changed",
    actorId: user.id,
    targetUserId: member.user_id,
    orgId,
    detail: {
      actorName: user.full_name,
      actorEmail: user.email,
      targetName: targetUser?.full_name,
      targetEmail: targetUser?.email,
      oldRoleName: oldRole?.name,
      newRoleName: role.name,
      folderIds: [
        ...(oldRoleFolders ?? []).map((f) => f.folder_id),
        ...(newRoleFolders ?? []).map((f) => f.folder_id),
      ],
    },
  });

  revalidateDashboard();
  return { success: true };
}

export async function shareFileToOrg(orgId: string, fileId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const supabase = createSupabaseServerClient();

  const { data: file } = await supabase.from("files").select("owner_id, original_name").eq("id", fileId).maybeSingle();
  if (!file) return { success: false, error: NOT_FOUND_ERROR };
  if (file.owner_id !== user.id) return { success: false, error: "Only the file owner can share it." };

  const access = await getUserRoleInOrg(orgId, user.id);
  if (!access) return { success: false, error: "You must belong to that organization." };

  const { error } = await supabase
    .from("organization_shared_files")
    .insert({ org_id: orgId, file_id: fileId, shared_by: user.id });

  if (error) {
    if (isUniqueViolation(error)) return { success: false, error: "This file is already shared with that organization." };
    return { success: false, error: "Could not share file." };
  }

  await logAuditEvent({
    eventType: "org_file_shared",
    actorId: user.id,
    fileId,
    orgId,
    folderId: null,
    detail: { actorName: user.full_name, actorEmail: user.email, fileName: file.original_name },
  });

  revalidateDashboard();
  return { success: true };
}

export async function unshareFileFromOrg(orgId: string, fileId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const supabase = createSupabaseServerClient();

  const { data: sharedFile } = await supabase
    .from("organization_shared_files")
    .select("folder_id")
    .eq("org_id", orgId)
    .eq("file_id", fileId)
    .maybeSingle();
  if (!sharedFile) return { success: false, error: NOT_FOUND_ERROR };

  const managed = await getManagedFolderIds(orgId, user.id);
  const canManageThisFile =
    managed === "all" || (sharedFile.folder_id !== null && managed.includes(sharedFile.folder_id));
  if (!canManageThisFile) {
    return {
      success: false,
      error: "Only someone who manages this folder can remove this file from the organization.",
    };
  }

  const { data: file } = await supabase.from("files").select("original_name").eq("id", fileId).maybeSingle();

  const { data: roles } = await supabase.from("organization_roles").select("id").eq("org_id", orgId);
  const roleIds = (roles ?? []).map((r) => r.id);

  if (roleIds.length > 0) {
    await supabase.from("organization_role_files").delete().eq("file_id", fileId).in("role_id", roleIds);
  }

  const { error } = await supabase
    .from("organization_shared_files")
    .delete()
    .eq("org_id", orgId)
    .eq("file_id", fileId);

  if (error) return { success: false, error: "Could not unshare file." };

  await logAuditEvent({
    eventType: "org_file_unshared",
    actorId: user.id,
    fileId,
    orgId,
    folderId: sharedFile.folder_id,
    detail: { actorName: user.full_name, actorEmail: user.email, fileName: file?.original_name },
  });

  revalidateDashboard();
  return { success: true };
}

export async function setFileFolder(
  orgId: string,
  fileId: string,
  folderId: string | null,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const supabase = createSupabaseServerClient();
  const { data: sharedFile } = await supabase
    .from("organization_shared_files")
    .select("folder_id")
    .eq("org_id", orgId)
    .eq("file_id", fileId)
    .maybeSingle();
  if (!sharedFile) return { success: false, error: NOT_FOUND_ERROR };

  const managed = await getManagedFolderIds(orgId, user.id);
  if (managed !== "all") {
    if (sharedFile.folder_id && !managed.includes(sharedFile.folder_id)) {
      return { success: false, error: NOT_ALLOWED_ERROR };
    }
    if (folderId && !managed.includes(folderId)) {
      return { success: false, error: NOT_ALLOWED_ERROR };
    }
  }

  let newFolderName: string | null = null;
  if (folderId) {
    const { data: folder } = await supabase
      .from("organization_folders")
      .select("id, name")
      .eq("id", folderId)
      .eq("org_id", orgId)
      .maybeSingle();
    if (!folder) return { success: false, error: "That folder doesn't belong to this organization." };
    newFolderName = folder.name;
  }

  const { data: file } = await supabase.from("files").select("original_name").eq("id", fileId).maybeSingle();

  const { error } = await supabase
    .from("organization_shared_files")
    .update({ folder_id: folderId })
    .eq("org_id", orgId)
    .eq("file_id", fileId);

  if (error) return { success: false, error: "Could not move file." };

  await logAuditEvent({
    eventType: "org_file_moved",
    actorId: user.id,
    fileId,
    orgId,
    folderId,
    detail: {
      actorName: user.full_name,
      actorEmail: user.email,
      fileName: file?.original_name,
      folderName: newFolderName ?? undefined,
    },
  });

  revalidateDashboard();
  return { success: true };
}

export async function setRoleFileAccess(
  roleId: string,
  fileId: string,
  grant: boolean,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  const supabase = createSupabaseServerClient();

  const { data: role } = await supabase
    .from("organization_roles")
    .select("org_id, name")
    .eq("id", roleId)
    .maybeSingle();
  if (!role) return { success: false, error: NOT_FOUND_ERROR };

  const access = await getUserRoleInOrg(role.org_id, user.id);
  if (access !== "owner") return { success: false, error: NOT_ALLOWED_ERROR };

  const [{ data: file }, { data: sharedFileRow }] = await Promise.all([
    supabase.from("files").select("original_name").eq("id", fileId).maybeSingle(),
    supabase
      .from("organization_shared_files")
      .select("folder_id")
      .eq("org_id", role.org_id)
      .eq("file_id", fileId)
      .maybeSingle(),
  ]);

  if (grant) {
    if (!sharedFileRow) return { success: false, error: "Share this file with the organization first." };

    const { error } = await supabase.from("organization_role_files").insert({ role_id: roleId, file_id: fileId });
    if (error && !isUniqueViolation(error)) return { success: false, error: "Could not grant access." };
  } else {
    const { error } = await supabase
      .from("organization_role_files")
      .delete()
      .eq("role_id", roleId)
      .eq("file_id", fileId);
    if (error) return { success: false, error: "Could not revoke access." };
  }

  await logAuditEvent({
    eventType: grant ? "org_role_access_granted" : "org_role_access_revoked",
    actorId: user.id,
    fileId,
    orgId: role.org_id,
    folderId: sharedFileRow?.folder_id ?? null,
    detail: { actorName: user.full_name, actorEmail: user.email, roleName: role.name, fileName: file?.original_name },
  });

  revalidateDashboard();
  return { success: true };
}

export async function grantFileException(
  orgId: string,
  memberId: string,
  fileId: string,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  if (!(await canGrantExceptionForFile(orgId, user.id, fileId))) {
    return { success: false, error: NOT_ALLOWED_ERROR };
  }
  if (!(await canUserAccessFile(user.id, fileId))) {
    return { success: false, error: "You can't grant access to a file you can't access yourself." };
  }

  const supabase = createSupabaseServerClient();

  const { data: member } = await supabase
    .from("organization_members")
    .select("user_id")
    .eq("id", memberId)
    .eq("org_id", orgId)
    .maybeSingle();
  if (!member) return { success: false, error: NOT_FOUND_ERROR };

  const { error } = await supabase
    .from("file_permissions")
    .insert({ file_id: fileId, user_id: member.user_id, granted_by: user.id });

  if (error) {
    if (isUniqueViolation(error)) return { success: false, error: "That member already has access to this file." };
    return { success: false, error: "Could not grant access." };
  }

  const [{ data: file }, { data: targetUser }, { data: sharedFileRow }] = await Promise.all([
    supabase.from("files").select("original_name").eq("id", fileId).maybeSingle(),
    supabase.from("users").select("email, full_name").eq("id", member.user_id).maybeSingle(),
    supabase.from("organization_shared_files").select("folder_id").eq("org_id", orgId).eq("file_id", fileId).maybeSingle(),
  ]);

  await logAuditEvent({
    eventType: "file_exception_granted",
    actorId: user.id,
    targetUserId: member.user_id,
    fileId,
    orgId,
    folderId: sharedFileRow?.folder_id ?? null,
    detail: {
      actorName: user.full_name,
      actorEmail: user.email,
      targetName: targetUser?.full_name,
      targetEmail: targetUser?.email,
      fileName: file?.original_name,
    },
  });

  revalidateDashboard();
  return { success: true };
}

export async function revokeFileException(
  orgId: string,
  memberId: string,
  fileId: string,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: SIGN_IN_ERROR };

  if (!(await canGrantExceptionForFile(orgId, user.id, fileId))) {
    return { success: false, error: NOT_ALLOWED_ERROR };
  }

  const supabase = createSupabaseServerClient();

  const { data: member } = await supabase
    .from("organization_members")
    .select("user_id")
    .eq("id", memberId)
    .eq("org_id", orgId)
    .maybeSingle();
  if (!member) return { success: false, error: NOT_FOUND_ERROR };

  const { error } = await supabase
    .from("file_permissions")
    .delete()
    .eq("file_id", fileId)
    .eq("user_id", member.user_id);

  if (error) return { success: false, error: "Could not revoke access." };

  const [{ data: file }, { data: targetUser }, { data: sharedFileRow }] = await Promise.all([
    supabase.from("files").select("original_name").eq("id", fileId).maybeSingle(),
    supabase.from("users").select("email, full_name").eq("id", member.user_id).maybeSingle(),
    supabase.from("organization_shared_files").select("folder_id").eq("org_id", orgId).eq("file_id", fileId).maybeSingle(),
  ]);

  await logAuditEvent({
    eventType: "file_exception_revoked",
    actorId: user.id,
    targetUserId: member.user_id,
    fileId,
    orgId,
    folderId: sharedFileRow?.folder_id ?? null,
    detail: {
      actorName: user.full_name,
      actorEmail: user.email,
      targetName: targetUser?.full_name,
      targetEmail: targetUser?.email,
      fileName: file?.original_name,
    },
  });

  revalidateDashboard();
  return { success: true };
}
