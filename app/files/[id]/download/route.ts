import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { canUserAccessFile } from "@/lib/data/file-access";
import { logAuditEvent } from "@/lib/data/audit-log";

const BUCKET = "secure-files";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createSupabaseServerClient();

  const { data: file, error: fileError } = await supabase
    .from("files")
    .select("storage_path, original_name, content_type, sha256_hash")
    .eq("id", id)
    .maybeSingle();

  if (fileError || !file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const hasAccess = await canUserAccessFile(user.id, id);
  if (!hasAccess) {
    await logAuditEvent({
      eventType: "download_denied",
      actorId: user.id,
      fileId: id,
      detail: { actorName: user.full_name, actorEmail: user.email, fileName: file.original_name },
    });
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: blob, error: downloadError } = await supabase.storage
    .from(BUCKET)
    .download(file.storage_path);

  if (downloadError || !blob) {
    return NextResponse.json({ error: "Failed to retrieve file" }, { status: 500 });
  }

  const buffer = Buffer.from(await blob.arrayBuffer());
  const actualHash = createHash("sha256").update(buffer).digest("hex");

  if (actualHash !== file.sha256_hash) {
    await logAuditEvent({
      eventType: "integrity_failure",
      actorId: user.id,
      fileId: id,
      detail: { actorName: user.full_name, actorEmail: user.email, fileName: file.original_name },
    });
    return NextResponse.json({ error: "Integrity check failed" }, { status: 409 });
  }

  await logAuditEvent({
    eventType: "download",
    actorId: user.id,
    fileId: id,
    detail: { actorName: user.full_name, actorEmail: user.email, fileName: file.original_name },
  });

  return new Response(buffer, {
    headers: {
      "Content-Type": file.content_type || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${file.original_name}"`,
    },
  });
}
