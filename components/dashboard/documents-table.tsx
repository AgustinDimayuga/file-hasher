"use client";

import { useEffect, useState } from "react";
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
  destinationKey,
  highlightId,
}: {
  documents: DashboardDocument[];
  hideShare?: boolean;
  manageHref?: string;
  destinationKey?: string;
  highlightId?: string;
}) {
  const { pendingUpload } = useUploadProgress();
  const showPendingRow = Boolean(pendingUpload && destinationKey && pendingUpload.destinationKey === destinationKey);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [flashId, setFlashId] = useState<string | null>(highlightId ?? null);

  useEffect(() => {
    if (!highlightId) return;
    setFlashId(highlightId);
    const el = document.getElementById(`doc-row-${highlightId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    const timeout = setTimeout(() => setFlashId(null), 2200);
    return () => clearTimeout(timeout);
  }, [highlightId]);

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
        {showPendingRow && <DocumentRowSkeleton key="pending-upload" />}
        {documents.map((doc) => (
          <tr
            key={doc.id}
            id={`doc-row-${doc.id}`}
            className={`border-b border-zinc-100 text-sm transition-colors duration-700 hover:bg-zinc-50 dark:border-zinc-900 dark:hover:bg-zinc-900/50 ${
              deletingIds.has(doc.id) ? "pointer-events-none opacity-40" : ""
            } ${flashId === doc.id ? "bg-indigo-50 dark:bg-indigo-950/40" : ""}`}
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
                hideShare={hideShare || !doc.canUpdate}
                manageHref={manageHref}
                hideDelete={!doc.canDelete}
                hideUpdate={!doc.canUpdate}
                onDeletingChange={(deleting) => setRowDeleting(doc.id, deleting)}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
