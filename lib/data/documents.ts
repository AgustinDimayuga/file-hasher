import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getOrgAccessibleFileIds } from "@/lib/data/file-access";
import type { DashboardDocument } from "@/components/dashboard/types";
import { inferFileKind } from "./file-kind";
import { formatDate, formatFileSize, formatRelativeTime, toInitials } from "./format";

type OwnerRow = {
  id: string;
  email: string;
  full_name: string;
};

type FileRow = {
  id: string;
  original_name: string;
  content_type: string | null;
  size_bytes: number;
  created_at: string;
  updated_at: string;
  owner: OwnerRow;
};

function toDisplayDocument(file: FileRow): DashboardDocument {
  return {
    id: file.id,
    name: file.original_name,
    kind: inferFileKind(file.content_type, file.original_name),
    sizeLabel: formatFileSize(file.size_bytes),
    uploadedAt: formatDate(file.created_at),
    updatedAt: formatRelativeTime(file.updated_at),
    owner: {
      name: file.owner.full_name,
      initials: toInitials(file.owner.full_name),
    },
  };
}

const FILE_SELECT = "id, original_name, content_type, size_bytes, created_at, updated_at, owner:users!owner_id(id, email, full_name)";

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

export async function getMyFiles(userId: string): Promise<DashboardDocument[]> {
  const rows = await getMyFileRows(userId);
  return sortByCreatedAtDesc(rows).map(toDisplayDocument);
}

export async function getSharedWithMe(userId: string): Promise<DashboardDocument[]> {
  const rows = await getSharedFileRows(userId);
  return sortByCreatedAtDesc(rows).map(toDisplayDocument);
}

export async function getVisibleDocuments(userId: string): Promise<DashboardDocument[]> {
  const [mine, shared] = await Promise.all([getMyFileRows(userId), getSharedFileRows(userId)]);
  return sortByCreatedAtDesc([...mine, ...shared]).map(toDisplayDocument);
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
