import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildDescendantClosure, expandFolderIds, type FolderNode } from "@/lib/data/folder-tree";
import { FILE_SELECT, toDisplayDocument, type FileRow } from "@/lib/data/file-display";
import type { DashboardDocument } from "@/components/dashboard/types";

export type OrgSummary = {
  id: string;
  name: string;
  isOwner: boolean;
  roleName: string | null;
  memberCount: number;
  fileCount: number;
};

export type OrganizationRole = {
  id: string;
  name: string;
  canManageMembers: boolean;
  canGrantFileAccess: boolean;
};

export type FolderGrant = { folderId: string; folderName: string; canManage: boolean };

export type OrganizationDetail = {
  id: string;
  name: string;
  ownerId: string;
  isCurrentUserOwner: boolean;
  currentUserRole: OrganizationRole | null;
  canManageAllFolders: boolean;
  managedFolderIds: string[];
  folders: { id: string; name: string; parentFolderId: string | null; fileCount: number }[];
  roles: (OrganizationRole & { memberCount: number; fileCount: number; folderGrants: FolderGrant[]; canCurrentUserManage: boolean })[];
  members: {
    id: string;
    userId: string;
    email: string;
    fullName: string;
    roleId: string;
    roleName: string;
    joinedAt: string;
    canCurrentUserManage: boolean;
  }[];
  sharedFiles: {
    fileId: string;
    originalName: string;
    sharedBy: string;
    sharedAt: string;
    folderId: string | null;
    folderName: string | null;
    roleIdsWithAccess: string[];
    exceptions: { memberId: string; fullName: string }[];
  }[];
  pendingInvites: {
    id: string;
    email: string;
    fullName: string;
    roleId: string;
    roleName: string;
    invitedAt: string;
  }[];
};

export type PendingInvite = {
  id: string;
  orgId: string;
  orgName: string;
  roleName: string;
  invitedBy: string;
  invitedAt: string;
};

export type UserOrgAccess =
  | "owner"
  | { roleId: string; canManageMembers: boolean; canGrantFileAccess: boolean }
  | null;

export const getUserRoleInOrg = cache(async (orgId: string, userId: string): Promise<UserOrgAccess> => {
  const supabase = createSupabaseServerClient();

  const { data: org } = await supabase.from("organizations").select("owner_id").eq("id", orgId).maybeSingle();
  if (!org) return null;
  if (org.owner_id === userId) return "owner";

  const { data: membership } = await supabase
    .from("organization_members")
    .select("role_id, organization_roles(id, can_manage_members, can_grant_file_access)")
    .eq("org_id", orgId)
    .eq("user_id", userId)
    .maybeSingle()
    .overrideTypes<{
      role_id: string;
      organization_roles: { id: string; can_manage_members: boolean; can_grant_file_access: boolean } | null;
    }>();
  const role = membership?.organization_roles;
  if (!role) return null;

  return {
    roleId: role.id,
    canManageMembers: role.can_manage_members,
    canGrantFileAccess: role.can_grant_file_access,
  };
});

export const getOrgFolderNodes = cache(async (orgId: string): Promise<FolderNode[]> => {
  const supabase = createSupabaseServerClient();
  const { data } = await supabase.from("organization_folders").select("id, parent_folder_id").eq("org_id", orgId);
  return (data ?? []).map((f) => ({ id: f.id, parentFolderId: f.parent_folder_id }));
});

export const getAccessibleFolderIds = cache(async (orgId: string, userId: string): Promise<"all" | string[]> => {
  const access = await getUserRoleInOrg(orgId, userId);
  if (access === "owner") return "all";
  if (!access) return [];

  const supabase = createSupabaseServerClient();
  const [{ data }, folders] = await Promise.all([
    supabase.from("organization_role_folders").select("folder_id").eq("role_id", access.roleId),
    getOrgFolderNodes(orgId),
  ]);

  const closure = buildDescendantClosure(folders);
  return Array.from(expandFolderIds((data ?? []).map((row) => row.folder_id), closure));
});

export async function canAccessFolder(orgId: string, userId: string, folderId: string | null): Promise<boolean> {
  if (folderId === null) return (await getUserRoleInOrg(orgId, userId)) !== null;
  const accessible = await getAccessibleFolderIds(orgId, userId);
  return accessible === "all" || accessible.includes(folderId);
}

export type FolderTreeEntry = { id: string; name: string; parentFolderId: string | null; depth: number };

