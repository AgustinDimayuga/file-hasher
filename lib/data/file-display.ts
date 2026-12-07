import type { DashboardDocument } from "@/components/dashboard/types";
import { inferFileKind } from "./file-kind";
import { formatDate, formatFileSize, formatRelativeTime, toInitials } from "./format";

type OwnerRow = {
  id: string;
  email: string;
  full_name: string;
};

export type FileRow = {
  id: string;
  original_name: string;
  content_type: string | null;
  size_bytes: number;
  created_at: string;
  updated_at: string;
  owner: OwnerRow;
};

export const FILE_SELECT =
  "id, original_name, content_type, size_bytes, created_at, updated_at, owner:users!owner_id(id, email, full_name)";

export function toDisplayDocument(
  file: FileRow,
  canDelete: boolean,
  canUpdate: boolean,
  canShare: boolean,
): DashboardDocument {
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
    canDelete,
    canUpdate,
    canShare,
  };
}
