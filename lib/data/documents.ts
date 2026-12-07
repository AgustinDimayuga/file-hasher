import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getOrgAccessibleFileIds } from "@/lib/data/file-access";
import { getManagedFolderIds } from "@/lib/data/organizations";
import type { DashboardDocument } from "@/components/dashboard/types";
import { FILE_SELECT, toDisplayDocument, type FileRow } from "./file-display";

export { FILE_SELECT, toDisplayDocument, type FileRow };

async function getMyFileRows(userId: string): Promise<FileRow[]> {
  const supabase = createSupabaseServerClient();

  const { data, error } = await supabase
    .from("files")
    .select(FILE_SELECT)
    .eq("owner_id", userId)
    .overrideTypes<FileRow[]>();

  if (error) throw new Error(error.message);
  return data ?? [];
}

async function getSharedFileIds(userId: string): Promise<string[]> {
  const supabase = createSupabaseServerClient();

  const { data: permissions, error } = await supabase
    .from("file_permissions")
    .select("file_id")
    .eq("user_id", userId);

  if (error) throw new Error(error.message);

  const orgFileIds = await getOrgAccessibleFileIds(userId);
  return Array.from(new Set([...(permissions ?? []).map((p) => p.file_id), ...orgFileIds]));
}

async function getSharedFileRows(userId: string): Promise<FileRow[]> {
  const supabase = createSupabaseServerClient();
  const fileIds = await getSharedFileIds(userId);
  if (fileIds.length === 0) return [];

  const { data, error } = await supabase
    .from("files")
    .select(FILE_SELECT)
    .in("id", fileIds)
    .overrideTypes<FileRow[]>();

  if (error) throw new Error(error.message);
  return data ?? [];
}

function sortByCreatedAtDesc(rows: FileRow[]): FileRow[] {
  return [...rows].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
}

async function computeCanDeleteMap(fileIds: string[], userId: string): Promise<Map<string, boolean>> {
  if (fileIds.length === 0) return new Map();

  const supabase = createSupabaseServerClient();
  const { data: shares } = await supabase
    .from("organization_shared_files")
    .select("file_id, org_id, folder_id")
    .in("file_id", fileIds);

  if (!shares || shares.length === 0) {
    return new Map(fileIds.map((id) => [id, true]));
  }

  const sharesByFile = new Map<string, { org_id: string; folder_id: string | null }[]>();
  for (const share of shares) {
    const existing = sharesByFile.get(share.file_id) ?? [];
    existing.push(share);
    sharesByFile.set(share.file_id, existing);
  }

  const uniqueOrgIds = Array.from(new Set(shares.map((s) => s.org_id)));
  const managedByOrg = new Map<string, "all" | string[]>();
  await Promise.all(
    uniqueOrgIds.map(async (orgId) => {
      managedByOrg.set(orgId, await getManagedFolderIds(orgId, userId));
    }),
  );

  const result = new Map<string, boolean>();
  for (const fileId of fileIds) {
    const fileShares = sharesByFile.get(fileId) ?? [];
    const canDelete = fileShares.every((share) => {
      const managed = managedByOrg.get(share.org_id) ?? [];
      return managed === "all" || (share.folder_id !== null && managed.includes(share.folder_id));
    });
    result.set(fileId, canDelete);
  }
  return result;
}

export async function getMyFiles(userId: string): Promise<DashboardDocument[]> {
  const rows = sortByCreatedAtDesc(await getMyFileRows(userId));
  const canDeleteMap = await computeCanDeleteMap(rows.map((r) => r.id), userId);
  return rows.map((row) => toDisplayDocument(row, canDeleteMap.get(row.id) ?? true, true));
}

export async function getSharedWithMe(userId: string): Promise<DashboardDocument[]> {
  const rows = sortByCreatedAtDesc(await getSharedFileRows(userId));
  return rows.map((row) => toDisplayDocument(row, false, false));
}

export async function getVisibleDocuments(userId: string): Promise<DashboardDocument[]> {
  const [mine, shared] = await Promise.all([getMyFileRows(userId), getSharedFileRows(userId)]);
  const canDeleteMap = await computeCanDeleteMap(mine.map((r) => r.id), userId);
  const mineIds = new Set(mine.map((r) => r.id));
  const sorted = sortByCreatedAtDesc([...mine, ...shared]);
  return sorted.map((row) => {
    const isMine = mineIds.has(row.id);
    return toDisplayDocument(row, isMine ? canDeleteMap.get(row.id) ?? true : false, isMine);
  });
}

export async function getNavCounts(userId: string) {
  const supabase = createSupabaseServerClient();

  const [myFiles, sharedFileIds] = await Promise.all([
    supabase.from("files").select("id", { count: "exact", head: true }).eq("owner_id", userId),
    getSharedFileIds(userId),
  ]);

  if (myFiles.error) throw new Error(myFiles.error.message);

  return {
    myFiles: myFiles.count ?? 0,
    shared: sharedFileIds.length,
  };
}
