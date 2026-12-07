"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { OrganizationDetail } from "@/lib/data/organizations";
import { deleteRole } from "@/lib/actions/organizations";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { RoleFormDialog } from "./role-form-dialog";

type Role = OrganizationDetail["roles"][number];

export function RolesPanel({ organization }: { organization: OrganizationDetail }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [editingRole, setEditingRole] = useState<Role | "new" | null>(null);
  const [deletingRoleId, setDeletingRoleId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete(roleId: string) {
    setDeletingRoleId(null);
    setPendingDeleteId(roleId);
    setError(null);

    const result = await deleteRole(roleId);

    if (!result.success) {
      setPendingDeleteId(null);
      setError(result.error);
      return;
    }

    startTransition(() => router.refresh());
  }

  return (
    <section className="mt-10">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Roles</h2>
          <p className="mt-1 text-sm text-zinc-500">What each role can do and which files it can access.</p>
        </div>
        {(organization.canManageAllFolders || organization.managedFolderIds.length > 0) && (
          <button
            onClick={() => setEditingRole("new")}
            className="flex items-center gap-2 rounded-lg cursor-pointer bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New role
          </button>
        )}
      </div>

      {error && (
        <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2">
        {organization.roles.length === 0 && <p className="text-sm text-zinc-500">No roles yet.</p>}
        {organization.roles.map((role) => (
          <div
            key={role.id}
            className={`flex items-center justify-between rounded-lg border border-zinc-200 px-4 py-3 text-sm transition-opacity dark:border-zinc-800 ${
              pendingDeleteId === role.id ? "pointer-events-none opacity-40" : ""
            }`}
          >
            <div>
              <div className="font-medium">{role.name}</div>
              <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-zinc-500">
                <span>
                  {role.memberCount} member{role.memberCount === 1 ? "" : "s"}
                </span>
                <span>&middot;</span>
                <span>
                  {role.fileCount} file{role.fileCount === 1 ? "" : "s"}
                </span>
                {role.canManageMembers && (
                  <>
                    <span>&middot;</span>
                    <span>Manages members</span>
                  </>
                )}
                {role.canGrantFileAccess && (
                  <>
                    <span>&middot;</span>
                    <span>Grants file access</span>
                  </>
                )}
                {role.folderGrants.map((grant) => (
                  <span
                    key={grant.folderId}
                    className="rounded-full bg-zinc-100 px-2 py-0.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                  >
                    {grant.folderName}
                    {grant.canManage ? " (manages)" : ""}
                  </span>
                ))}
              </div>
            </div>
            {role.canCurrentUserManage && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setEditingRole(role)}
                  className="rounded cursor-pointer p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setDeletingRoleId(role.id)}
                  className="rounded cursor-pointer p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {editingRole && (
        <RoleFormDialog
          orgId={organization.id}
          scope={organization}
          role={editingRole === "new" ? undefined : editingRole}
          onClose={() => setEditingRole(null)}
        />
      )}

      {deletingRoleId && (
        <ConfirmDialog
          title="Delete this role?"
          description="Members holding this role must be reassigned first."
          confirmLabel="Delete"
          destructive
          onConfirm={() => handleDelete(deletingRoleId)}
          onCancel={() => setDeletingRoleId(null)}
        />
      )}
    </section>
  );
}