export async function getOrgFolderTree(orgId: string): Promise<FolderTreeEntry[]> {
  const supabase = createSupabaseServerClient();
  const { data } = await supabase
    .from("organization_folders")
    .select("id, name, parent_folder_id")
    .eq("org_id", orgId);
  const folders = data ?? [];

  const byParent = new Map<string | null, typeof folders>();
  for (const folder of folders) {
    const list = byParent.get(folder.parent_folder_id) ?? [];
    list.push(folder);
    byParent.set(folder.parent_folder_id, list);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }

  const result: FolderTreeEntry[] = [];
  function walk(parentId: string | null, depth: number) {
    for (const folder of byParent.get(parentId) ?? []) {
      result.push({ id: folder.id, name: folder.name, parentFolderId: folder.parent_folder_id, depth });
      walk(folder.id, depth + 1);
    }
  }
  walk(null, 0);

  return result;
}

export const getManagedFolderIds = cache(async (orgId: string, userId: string): Promise<"all" | string[]> => {
  const access = await getUserRoleInOrg(orgId, userId);
  if (access === "owner") return "all";
  if (!access) return [];
  if (access.canManageMembers) return "all";

  const supabase = createSupabaseServerClient();
  const [{ data }, folders] = await Promise.all([
    supabase.from("organization_role_folders").select("folder_id").eq("role_id", access.roleId).eq("can_manage", true),
    getOrgFolderNodes(orgId),
  ]);

  const closure = buildDescendantClosure(folders);
  return Array.from(expandFolderIds((data ?? []).map((row) => row.folder_id), closure));
});

export type OrgBrowseView = {
  orgId: string;
  orgName: string;
  isCurrentUserOwner: boolean;
  canManageAllFolders: boolean;
  canManageCurrentFolder: boolean;
  currentFolderId: string | null;
  breadcrumb: { id: string; name: string }[];
  folders: { id: string; name: string; fileCount: number; subfolderCount: number }[];
  files: DashboardDocument[];
};

