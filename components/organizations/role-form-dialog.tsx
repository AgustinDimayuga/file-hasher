"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createRole, updateRole } from "@/lib/actions/organizations";
import { Spinner } from "@/components/ui/spinner";
import { Checkbox } from "@/components/ui/checkbox";
import { sortFoldersWithDepth } from "@/lib/data/folder-tree";

export type RoleFormScope = {
  isCurrentUserOwner: boolean;
  canManageAllFolders: boolean;
  managedFolderIds: string[];
  folders: { id: string; name: string; parentFolderId: string | null; fileCount: number }[];
};

export type RoleFormRole = {
  id: string;
  name: string;
  canManageMembers: boolean;
  canGrantFileAccess: boolean;
  folderGrants: { folderId: string; folderName: string; canManage: boolean }[];
};

export function RoleFormDialog({
  orgId,
  scope,
  role,
  onClose,
}: {
  orgId: string;
  scope: RoleFormScope;
  role?: RoleFormRole;
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableFolders = sortFoldersWithDepth(
    scope.canManageAllFolders
      ? scope.folders
      : scope.folders.filter((folder) => scope.managedFolderIds.includes(folder.id)),
  );

  const initialAccess = new Set((role?.folderGrants ?? []).map((grant) => grant.folderId));
  const initialManage = new Set(
    (role?.folderGrants ?? []).filter((grant) => grant.canManage).map((grant) => grant.folderId),
  );
  const [access, setAccess] = useState(initialAccess);
  const [manage, setManage] = useState(initialManage);

  function toggleAccess(folderId: string, checked: boolean) {
    setAccess((prev) => {
      const next = new Set(prev);
      if (checked) next.add(folderId);
      else next.delete(folderId);
      return next;
    });
    if (!checked) {
      setManage((prev) => {
        const next = new Set(prev);
        next.delete(folderId);
        return next;
      });
    }
  }

  function toggleManage(folderId: string, checked: boolean) {
    setManage((prev) => {
      const next = new Set(prev);
      if (checked) next.add(folderId);
      else next.delete(folderId);
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsPending(true);

    const formData = new FormData(event.currentTarget);
    const result = role ? await updateRole(role.id, formData) : await createRole(orgId, formData);

    if (!result.success) {
      setError(result.error);
      setIsPending(false);
      return;
    }

    router.refresh();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[85vh] w-[28rem] flex-col rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="px-5 pt-5">
          <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {role ? "Edit role" : "New role"}
          </div>

          <label className="mt-4 flex flex-col gap-1 text-sm">
            <span className="text-zinc-600 dark:text-zinc-400">Name</span>
            <input
              name="name"
              type="text"
              required
              autoFocus
              defaultValue={role?.name}
              placeholder="e.g. Finance Manager"
              className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-800"
            />
          </label>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto px-5">
          <div className="text-xs font-medium uppercase text-zinc-400">Folder access</div>
          <p className="mt-1 text-xs text-zinc-500">
            Check a folder to let this role see its files (including anything nested inside). Check
            &quot;Manage&quot; to also let it create sub-roles and members scoped to that folder.
          </p>

          {availableFolders.length === 0 ? (
            <p className="mt-3 text-xs text-zinc-500">No folders available to grant.</p>
          ) : (
            <div className="mt-3 flex flex-col gap-1">
              {availableFolders.map((folder) => (
                <div
                  key={folder.id}
                  style={{ marginLeft: `${folder.depth * 1.25}rem` }}
                  className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800"
                >
                  <label className="flex min-w-0 items-center gap-2 text-sm">
                    <Checkbox
                      name="folderIds"
                      value={folder.id}
                      checked={access.has(folder.id)}
                      onChange={(event) => toggleAccess(folder.id, event.target.checked)}
                    />
                    <span className="truncate">{folder.name}</span>
                  </label>
                  <label className="flex shrink-0 items-center gap-1.5 text-xs text-zinc-500">
                    <Checkbox
                      name="manageFolderIds"
                      value={folder.id}
                      checked={manage.has(folder.id)}
                      disabled={!access.has(folder.id)}
                      onChange={(event) => toggleManage(folder.id, event.target.checked)}
                    />
                    Manage
                  </label>
                </div>
              ))}
            </div>
          )}

          {scope.isCurrentUserOwner && (
            <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
              <div className="text-xs font-medium uppercase text-zinc-400">Organization-wide capabilities</div>
              <div className="mt-3 flex flex-col gap-3">
                <label className="flex items-start gap-2 text-sm">
                  <Checkbox name="canManageMembers" defaultChecked={role?.canManageMembers} className="mt-0.5" />
                  <span>
                    Can manage members organization-wide
                    <span className="block text-xs text-zinc-500">Add, remove, and reassign roles for anyone.</span>
                  </span>
                </label>

                <label className="flex items-start gap-2 text-sm">
                  <Checkbox name="canGrantFileAccess" defaultChecked={role?.canGrantFileAccess} className="mt-0.5" />
                  <span>
                    Can grant individual file access organization-wide
                    <span className="block text-xs text-zinc-500">
                      Grant a specific file to a specific member, outside folder grants.
                    </span>
                  </span>
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 pb-5">
          {error && (
            <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {isPending && <Spinner className="h-3.5 w-3.5" />}
              {isPending ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
