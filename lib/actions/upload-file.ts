"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { canAccessFolder, getUserRoleInOrg } from "@/lib/data/organizations";
import { logAuditEvent } from "@/lib/data/audit-log";

const BUCKET = "secure-files";

export async function uploadFile(formData: FormData) {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("No file provided");
  }

  const user = await getCurrentUser();
  if (!user) redirect("/");

  const orgId = String(formData.get("orgId") ?? "").trim() || null;
  const rawFolderId = String(formData.get("folderId") ?? "").trim();
  const folderId = rawFolderId.length > 0 ? rawFolderId : null;

  if (orgId) {
    const access = await getUserRoleInOrg(orgId, user.id);
    if (!access) throw new Error("You don't belong to that organization.");
    if (!(await canAccessFolder(orgId, user.id, folderId))) {
      throw new Error("You don't have access to that folder.");
    }
  }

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

  await logAuditEvent({
    eventType: "upload",
    actorId: user.id,
    fileId: fileRow.id,
    detail: { actorName: user.full_name, actorEmail: user.email, fileName: file.name, sizeBytes: file.size },
  });

  if (orgId) {
    await supabase
      .from("organization_shared_files")
      .insert({ org_id: orgId, file_id: fileRow.id, shared_by: user.id, folder_id: folderId });

    let folderName: string | undefined;
    if (folderId) {
      const { data: folder } = await supabase.from("organization_folders").select("name").eq("id", folderId).maybeSingle();
      folderName = folder?.name;
    }

    await logAuditEvent({
      eventType: "org_file_shared",
      actorId: user.id,
      fileId: fileRow.id,
      orgId,
      folderId,
      detail: { actorName: user.full_name, actorEmail: user.email, fileName: file.name, folderName },
    });

    revalidatePath(`/dashboard/organizations/${orgId}`, "layout");
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/my-files");
}