export async function getOrgBrowseView(
  orgId: string,
  folderId: string | null,
  requestingUserId: string,
): Promise<OrgBrowseView | null> {
  const supabase = createSupabaseServerClient();

  const { data: org } = await supabase.from("organizations").select("id, name").eq("id", orgId).maybeSingle();
  if (!org) return null;

  const access = await getUserRoleInOrg(orgId, requestingUserId);
  if (!access) return null;

  const isOwner = access === "owner";

  const [{ data: allFolders }, { data: sharedFiles }] = await Promise.all([
    supabase.from("organization_folders").select("id, name, parent_folder_id").eq("org_id", orgId),
    supabase.from("organization_shared_files").select("file_id, folder_id").eq("org_id", orgId),
  ]);

  if (folderId && !(allFolders ?? []).some((f) => f.id === folderId)) return null;

  const folderById = new Map((allFolders ?? []).map((f) => [f.id, f]));
  const closure = buildDescendantClosure(
    (allFolders ?? []).map((f) => ({ id: f.id, parentFolderId: f.parent_folder_id })),
  );

  const breadcrumb: { id: string; name: string }[] = [];
  let walkId = folderId;
  while (walkId) {
    const folder = folderById.get(walkId);
    if (!folder) break;
    breadcrumb.unshift({ id: folder.id, name: folder.name });
    walkId = folder.parent_folder_id;
  }

  const managed = await getManagedFolderIds(orgId, requestingUserId);

  let accessibleFileIds: "all" | Set<string>;
  if (isOwner) {
    accessibleFileIds = "all";
  } else {
    const accessRoleId = access.roleId;

    const [{ data: roleFolders }, { data: roleFiles }, { data: exceptions }] = await Promise.all([
      supabase.from("organization_role_folders").select("folder_id").eq("role_id", accessRoleId),
      supabase.from("organization_role_files").select("file_id").eq("role_id", accessRoleId),
      supabase.from("file_permissions").select("file_id").eq("user_id", requestingUserId),
    ]);

    const accessibleFolderIds = expandFolderIds((roleFolders ?? []).map((r) => r.folder_id), closure);
    const exceptionFileIds = new Set((exceptions ?? []).map((e) => e.file_id));

    const allSharedFileIds = (sharedFiles ?? []).map((f) => f.file_id);
    const { data: ownedFiles } =
      allSharedFileIds.length > 0
        ? await supabase.from("files").select("id").eq("owner_id", requestingUserId).in("id", allSharedFileIds)
        : { data: [] as { id: string }[] };
    const ownedFileIds = new Set((ownedFiles ?? []).map((f) => f.id));

    const fileIds = new Set<string>();
    for (const sharedFile of sharedFiles ?? []) {
      const viaFolder = sharedFile.folder_id !== null && accessibleFolderIds.has(sharedFile.folder_id);
      const viaRoleFile = (roleFiles ?? []).some((rf) => rf.file_id === sharedFile.file_id);
      const viaException = exceptionFileIds.has(sharedFile.file_id);
      const viaOwnership = ownedFileIds.has(sharedFile.file_id);
      if (viaFolder || viaRoleFile || viaException || viaOwnership) fileIds.add(sharedFile.file_id);
    }
    accessibleFileIds = fileIds;
  }

  const accessibleSharedFolderIds = new Set(
    (sharedFiles ?? [])
      .filter((f) => accessibleFileIds === "all" || accessibleFileIds.has(f.file_id))
      .map((f) => f.folder_id)
      .filter((id): id is string => id !== null),
  );

  const directChildFolders = (allFolders ?? []).filter((f) => f.parent_folder_id === folderId);
  const visibleChildFolders = directChildFolders.filter((folder) => {
    if (isOwner) return true;
    if (managed === "all" || managed.includes(folder.id)) return true;
    const descendants = closure.get(folder.id) ?? new Set([folder.id]);
    return Array.from(descendants).some((id) => accessibleSharedFolderIds.has(id));
  });

  const fileCountByFolder = new Map<string, number>();
  const subfolderCountByParent = new Map<string, number>();
  for (const sharedFile of sharedFiles ?? []) {
    if (!sharedFile.folder_id) continue;
    fileCountByFolder.set(sharedFile.folder_id, (fileCountByFolder.get(sharedFile.folder_id) ?? 0) + 1);
  }
  for (const folder of allFolders ?? []) {
    if (!folder.parent_folder_id) continue;
    subfolderCountByParent.set(
      folder.parent_folder_id,
      (subfolderCountByParent.get(folder.parent_folder_id) ?? 0) + 1,
    );
  }

  const visibleFileIdsAtThisLevel = (sharedFiles ?? [])
    .filter((f) => f.folder_id === folderId)
    .filter((f) => isOwner || (accessibleFileIds !== "all" && accessibleFileIds.has(f.file_id)))
    .map((f) => f.file_id);

  const { data: fileRows } =
    visibleFileIdsAtThisLevel.length > 0
      ? await supabase
          .from("files")
          .select(FILE_SELECT)
          .in("id", visibleFileIdsAtThisLevel)
          .order("created_at", { ascending: false })
          .overrideTypes<FileRow[]>()
      : { data: [] as FileRow[] };

  const visibleFileIds = (fileRows ?? []).map((row) => row.id);

  const { data: allSharesForVisibleFiles } =
    visibleFileIds.length > 0
      ? await supabase
          .from("organization_shared_files")
          .select("file_id, org_id, folder_id")
          .in("file_id", visibleFileIds)
      : { data: [] as { file_id: string; org_id: string; folder_id: string | null }[] };

  const sharesByFile = new Map<string, { org_id: string; folder_id: string | null }[]>();
  for (const share of allSharesForVisibleFiles ?? []) {
    const existing = sharesByFile.get(share.file_id) ?? [];
    existing.push(share);
    sharesByFile.set(share.file_id, existing);
  }

  const managedByOrgForDelete = new Map<string, "all" | string[]>([[orgId, managed]]);
  for (const share of allSharesForVisibleFiles ?? []) {
    if (!managedByOrgForDelete.has(share.org_id)) {
      managedByOrgForDelete.set(share.org_id, await getManagedFolderIds(share.org_id, requestingUserId));
    }
  }

  function canDeleteFile(fileId: string, ownerId: string): boolean {
    const fileShares = sharesByFile.get(fileId) ?? [];
    const fullyManaged = fileShares.every((share) => {
      const shareManaged = managedByOrgForDelete.get(share.org_id) ?? [];
      return shareManaged === "all" || (share.folder_id !== null && shareManaged.includes(share.folder_id));
    });
    // The owner can delete as long as every org it's shared with is fully managed by them (or they manage it
    // themselves). A non-owner needs to manage every one of those shares too -- deleting removes the file
    // everywhere, so a manager of just one of several orgs it's shared with shouldn't be able to unilaterally
    // pull it out from under the others.
    return ownerId === requestingUserId ? fullyManaged : fullyManaged && fileShares.length > 0;
  }

  const canManageCurrentFolder =
    isOwner || managed === "all" || (folderId !== null && managed.includes(folderId));

  return {
    orgId: org.id,
    orgName: org.name,
    isCurrentUserOwner: isOwner,
    canManageAllFolders: managed === "all",
    canManageCurrentFolder,
    currentFolderId: folderId,
    breadcrumb,
    folders: visibleChildFolders.map((folder) => ({
      id: folder.id,
      name: folder.name,
      fileCount: fileCountByFolder.get(folder.id) ?? 0,
      subfolderCount: subfolderCountByParent.get(folder.id) ?? 0,
    })),
    files: (fileRows ?? []).map((row) =>
      toDisplayDocument(row, canDeleteFile(row.id, row.owner.id), true, row.owner.id === requestingUserId),
    ),
  };
}

