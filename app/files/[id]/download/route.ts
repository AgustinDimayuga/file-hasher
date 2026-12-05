import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const BUCKET = "secure-files";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = createSupabaseServerClient();

  const { data: file, error: fileError } = await supabase
    .from("files")
    .select("storage_path, original_name, content_type, sha256_hash")
    .eq("id", id)
    .single();

  if (fileError || !file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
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
    return NextResponse.json({ error: "Integrity check failed" }, { status: 409 });
  }

  return new Response(buffer, {
    headers: {
      "Content-Type": file.content_type || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${file.original_name}"`,
    },
  });
}
