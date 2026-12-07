import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildDescendantClosure, expandFolderIds } from "@/lib/data/folder-tree";

export const getOrgAccessibleFileIds = cache(async (userId: string): Promise<string[]> => {
  const supabase = createSupabaseServerClient();

  const [{ data: memberships }, { data: ownedOrgs }] = await Promise.all([
    supabase.from("organization_members").select("org_id, role_id").eq("user_id", userId),
    supabase.from("organizations").select("id").eq("owner_id", userId),
  ]);

  const fileIds = new Set<string>();

  if (memberships && memberships.length > 0) {
    const roleIds = memberships.map((m) => m.role_id);
    const orgIds = memberships.map((m) => m.org_id);

    const [{ data: roleFiles }, { data: sharedFiles }, { data: roleFolders }, { data: allFolders }] = await Promise.all([
      supabase.from("organization_role_files").select("role_id, file_id").in("role_id", roleIds),
      supabase.from("organization_shared_files").select("org_id, file_id, folder_id").in("org_id", orgIds),
      supabase.from("organization_role_folders").select("role_id, folder_id").in("role_id", roleIds),
      supabase.from("organization_folders").select("id, parent_folder_id").in("org_id", orgIds),
    ]);

    const sharedByOrgFile = new Set((sharedFiles ?? []).map((s) => `${s.org_id}:${s.file_id}`));
    const roleToOrg = new Map(memberships.map((m) => [m.role_id, m.org_id]));

    for (const roleFile of roleFiles ?? []) {
      const orgId = roleToOrg.get(roleFile.role_id);
      if (orgId && sharedByOrgFile.has(`${orgId}:${roleFile.file_id}`)) {
        fileIds.add(roleFile.file_id);
      }
    }

    const closure = buildDescendantClosure(
      (allFolders ?? []).map((f) => ({ id: f.id, parentFolderId: f.parent_folder_id })),
    );
    const grantedFolderIds = expandFolderIds(
      (roleFolders ?? []).map((rf) => rf.folder_id),
      closure,
    );
    for (const sharedFile of sharedFiles ?? []) {
      if (sharedFile.folder_id && grantedFolderIds.has(sharedFile.folder_id)) {
        fileIds.add(sharedFile.file_id);
      }
    }
  }

  if (ownedOrgs && ownedOrgs.length > 0) {
    const ownedOrgIds = ownedOrgs.map((o) => o.id);
    const { data: ownerSharedFiles } = await supabase
      .from("organization_shared_files")
      .select("file_id")
      .in("org_id", ownedOrgIds);

    for (const sharedFile of ownerSharedFiles ?? []) {
      fileIds.add(sharedFile.file_id);
    }
  }

  if (fileIds.size === 0) return [];

  const { data: ownedFiles } = await supabase
    .from("files")
    .select("id")
    .eq("owner_id", userId)
    .in("id", Array.from(fileIds));

  const ownedFileIdSet = new Set((ownedFiles ?? []).map((f) => f.id));
  return Array.from(fileIds).filter((id) => !ownedFileIdSet.has(id));
});

export async function canUserAccessFile(userId: string, fileId: string): Promise<boolean> {
  const supabase = createSupabaseServerClient();

  const { data: file } = await supabase.from("files").select("owner_id").eq("id", fileId).maybeSingle();
  if (!file) return false;
  if (file.owner_id === userId) return true;

  const { data: permission } = await supabase
    .from("file_permissions")
    .select("id")
    .eq("file_id", fileId)
    .eq("user_id", userId)
    .maybeSingle();
  if (permission) return true;

  const orgAccessibleFileIds = await getOrgAccessibleFileIds(userId);
  return orgAccessibleFileIds.includes(fileId);
}