export type FolderManageView = {
  orgId: string;
  orgName: string;
  folderId: string;
  folderName: string;
  breadcrumb: { id: string; name: string }[];
  isCurrentUserOwner: boolean;
  canManageAllFolders: boolean;
  managedFolderIds: string[];
  roleFolders: { id: string; name: string; parentFolderId: string | null; fileCount: number }[];
  roles: {
    id: string;
    name: string;
    canManageMembers: boolean;
    canGrantFileAccess: boolean;
    folderGrants: FolderGrant[];
    canCurrentUserManage: boolean;
  }[];
  members: {
    id: string;
    userId: string;
    fullName: string;
    email: string;
    roleId: string;
    roleName: string;
    canCurrentUserManage: boolean;
  }[];
  files: {
    fileId: string;
    originalName: string;
    exceptions: { memberId: string; fullName: string }[];
  }[];
  allMembers: { id: string; fullName: string }[];
};

export async function getFolderManageView(
  orgId: string,
  folderId: string,
  requestingUserId: string,
): Promise<FolderManageView | null> {
  const access = await getUserRoleInOrg(orgId, requestingUserId);
  if (!access) return null;

  const isOwner = access === "owner";
  const managed = await getManagedFolderIds(orgId, requestingUserId);
  const canManageThisFolder = managed === "all" || managed.includes(folderId);
  if (!canManageThisFolder) return null;

  const supabase = createSupabaseServerClient();

  const [{ data: org }, { data: allFolders }] = await Promise.all([
    supabase.from("organizations").select("id, name").eq("id", orgId).maybeSingle(),
    supabase.from("organization_folders").select("id, name, parent_folder_id").eq("org_id", orgId),
  ]);
  if (!org) return null;

  const folder = (allFolders ?? []).find((f) => f.id === folderId);
  if (!folder) return null;

  const folderById = new Map((allFolders ?? []).map((f) => [f.id, f]));
  const closure = buildDescendantClosure(
    (allFolders ?? []).map((f) => ({ id: f.id, parentFolderId: f.parent_folder_id })),
  );

  const breadcrumb: { id: string; name: string }[] = [];
  let walkId: string | null = folderId;
  while (walkId) {
    const node = folderById.get(walkId);
    if (!node) break;
    breadcrumb.unshift({ id: node.id, name: node.name });
    walkId = node.parent_folder_id;
  }

  const thisAndDescendantIds = closure.get(folderId) ?? new Set([folderId]);

  const [{ data: roles }, { data: members }, { data: sharedFiles }] = await Promise.all([
    supabase.from("organization_roles").select("id, name, can_manage_members, can_grant_file_access").eq("org_id", orgId),
    supabase.from("organization_members").select("id, user_id, role_id").eq("org_id", orgId),
    supabase.from("organization_shared_files").select("file_id, folder_id").eq("org_id", orgId).eq("folder_id", folderId),
  ]);

  const roleIds = (roles ?? []).map((r) => r.id);
  const userIds = Array.from(new Set((members ?? []).map((m) => m.user_id)));
  const fileIds = (sharedFiles ?? []).map((f) => f.file_id);

  const [{ data: roleFolders }, { data: users }, { data: fileRows }, { data: exceptionRows }] = await Promise.all([
    roleIds.length > 0
      ? supabase.from("organization_role_folders").select("role_id, folder_id, can_manage").in("role_id", roleIds)
      : Promise.resolve({ data: [] as { role_id: string; folder_id: string; can_manage: boolean }[] }),
    userIds.length > 0
      ? supabase.from("users").select("id, email, full_name").in("id", userIds)
      : Promise.resolve({ data: [] as { id: string; email: string; full_name: string }[] }),
    fileIds.length > 0
      ? supabase.from("files").select("id, original_name").in("id", fileIds)
      : Promise.resolve({ data: [] as { id: string; original_name: string }[] }),
    fileIds.length > 0
      ? supabase.from("file_permissions").select("file_id, user_id").in("file_id", fileIds)
      : Promise.resolve({ data: [] as { file_id: string; user_id: string }[] }),
  ]);

  const folderGrantsByRole = new Map<string, FolderGrant[]>();
  for (const rf of roleFolders ?? []) {
    const existing = folderGrantsByRole.get(rf.role_id) ?? [];
    existing.push({ folderId: rf.folder_id, folderName: folderById.get(rf.folder_id)?.name ?? "", canManage: rf.can_manage });
    folderGrantsByRole.set(rf.role_id, existing);
  }

  const relevantRoleIds = new Set(
    (roles ?? [])
      .filter((role) => {
        const grants = folderGrantsByRole.get(role.id) ?? [];
        return grants.some((grant) => {
          const grantClosure = closure.get(grant.folderId) ?? new Set([grant.folderId]);
          return grantClosure.has(folderId);
        });
      })
      .map((role) => role.id),
  );

  const userById = new Map((users ?? []).map((u) => [u.id, u]));
  const roleById = new Map((roles ?? []).map((r) => [r.id, r]));
  const memberIdByUserId = new Map((members ?? []).map((m) => [m.user_id, m.id]));
  const fileById = new Map((fileRows ?? []).map((f) => [f.id, f]));

  const exceptionsByFile = new Map<string, { memberId: string; fullName: string }[]>();
  for (const row of exceptionRows ?? []) {
    const memberId = memberIdByUserId.get(row.user_id);
    if (!memberId) continue;
    const existing = exceptionsByFile.get(row.file_id) ?? [];
    existing.push({ memberId, fullName: userById.get(row.user_id)?.full_name ?? "" });
    exceptionsByFile.set(row.file_id, existing);
  }

  return {
    orgId: org.id,
    orgName: org.name,
    folderId: folder.id,
    folderName: folder.name,
    breadcrumb,
    isCurrentUserOwner: isOwner,
    canManageAllFolders: managed === "all",
    managedFolderIds: managed === "all" ? (allFolders ?? []).map((f) => f.id) : managed,
    roleFolders: (allFolders ?? [])
      .filter((f) => thisAndDescendantIds.has(f.id))
      .map((f) => ({ id: f.id, name: f.name, parentFolderId: f.parent_folder_id, fileCount: 0 })),
    roles: (roles ?? [])
      .filter((role) => relevantRoleIds.has(role.id))
      .map((role) => ({
        id: role.id,
        name: role.name,
        canManageMembers: role.can_manage_members,
        canGrantFileAccess: role.can_grant_file_access,
        folderGrants: folderGrantsByRole.get(role.id) ?? [],
        canCurrentUserManage: roleIsManageable(
          (folderGrantsByRole.get(role.id) ?? []).map((grant) => grant.folderId),
          role.can_manage_members,
          role.can_grant_file_access,
          managed,
        ),
      })),
    members: (members ?? [])
      .filter((member) => relevantRoleIds.has(member.role_id))
      .map((member) => {
        const user = userById.get(member.user_id);
        const memberRole = roleById.get(member.role_id);
        return {
          id: member.id,
          userId: member.user_id,
          fullName: user?.full_name ?? "",
          email: user?.email ?? "",
          roleId: member.role_id,
          roleName: memberRole?.name ?? "",
          canCurrentUserManage: roleIsManageable(
            (folderGrantsByRole.get(member.role_id) ?? []).map((grant) => grant.folderId),
            memberRole?.can_manage_members ?? false,
            memberRole?.can_grant_file_access ?? false,
            managed,
          ),
        };
      }),
    files: (sharedFiles ?? []).map((sharedFile) => ({
      fileId: sharedFile.file_id,
      originalName: fileById.get(sharedFile.file_id)?.original_name ?? "",
      exceptions: exceptionsByFile.get(sharedFile.file_id) ?? [],
    })),
    allMembers: (members ?? []).map((member) => ({
      id: member.id,
      fullName: userById.get(member.user_id)?.full_name ?? "",
    })),
  };
}

