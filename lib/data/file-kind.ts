import type { FileKind } from "@/components/dashboard/types";

export function inferFileKind(contentType: string | null, name: string): FileKind {
  const extension = name.split(".").pop()?.toLowerCase() ?? "";

  if (contentType === "application/pdf" || extension === "pdf") return "pdf";
  if (contentType?.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(extension)) {
    return "image";
  }
  if (
    contentType?.includes("spreadsheet") ||
    ["xlsx", "xls", "csv"].includes(extension)
  ) {
    return "spreadsheet";
  }
  if (contentType?.includes("zip") || ["zip", "tar", "gz", "rar", "7z"].includes(extension)) {
    return "archive";
  }
  if (
    contentType?.includes("document") ||
    contentType === "text/plain" ||
    ["doc", "docx", "txt", "md"].includes(extension)
  ) {
    return "doc";
  }

  return "other";
}
