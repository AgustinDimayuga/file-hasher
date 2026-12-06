"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";

const BUCKET = "secure-files";

export async function uploadFile(formData: FormData) {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("No file provided");
  }

  const user = await getCurrentUser();
  if (!user) redirect("/");

  const supabase = createSupabaseServerClient();

  const buffer = Buffer.from(await file.arrayBuffer());
  const sha256Hash = createHash("sha256").update(buffer).digest("hex");
  const storagePath = `${user.id}/${randomUUID()}-${file.name}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, buffer, {
      contentType: file.type || "application/octet-stream",
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data: fileRow, error: insertError } = await supabase
    .from("files")
    .insert({
      owner_id: user.id,
      storage_path: storagePath,
      original_name: file.name,
      size_bytes: file.size,
      sha256_hash: sha256Hash,
      content_type: file.type || null,
    })
    .select("id")
    .single();

  if (insertError || !fileRow) {
    await supabase.storage.from(BUCKET).remove([storagePath]);
    throw new Error(insertError?.message ?? "Failed to record uploaded file");
  }

  await supabase.from("audit_log").insert({
    event_type: "upload",
    user_id: user.id,
    file_id: fileRow.id,
    detail: { original_name: file.name, size_bytes: file.size },
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/my-files");
}
