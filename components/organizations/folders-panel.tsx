"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Folder, Trash2 } from "lucide-react";
import type { OrganizationDetail } from "@/lib/data/organizations";
import { deleteFolder } from "@/lib/actions/organizations";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { sortFoldersWithDepth } from "@/lib/data/folder-tree";

export function FoldersPanel({ organization }: { organization: OrganizationDetail }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete(folderId: string) {
    setDeletingId(null);
    setPendingId(folderId);
    setError(null);

    const result = await deleteFolder(folderId);

    if (!result.success) {
      setPendingId(null);
      setError(result.error);
      return;
    }

    startTransition(() => router.refresh());
  }

  if (organization.folders.length === 0) return null;

  const folders = sortFoldersWithDepth(organization.folders);

  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold">Folders</h2>
      <p className="mt-1 text-sm text-zinc-500">
        Use the Browse view to create folders in place. Delete a folder here if you manage it.
      </p>

      {error && (
        <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2">
        {folders.map((folder) => (
          <div
            key={folder.id}
            style={{ marginLeft: `${folder.depth * 1.5}rem` }}
            className={`flex items-center justify-between rounded-lg border border-zinc-200 px-4 py-3 text-sm transition-opacity dark:border-zinc-800 ${
              pendingId === folder.id ? "pointer-events-none opacity-40" : ""
            }`}
          >
            <div className="flex items-center gap-2">
              <Folder className="h-4 w-4 text-zinc-400" />
              <span className="font-medium">{folder.name}</span>
            </div>
            <div className="flex items-center gap-3 text-zinc-500">
              <span className="flex items-center gap-1 text-xs">
                <FileText className="h-3.5 w-3.5" />
                {folder.fileCount}
              </span>
              {(organization.canManageAllFolders || organization.managedFolderIds.includes(folder.id)) && (
                <button
                  onClick={() => setDeletingId(folder.id)}
                  className="rounded cursor-pointer p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {deletingId && (
        <ConfirmDialog
          title="Delete this folder?"
          description="Subfolders and their contents are removed too. Files stay shared with the organization but become unfiled."
          confirmLabel="Delete"
          destructive
          onConfirm={() => handleDelete(deletingId)}
          onCancel={() => setDeletingId(null)}
        />
      )}
    </section>
  );
}