function roleIsManageable(
  targetFolderIds: string[],
  targetCanManageMembers: boolean,
  targetCanGrantFileAccess: boolean,
  requesterManagedFolderIds: "all" | string[],
): boolean {
  if (requesterManagedFolderIds === "all") return true;
  if (requesterManagedFolderIds.length === 0) return false;
  if (targetCanManageMembers || targetCanGrantFileAccess) return false;
  if (targetFolderIds.length === 0) return false;
  return targetFolderIds.every((id) => requesterManagedFolderIds.includes(id));
}

export async function canManageRoleTarget(orgId: string, userId: string, targetRoleId: string): Promise<boolean> {
  const managed = await getManagedFolderIds(orgId, userId);
  const supabase = createSupabaseServerClient();
  const [{ data: targetRole }, { data: targetFolders }] = await Promise.all([
    supabase
      .from("organization_roles")
      .select("can_manage_members, can_grant_file_access")
      .eq("id", targetRoleId)
      .maybeSingle(),
    supabase.from("organization_role_folders").select("folder_id").eq("role_id", targetRoleId),
  ]);

  if (!targetRole) return false;

  return roleIsManageable(
    (targetFolders ?? []).map((row) => row.folder_id),
    targetRole.can_manage_members,
    targetRole.can_grant_file_access,
    managed,
  );
}

