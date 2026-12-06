"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Plus, Trash2, X } from "lucide-react";
import type { OrganizationDetail } from "@/lib/data/organizations";
import { revokeFileException, setFileFolder, setRoleFileAccess, unshareFileFromOrg } from "@/lib/actions/organizations";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { sortFoldersWithDepth } from "@/lib/data/folder-tree";
import { GrantExceptionDialog } from "./grant-exception-dialog";

export function SharedFilesPanel({ organization }: { organization: OrganizationDetail }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [unsharingId, setUnsharingId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [grantingExceptionFor, setGrantingExceptionFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canGrantExceptions =
    organization.isCurrentUserOwner || organization.currentUserRole?.canGrantFileAccess === true;

  async function handleUnshare(fileId: string) {
    setUnsharingId(null);
    setPendingId(fileId);
    setError(null);

    const result = await unshareFileFromOrg(organization.id, fileId);

    if (!result.success) {
      setPendingId(null);
      setError(result.error);
      return;
    }

    startTransition(() => router.refresh());
  }

  async function handleToggleRole(roleId: string, fileId: string, grant: boolean) {
    setError(null);
    const result = await setRoleFileAccess(roleId, fileId, grant);
    if (!result.success) {
      setError(result.error);
      return;
    }
    startTransition(() => router.refresh());
  }

  async function handleFolderChange(fileId: string, folderId: string | null) {
    setError(null);
    const result = await setFileFolder(organization.id, fileId, folderId);
    if (!result.success) {
      setError(result.error);
      return;
    }
    startTransition(() => router.refresh());
  }

  async function handleRevokeException(memberId: string, fileId: string) {
    setError(null);
    const result = await revokeFileException(organization.id, memberId, fileId);
    if (!result.success) {
      setError(result.error);
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold">Shared files</h2>
      <p className="mt-1 text-sm text-zinc-500">
        Files shared into this organization, and which roles can access each one.
      </p>

      {error && (
        <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2">
        {organization.sharedFiles.length === 0 && (
          <p className="text-sm text-zinc-500">
            No files shared with this organization yet. Share a file from your dashboard using its &quot;Share&quot;
            menu.
          </p>
        )}
        {organization.sharedFiles.map((file) => {
          const isExpanded = expandedId === file.fileId;
          const isPending = pendingId === file.fileId;
          const alreadyCoveredMemberIds = new Set<string>([
            ...organization.members
              .filter((member) => file.roleIdsWithAccess.includes(member.roleId))
              .map((member) => member.id),
            ...file.exceptions.map((exception) => exception.memberId),
          ]);

          return (
            <div
              key={file.fileId}
              className={`rounded-lg border border-zinc-200 text-sm transition-opacity dark:border-zinc-800 ${
                isPending ? "pointer-events-none opacity-40" : ""
              }`}
            >
              <div className="flex items-center justify-between px-4 py-3">
                <button
                  onClick={() => setExpandedId(isExpanded ? null : file.fileId)}
                  className="flex items-center gap-2 text-left"
                >
                  {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{file.originalName}</span>
                      {file.folderName && (
                        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                          {file.folderName}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-zinc-500">Shared by {file.sharedBy}</div>
                  </div>
                </button>
                {organization.isCurrentUserOwner && (
                  <button
                    onClick={() => setUnsharingId(file.fileId)}
                    className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {isExpanded && (
                <div className="border-t border-zinc-100 px-4 py-3 dark:border-zinc-900">
                  {(organization.canManageAllFolders ||
                    file.folderId === null ||
                    organization.managedFolderIds.includes(file.folderId)) && (
                    <div className="mb-4">
                      <div className="text-xs font-medium uppercase text-zinc-400">Folder</div>
                      <select
                        value={file.folderId ?? ""}
                        onChange={(event) => handleFolderChange(file.fileId, event.target.value || null)}
                        className="mt-2 rounded-lg border border-zinc-200 bg-transparent px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-800"
                      >
                        <option value="">No folder</option>
                        {sortFoldersWithDepth(
                          organization.canManageAllFolders
                            ? organization.folders
                            : organization.folders.filter((folder) => organization.managedFolderIds.includes(folder.id)),
                        ).map((folder) => (
                          <option key={folder.id} value={folder.id}>
                            {"— ".repeat(folder.depth + 1)}
                            {folder.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {organization.isCurrentUserOwner && (
                    <div>
                      <div className="text-xs font-medium uppercase text-zinc-400">Role access</div>
                      <div className="mt-2 flex flex-wrap gap-3">
                        {organization.roles.map((role) => (
                          <label key={role.id} className="flex items-center gap-2 text-sm">
                            <Checkbox
                              checked={file.roleIdsWithAccess.includes(role.id)}
                              onChange={(event) => handleToggleRole(role.id, file.fileId, event.target.checked)}
                            />
                            {role.name}
                          </label>
                        ))}
                        {organization.roles.length === 0 && (
                          <span className="text-xs text-zinc-500">No roles yet.</span>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="mt-4">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-medium uppercase text-zinc-400">Individual exceptions</div>
                      {canGrantExceptions && (
                        <button
                          onClick={() => setGrantingExceptionFor(file.fileId)}
                          className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                        >
                          <Plus className="h-3 w-3" />
                          Grant to member
                        </button>
                      )}
                    </div>
                    <div className="mt-2 flex flex-col gap-1">
                      {file.exceptions.length === 0 && (
                        <span className="text-xs text-zinc-500">No individual exceptions.</span>
                      )}
                      {file.exceptions.map((exception) => (
                        <div key={exception.memberId} className="flex items-center justify-between text-sm">
                          <span>{exception.fullName}</span>
                          {canGrantExceptions && (
                            <button
                              onClick={() => handleRevokeException(exception.memberId, file.fileId)}
                              className="text-zinc-400 hover:text-red-600"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {grantingExceptionFor === file.fileId && (
                    <GrantExceptionDialog
                      orgId={organization.id}
                      fileId={file.fileId}
                      members={organization.members}
                      alreadyCoveredMemberIds={alreadyCoveredMemberIds}
                      onClose={() => setGrantingExceptionFor(null)}
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {unsharingId && (
        <ConfirmDialog
          title="Unshare this file?"
          description="Members will lose any access they had to this file through this organization."
          confirmLabel="Unshare"
          destructive
          onConfirm={() => handleUnshare(unsharingId)}
          onCancel={() => setUnsharingId(null)}
        />
      )}
    </section>
  );
}
