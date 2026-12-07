"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logAuditEvent } from "@/lib/data/audit-log";
import { canUserAccessFile } from "@/lib/data/file-access";

const BUCKET = "secure-files";

export type UpdateFileResult = { success: true } | { success: false; error: string };

export async function updateFile(fileId: string, formData: FormData): Promise<UpdateFileResult> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: "Choose a file first." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: "You must be signed in to update files." };
  }

  const supabase = createSupabaseServerClient();

  const { data: existing, error: fetchError } = await supabase
    .from("files")
    .select("id, owner_id, storage_path, original_name")
    .eq("id", fileId)
    .maybeSingle();

  if (fetchError || !existing) {
    return { success: false, error: "File not found." };
  }

  if (!(await canUserAccessFile(user.id, fileId))) {
    return { success: false, error: "You don't have access to this file." };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const sha256Hash = createHash("sha256").update(buffer).digest("hex");
  const newStoragePath = `${user.id}/${randomUUID()}-${file.name}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(newStoragePath, buffer, {
      contentType: file.type || "application/octet-stream",
    });

  if (uploadError) {
    return { success: false, error: uploadError.message };
  }

  const { error: updateError } = await supabase
    .from("files")
    .update({
      storage_path: newStoragePath,
      size_bytes: file.size,
      sha256_hash: sha256Hash,
      content_type: file.type || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", fileId);

  if (updateError) {
    await supabase.storage.from(BUCKET).remove([newStoragePath]);
    return { success: false, error: "Failed to update file record." };
  }

  await supabase.storage.from(BUCKET).remove([existing.storage_path]);

  await logAuditEvent({
    eventType: "file_updated",
    actorId: user.id,
    fileId,
    detail: { actorName: user.full_name, actorEmail: user.email, fileName: existing.original_name, sizeBytes: file.size },
  });

  revalidatePath("/dashboard", "layout");

  return { success: true };
}