export async function getPendingInvitesForUser(userId: string): Promise<PendingInvite[]> {
  const supabase = createSupabaseServerClient();

  const { data: invites } = await supabase
    .from("organization_invites")
    .select("id, org_id, role_id, invited_by, created_at")
    .eq("invited_user_id", userId);
  if (!invites || invites.length === 0) return [];

  const orgIds = Array.from(new Set(invites.map((i) => i.org_id)));
  const roleIds = Array.from(new Set(invites.map((i) => i.role_id)));
  const inviterIds = Array.from(new Set(invites.map((i) => i.invited_by)));

  const [{ data: orgs }, { data: roles }, { data: inviters }] = await Promise.all([
    supabase.from("organizations").select("id, name").in("id", orgIds),
    supabase.from("organization_roles").select("id, name").in("id", roleIds),
    supabase.from("users").select("id, full_name").in("id", inviterIds),
  ]);

  const orgNameById = new Map((orgs ?? []).map((o) => [o.id, o.name]));
  const roleNameById = new Map((roles ?? []).map((r) => [r.id, r.name]));
  const inviterNameById = new Map((inviters ?? []).map((u) => [u.id, u.full_name]));

  return invites.map((invite) => ({
    id: invite.id,
    orgId: invite.org_id,
    orgName: orgNameById.get(invite.org_id) ?? "",
    roleName: roleNameById.get(invite.role_id) ?? "",
    invitedBy: inviterNameById.get(invite.invited_by) ?? "",
    invitedAt: invite.created_at,
  }));
}

export const getOrganizationsForUser = cache(async (userId: string): Promise<OrgSummary[]> => {
  const supabase = createSupabaseServerClient();

  const [{ data: ownedOrgs }, { data: memberships }] = await Promise.all([
    supabase.from("organizations").select("id, name").eq("owner_id", userId),
    supabase.from("organization_members").select("org_id, role_id").eq("user_id", userId),
  ]);

  const summaries = new Map<string, OrgSummary>();

  for (const org of ownedOrgs ?? []) {
    summaries.set(org.id, { id: org.id, name: org.name, isOwner: true, roleName: null, memberCount: 0, fileCount: 0 });
  }

  const memberOrgIds = (memberships ?? []).map((m) => m.org_id).filter((id) => !summaries.has(id));

  if (memberOrgIds.length > 0) {
    const roleIds = (memberships ?? []).map((m) => m.role_id);
    const [{ data: orgs }, { data: roles }] = await Promise.all([
      supabase.from("organizations").select("id, name").in("id", memberOrgIds),
      supabase.from("organization_roles").select("id, name").in("id", roleIds),
    ]);

    const roleNameById = new Map((roles ?? []).map((r) => [r.id, r.name]));
    const roleIdByOrgId = new Map((memberships ?? []).map((m) => [m.org_id, m.role_id]));

    for (const org of orgs ?? []) {
      summaries.set(org.id, {
        id: org.id,
        name: org.name,
        isOwner: false,
        roleName: roleNameById.get(roleIdByOrgId.get(org.id) ?? "") ?? null,
        memberCount: 0,
        fileCount: 0,
      });
    }
  }

  const orgIds = Array.from(summaries.keys());
  if (orgIds.length === 0) return [];

  const [{ data: memberRows }, { data: fileRows }] = await Promise.all([
    supabase.from("organization_members").select("org_id").in("org_id", orgIds),
    supabase.from("organization_shared_files").select("org_id").in("org_id", orgIds),
  ]);

  for (const row of memberRows ?? []) {
    const summary = summaries.get(row.org_id);
    if (summary) summary.memberCount += 1;
  }
  for (const row of fileRows ?? []) {
    const summary = summaries.get(row.org_id);
    if (summary) summary.fileCount += 1;
  }

  return Array.from(summaries.values()).sort((a, b) => a.name.localeCompare(b.name));
});

