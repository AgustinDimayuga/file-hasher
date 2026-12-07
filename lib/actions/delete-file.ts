"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getManagedFolderIds } from "@/lib/data/organizations";
import { logAuditEvent } from "@/lib/data/audit-log";

const BUCKET = "secure-files";

export type DeleteFileResult = { success: true } | { success: false; error: string };

export async function deleteFile(fileId: string): Promise<DeleteFileResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: "You must be signed in to delete files." };
  }

  const supabase = createSupabaseServerClient();

  const { data: file, error: fetchError } = await supabase
    .from("files")
    .select("id, owner_id, storage_path, original_name")
    .eq("id", fileId)
    .maybeSingle();

  if (fetchError || !file) {
    return { success: false, error: "File not found." };
  }

  const isOwner = file.owner_id === user.id;

  const { data: orgShares } = await supabase
    .from("organization_shared_files")
    .select("org_id, folder_id")
    .eq("file_id", fileId);

  if (!isOwner && (orgShares ?? []).length === 0) {
    return { success: false, error: "Only the file owner can delete this file." };
  }

  for (const share of orgShares ?? []) {
    const managed = await getManagedFolderIds(share.org_id, user.id);
    const canManageThisShare = managed === "all" || (share.folder_id !== null && managed.includes(share.folder_id));
    if (!canManageThisShare) {
      return {
        success: false,
        error: "This file is shared with an organization. Only someone who manages that folder can delete it.",
      };
    }
  }

  const { error: storageError } = await supabase.storage.from(BUCKET).remove([file.storage_path]);
  if (storageError) {
    return { success: false, error: "Failed to delete file from storage." };
  }

  const { error: deleteError } = await supabase.from("files").delete().eq("id", fileId);
  if (deleteError) {
    return { success: false, error: "Failed to delete file record." };
  }

  await logAuditEvent({
    eventType: "file_deleted",
    actorId: user.id,
    fileId: null,
    detail: { actorName: user.full_name, actorEmail: user.email, fileName: file.original_name },
  });

  revalidatePath("/dashboard", "layout");

  return { success: true };
}
