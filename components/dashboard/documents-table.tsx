"use client";

import { useState } from "react";
import type { DashboardDocument } from "./types";
import { FileIcon } from "./file-icon";
import { Avatar } from "./avatar";
import { RowActions } from "./row-actions";
import { DocumentRowSkeleton } from "./documents-skeleton";
import { useUploadProgress } from "./upload-progress-context";

export function DocumentsTable({
  documents,
  hideShare,
  manageHref,
}: {
  documents: DashboardDocument[];
  hideShare?: boolean;
  manageHref?: string;
}) {
  const { pendingFileName } = useUploadProgress();
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());

  function setRowDeleting(id: string, deleting: boolean) {
    setDeletingIds((prev) => {
      const next = new Set(prev);
      if (deleting) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800">
          <th className="py-3 pr-4 font-medium">File name</th>
          <th className="py-3 pr-4 font-medium">Date uploaded</th>
          <th className="py-3 pr-4 font-medium">Last updated</th>
          <th className="py-3 pr-4 font-medium">Owner</th>
          <th className="w-8 py-3" />
        </tr>
      </thead>
      <tbody>
        {pendingFileName && <DocumentRowSkeleton key="pending-upload" />}
        {documents.map((doc) => (
          <tr
            key={doc.id}
            className={`border-b border-zinc-100 text-sm transition-opacity duration-200 hover:bg-zinc-50 dark:border-zinc-900 dark:hover:bg-zinc-900/50 ${
              deletingIds.has(doc.id) ? "pointer-events-none opacity-40" : ""
            }`}
          >
            <td className="py-3 pr-4">
              <div className="flex items-center gap-3">
                <FileIcon kind={doc.kind} />
                <div>
                  <div className="font-medium">{doc.name}</div>
                  <div className="text-xs text-zinc-400">{doc.sizeLabel}</div>
                </div>
              </div>
            </td>
            <td className="py-3 pr-4 text-zinc-500">{doc.uploadedAt}</td>
            <td className="py-3 pr-4 text-zinc-500">{doc.updatedAt}</td>
            <td className="py-3 pr-4">
              <Avatar initials={doc.owner.initials} name={doc.owner.name} />
            </td>
            <td className="py-3 text-right">
              <RowActions
                documentId={doc.id}
                fileName={doc.name}
                hideShare={hideShare}
                manageHref={manageHref}
                hideDelete={!doc.canDelete}
                onDeletingChange={(deleting) => setRowDeleting(doc.id, deleting)}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
