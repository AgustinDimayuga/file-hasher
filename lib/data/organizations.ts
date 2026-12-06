import { createSupabaseServerClient } from "@/lib/supabase/server";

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

export type OrganizationDetail = {
  id: string;
  name: string;
  ownerId: string;
  isCurrentUserOwner: boolean;
  currentUserRole: OrganizationRole | null;
  roles: (OrganizationRole & { memberCount: number; fileCount: number })[];
  members: {
    id: string;
    userId: string;
    email: string;
    fullName: string;
    roleId: string;
    roleName: string;
    joinedAt: string;
  }[];
  sharedFiles: {
    fileId: string;
    originalName: string;
    sharedBy: string;
    sharedAt: string;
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

export async function getUserRoleInOrg(orgId: string, userId: string): Promise<UserOrgAccess> {
  const supabase = createSupabaseServerClient();

  const { data: org } = await supabase.from("organizations").select("owner_id").eq("id", orgId).maybeSingle();
  if (!org) return null;
  if (org.owner_id === userId) return "owner";

  const { data: membership } = await supabase
    .from("organization_members")
    .select("role_id")
    .eq("org_id", orgId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!membership) return null;

  const { data: role } = await supabase
    .from("organization_roles")
    .select("id, can_manage_members, can_grant_file_access")
    .eq("id", membership.role_id)
    .maybeSingle();
  if (!role) return null;

  return {
    roleId: role.id,
    canManageMembers: role.can_manage_members,
    canGrantFileAccess: role.can_grant_file_access,
  };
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

export async function getOrganizationsForUser(userId: string): Promise<OrgSummary[]> {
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
}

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

  const [{ data: members }, { data: sharedFiles }, { data: roleFiles }, { data: invites }] = await Promise.all([
    supabase.from("organization_members").select("id, user_id, role_id, joined_at").eq("org_id", orgId),
    supabase.from("organization_shared_files").select("file_id, shared_by, created_at").eq("org_id", orgId),
    roleIds.length > 0
      ? supabase.from("organization_role_files").select("role_id, file_id").in("role_id", roleIds)
      : Promise.resolve({ data: [] as { role_id: string; file_id: string }[] }),
    supabase
      .from("organization_invites")
      .select("id, invited_user_id, role_id, created_at")
      .eq("org_id", orgId),
  ]);

  const userIds = Array.from(
    new Set([
      ...(members ?? []).map((m) => m.user_id),
      ...(sharedFiles ?? []).map((f) => f.shared_by),
      ...(invites ?? []).map((i) => i.invited_user_id),
    ]),
  );
  const fileIds = (sharedFiles ?? []).map((f) => f.file_id);

  const [{ data: users }, { data: files }] = await Promise.all([
    userIds.length > 0
      ? supabase.from("users").select("id, email, full_name").in("id", userIds)
      : Promise.resolve({ data: [] as { id: string; email: string; full_name: string }[] }),
    fileIds.length > 0
      ? supabase.from("files").select("id, original_name").in("id", fileIds)
      : Promise.resolve({ data: [] as { id: string; original_name: string }[] }),
  ]);

  const userById = new Map((users ?? []).map((u) => [u.id, u]));
  const fileById = new Map((files ?? []).map((f) => [f.id, f]));
  const roleById = new Map((roles ?? []).map((r) => [r.id, r]));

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

  const memberIdByUserId = new Map((members ?? []).map((m) => [m.user_id, m.id]));
  const memberUserIds = (members ?? []).map((m) => m.user_id);

  const { data: exceptionRows } =
    fileIds.length > 0 && memberUserIds.length > 0
      ? await supabase
          .from("file_permissions")
          .select("file_id, user_id")
          .in("file_id", fileIds)
          .in("user_id", memberUserIds)
      : { data: [] as { file_id: string; user_id: string }[] };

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

  const allSharedFiles = (sharedFiles ?? []).map((sharedFile) => ({
    fileId: sharedFile.file_id,
    originalName: fileById.get(sharedFile.file_id)?.original_name ?? "",
    sharedBy: userById.get(sharedFile.shared_by)?.full_name ?? "",
    sharedAt: sharedFile.created_at,
    roleIdsWithAccess: roleIdsByFile.get(sharedFile.file_id) ?? [],
    exceptions: exceptionsByFile.get(sharedFile.file_id) ?? [],
  }));

  const visibleSharedFiles =
    access === "owner"
      ? allSharedFiles
      : allSharedFiles.filter(
          (file) =>
            file.roleIdsWithAccess.includes(access.roleId) ||
            file.exceptions.some((exception) => exception.memberId === requestingMemberId),
        );

  return {
    id: org.id,
    name: org.name,
    ownerId: org.owner_id,
    isCurrentUserOwner: access === "owner",
    currentUserRole,
    roles: (roles ?? []).map((role) => ({
      id: role.id,
      name: role.name,
      canManageMembers: role.can_manage_members,
      canGrantFileAccess: role.can_grant_file_access,
      memberCount: memberCountByRole.get(role.id) ?? 0,
      fileCount: fileCountByRole.get(role.id) ?? 0,
    })),
    members: (members ?? []).map((member) => {
      const user = userById.get(member.user_id);
      return {
        id: member.id,
        userId: member.user_id,
        email: user?.email ?? "",
        fullName: user?.full_name ?? "",
        roleId: member.role_id,
        roleName: roleById.get(member.role_id)?.name ?? "",
        joinedAt: member.joined_at,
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
}
