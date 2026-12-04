import { Archive, FileSpreadsheet, FileText, Image, File } from "lucide-react";
import type { FileKind } from "./types";

const ICONS_BY_KIND: Record<FileKind, typeof File> = {
  pdf: FileText,
  spreadsheet: FileSpreadsheet,
  archive: Archive,
  image: Image,
  doc: FileText,
  other: File,
};

const COLORS_BY_KIND: Record<FileKind, string> = {
  pdf: "text-red-500 bg-red-50 dark:bg-red-950",
  spreadsheet: "text-emerald-500 bg-emerald-50 dark:bg-emerald-950",
  archive: "text-amber-500 bg-amber-50 dark:bg-amber-950",
  image: "text-blue-500 bg-blue-50 dark:bg-blue-950",
  doc: "text-indigo-500 bg-indigo-50 dark:bg-indigo-950",
  other: "text-zinc-500 bg-zinc-100 dark:bg-zinc-900",
};

export function FileIcon({ kind }: { kind: FileKind }) {
  const Icon = ICONS_BY_KIND[kind];
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${COLORS_BY_KIND[kind]}`}>
      <Icon className="h-4.5 w-4.5" />
    </span>
  );
}