export async function getOrganizationDetail(
  orgId: string,
  requestingUserId: string,
): Promise<OrganizationDetail | null> {
  const supabase = createSupabaseServerClient();

  const { data: org } = await supabase
    .from("organizations")
    .select("id, name, owner_id")
    .eq("id", orgId)
    .maybeSingle();
  if (!org) return null;

  const access = await getUserRoleInOrg(orgId, requestingUserId);
  if (!access) return null;

  const { data: roles } = await supabase
    .from("organization_roles")
    .select("id, name, can_manage_members, can_grant_file_access")
    .eq("org_id", orgId);

  const roleIds = (roles ?? []).map((r) => r.id);

  const [{ data: members }, { data: sharedFiles }, { data: roleFiles }, { data: invites }, { data: folders }, { data: roleFolders }] =
    await Promise.all([
      supabase.from("organization_members").select("id, user_id, role_id, joined_at").eq("org_id", orgId),
      supabase.from("organization_shared_files").select("file_id, shared_by, created_at, folder_id").eq("org_id", orgId),
      roleIds.length > 0
        ? supabase.from("organization_role_files").select("role_id, file_id").in("role_id", roleIds)
        : Promise.resolve({ data: [] as { role_id: string; file_id: string }[] }),
      supabase
        .from("organization_invites")
        .select("id, invited_user_id, role_id, created_at")
        .eq("org_id", orgId),
      supabase.from("organization_folders").select("id, name, parent_folder_id").eq("org_id", orgId),
      roleIds.length > 0
        ? supabase.from("organization_role_folders").select("role_id, folder_id, can_manage").in("role_id", roleIds)
        : Promise.resolve({ data: [] as { role_id: string; folder_id: string; can_manage: boolean }[] }),
    ]);

  const userIds = Array.from(
    new Set([
      ...(members ?? []).map((m) => m.user_id),
      ...(sharedFiles ?? []).map((f) => f.shared_by),
      ...(invites ?? []).map((i) => i.invited_user_id),
    ]),
  );
  const fileIds = (sharedFiles ?? []).map((f) => f.file_id);
  const memberUserIds = (members ?? []).map((m) => m.user_id);

  const [{ data: users }, { data: files }, { data: exceptionRows }] = await Promise.all([
    userIds.length > 0
      ? supabase.from("users").select("id, email, full_name").in("id", userIds)
      : Promise.resolve({ data: [] as { id: string; email: string; full_name: string }[] }),
    fileIds.length > 0
      ? supabase.from("files").select("id, original_name").in("id", fileIds)
      : Promise.resolve({ data: [] as { id: string; original_name: string }[] }),
    fileIds.length > 0 && memberUserIds.length > 0
      ? supabase.from("file_permissions").select("file_id, user_id").in("file_id", fileIds).in("user_id", memberUserIds)
      : Promise.resolve({ data: [] as { file_id: string; user_id: string }[] }),
  ]);

  const userById = new Map((users ?? []).map((u) => [u.id, u]));
  const fileById = new Map((files ?? []).map((f) => [f.id, f]));
  const roleById = new Map((roles ?? []).map((r) => [r.id, r]));
  const folderById = new Map((folders ?? []).map((f) => [f.id, f]));

  const memberCountByRole = new Map<string, number>();
  for (const member of members ?? []) {
    memberCountByRole.set(member.role_id, (memberCountByRole.get(member.role_id) ?? 0) + 1);
  }

  const fileCountByRole = new Map<string, number>();
  const roleIdsByFile = new Map<string, string[]>();
  for (const roleFile of roleFiles ?? []) {
    fileCountByRole.set(roleFile.role_id, (fileCountByRole.get(roleFile.role_id) ?? 0) + 1);
    const existing = roleIdsByFile.get(roleFile.file_id) ?? [];
    existing.push(roleFile.role_id);
    roleIdsByFile.set(roleFile.file_id, existing);
  }

  const folderGrantsByRole = new Map<string, FolderGrant[]>();
  for (const roleFolder of roleFolders ?? []) {
    const existing = folderGrantsByRole.get(roleFolder.role_id) ?? [];
    existing.push({
      folderId: roleFolder.folder_id,
      folderName: folderById.get(roleFolder.folder_id)?.name ?? "",
      canManage: roleFolder.can_manage,
    });
    folderGrantsByRole.set(roleFolder.role_id, existing);
  }

  const fileCountByFolder = new Map<string, number>();
  for (const sharedFile of sharedFiles ?? []) {
    if (!sharedFile.folder_id) continue;
    fileCountByFolder.set(sharedFile.folder_id, (fileCountByFolder.get(sharedFile.folder_id) ?? 0) + 1);
  }

  const memberIdByUserId = new Map((members ?? []).map((m) => [m.user_id, m.id]));

  const exceptionsByFile = new Map<string, { memberId: string; fullName: string }[]>();
  for (const row of exceptionRows ?? []) {
    const memberId = memberIdByUserId.get(row.user_id);
    if (!memberId) continue;
    const existing = exceptionsByFile.get(row.file_id) ?? [];
    existing.push({ memberId, fullName: userById.get(row.user_id)?.full_name ?? "" });
    exceptionsByFile.set(row.file_id, existing);
  }

  const currentUserRole: OrganizationRole | null =
    access === "owner"
      ? null
      : {
          id: access.roleId,
          name: roleById.get(access.roleId)?.name ?? "",
          canManageMembers: access.canManageMembers,
          canGrantFileAccess: access.canGrantFileAccess,
        };

  const requestingMemberId = access === "owner" ? null : memberIdByUserId.get(requestingUserId) ?? null;

  const folderClosure = buildDescendantClosure(
    (folders ?? []).map((f) => ({ id: f.id, parentFolderId: f.parent_folder_id })),
  );

  const canManageAllFolders = access === "owner" || (access !== null && access.canManageMembers);
  const requesterFolderGrants = access === "owner" ? [] : folderGrantsByRole.get(access.roleId) ?? [];
  const requesterAccessibleFolderIds = Array.from(
    expandFolderIds(requesterFolderGrants.map((grant) => grant.folderId), folderClosure),
  );
  const managedFolderIds = canManageAllFolders
    ? (folders ?? []).map((f) => f.id)
    : Array.from(
        expandFolderIds(
          requesterFolderGrants.filter((grant) => grant.canManage).map((grant) => grant.folderId),
          folderClosure,
        ),
      );
  const requesterManagedFolderIds: "all" | string[] = canManageAllFolders ? "all" : managedFolderIds;

  const allSharedFiles = (sharedFiles ?? []).map((sharedFile) => ({
    fileId: sharedFile.file_id,
    originalName: fileById.get(sharedFile.file_id)?.original_name ?? "",
    sharedBy: userById.get(sharedFile.shared_by)?.full_name ?? "",
    sharedAt: sharedFile.created_at,
    folderId: sharedFile.folder_id,
    folderName: sharedFile.folder_id ? folderById.get(sharedFile.folder_id)?.name ?? null : null,
    roleIdsWithAccess: roleIdsByFile.get(sharedFile.file_id) ?? [],
    exceptions: exceptionsByFile.get(sharedFile.file_id) ?? [],
  }));

  const visibleSharedFiles =
    access === "owner"
      ? allSharedFiles
      : allSharedFiles.filter(
          (file) =>
            file.roleIdsWithAccess.includes(access.roleId) ||
            (file.folderId !== null && requesterAccessibleFolderIds.includes(file.folderId)) ||
            file.exceptions.some((exception) => exception.memberId === requestingMemberId),
        );

  const detail: OrganizationDetail = {
    id: org.id,
    name: org.name,
    ownerId: org.owner_id,
    isCurrentUserOwner: access === "owner",
    currentUserRole,
    canManageAllFolders,
    managedFolderIds,
    folders: (folders ?? []).map((folder) => ({
      id: folder.id,
      name: folder.name,
      parentFolderId: folder.parent_folder_id,
      fileCount: fileCountByFolder.get(folder.id) ?? 0,
    })),
    roles: (roles ?? []).map((role) => ({
      id: role.id,
      name: role.name,
      canManageMembers: role.can_manage_members,
      canGrantFileAccess: role.can_grant_file_access,
      memberCount: memberCountByRole.get(role.id) ?? 0,
      fileCount: fileCountByRole.get(role.id) ?? 0,
      folderGrants: folderGrantsByRole.get(role.id) ?? [],
      canCurrentUserManage: roleIsManageable(
        (folderGrantsByRole.get(role.id) ?? []).map((grant) => grant.folderId),
        role.can_manage_members,
        role.can_grant_file_access,
        requesterManagedFolderIds,
      ),
    })),
    members: (members ?? []).map((member) => {
      const user = userById.get(member.user_id);
      const memberRole = roleById.get(member.role_id);
      return {
        id: member.id,
        userId: member.user_id,
        email: user?.email ?? "",
        fullName: user?.full_name ?? "",
        roleId: member.role_id,
        roleName: memberRole?.name ?? "",
        joinedAt: member.joined_at,
        canCurrentUserManage: roleIsManageable(
          (folderGrantsByRole.get(member.role_id) ?? []).map((grant) => grant.folderId),
          memberRole?.can_manage_members ?? false,
          memberRole?.can_grant_file_access ?? false,
          requesterManagedFolderIds,
        ),
      };
    }),
    sharedFiles: visibleSharedFiles,
    pendingInvites: (invites ?? []).map((invite) => {
      const invitedUser = userById.get(invite.invited_user_id);
      return {
        id: invite.id,
        email: invitedUser?.email ?? "",
        fullName: invitedUser?.full_name ?? "",
        roleId: invite.role_id,
        roleName: roleById.get(invite.role_id)?.name ?? "",
        invitedAt: invite.created_at,
      };
    }),
  };

  if (!canManageAllFolders) {
    return { ...detail, folders: [], roles: [], members: [], sharedFiles: [], pendingInvites: [] };
  }

  return detail;
}
