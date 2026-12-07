"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChevronDown, ChevronRight, Pencil, Plus, ScrollText, Trash2, X } from "lucide-react";
import type { FolderManageView as FolderManageViewData } from "@/lib/data/organizations";
import {
  changeMemberRole,
  deleteRole,
  removeMember,
  revokeFileException,
} from "@/lib/actions/organizations";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { RoleFormDialog, type RoleFormRole } from "./role-form-dialog";
import { InviteMemberDialog } from "./invite-member-dialog";
import { GrantExceptionDialog } from "./grant-exception-dialog";

export function FolderManageView({ view }: { view: FolderManageViewData }) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [editingRole, setEditingRole] = useState<RoleFormRole | "new" | null>(null);
  const [deletingRoleId, setDeletingRoleId] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const [grantingExceptionFor, setGrantingExceptionFor] = useState<string | null>(null);
  const [expandedFileId, setExpandedFileId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const manageableRoles = view.roles.filter((role) => role.canCurrentUserManage);

  async function handleDeleteRole(roleId: string) {
    setDeletingRoleId(null);
    setPendingId(roleId);
    setError(null);
    const result = await deleteRole(roleId);
    if (!result.success) {
      setPendingId(null);
      setError(result.error);
      return;
    }
    startTransition(() => router.refresh());
  }

  async function handleRemoveMember(memberId: string) {
    setRemovingMemberId(null);
    setPendingId(memberId);
    setError(null);
    const result = await removeMember(view.orgId, memberId);
    if (!result.success) {
      setPendingId(null);
      setError(result.error);
      return;
    }
    startTransition(() => router.refresh());
  }

  async function handleRoleChange(memberId: string, newRoleId: string) {
    setPendingId(memberId);
    setError(null);
    const result = await changeMemberRole(view.orgId, memberId, newRoleId);
    if (!result.success) {
      setPendingId(null);
      setError(result.error);
      return;
    }
    startTransition(() => router.refresh());
  }

  async function handleRevokeException(memberId: string, fileId: string) {
    setError(null);
    const result = await revokeFileException(view.orgId, memberId, fileId);
    if (!result.success) {
      setError(result.error);
      return;
    }
    startTransition(() => router.refresh());
  }

  const roleFormScope = {
    isCurrentUserOwner: view.isCurrentUserOwner,
    canManageAllFolders: view.canManageAllFolders,
    managedFolderIds: view.managedFolderIds,
    folders: view.roleFolders,
  };

  return (
    <div>
      <nav className="flex flex-wrap items-center gap-1 text-sm text-zinc-500">
        <Link
          href={`/dashboard/organizations/${view.orgId}/folders/${view.folderId}`}
          className="flex items-center gap-1 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {view.breadcrumb.map((crumb) => crumb.name).join(" / ") || view.folderName}
        </Link>
      </nav>

      <div className="mt-2 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Manage &quot;{view.folderName}&quot;</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Members, roles, and individual file access scoped to this folder and anything nested inside it.
          </p>
        </div>
        <Link
          href={`/dashboard/organizations/${view.orgId}/folders/${view.folderId}/logs`}
          className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <ScrollText className="h-3.5 w-3.5" />
          Logs
        </Link>
      </div>

      {error && (
        <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Roles</h2>
            <p className="mt-1 text-sm text-zinc-500">Roles that grant access to this folder.</p>
          </div>
          <button
            onClick={() => setEditingRole("new")}
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New role
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          {view.roles.length === 0 && <p className="text-sm text-zinc-500">No roles grant access here yet.</p>}
          {view.roles.map((role) => (
            <div
              key={role.id}
              className={`flex items-center justify-between rounded-lg border border-zinc-200 px-4 py-3 text-sm transition-opacity dark:border-zinc-800 ${
                pendingId === role.id ? "pointer-events-none opacity-40" : ""
              }`}
            >
              <div>
                <div className="font-medium">{role.name}</div>
                <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-zinc-500">
                  {role.folderGrants.map((grant) => (
                    <span
                      key={grant.folderId}
                      className="rounded-full bg-zinc-100 px-2 py-0.5 dark:bg-zinc-800"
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
                    className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setDeletingRoleId(role.id)}
                    className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Members</h2>
            <p className="mt-1 text-sm text-zinc-500">People whose role gives them access to this folder.</p>
          </div>
          {manageableRoles.length > 0 && (
            <button
              onClick={() => setInviting(true)}
              className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Invite member
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2">
          {view.members.length === 0 && <p className="text-sm text-zinc-500">No members have access yet.</p>}
          {view.members.map((member) => (
            <div
              key={member.id}
              className={`flex items-center justify-between rounded-lg border border-zinc-200 px-4 py-3 text-sm transition-opacity dark:border-zinc-800 ${
                pendingId === member.id ? "pointer-events-none opacity-40" : ""
              }`}
            >
              <div>
                <div className="font-medium">{member.fullName}</div>
                <div className="text-xs text-zinc-500">{member.email}</div>
              </div>
              <div className="flex items-center gap-3">
                {member.canCurrentUserManage ? (
                  <select
                    value={member.roleId}
                    onChange={(event) => handleRoleChange(member.id, event.target.value)}
                    className="rounded-lg border border-zinc-200 bg-transparent px-2 py-1 text-sm dark:border-zinc-700"
                  >
                    {manageableRoles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-zinc-500">{member.roleName}</span>
                )}
                {member.canCurrentUserManage && (
                  <button
                    onClick={() => setRemovingMemberId(member.id)}
                    className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Individual file access</h2>
        <p className="mt-1 text-sm text-zinc-500">
          Give a specific person access to a specific file in this folder, beyond what their role already covers.
        </p>

        <div className="mt-4 flex flex-col gap-2">
          {view.files.length === 0 && <p className="text-sm text-zinc-500">No files directly in this folder.</p>}
          {view.files.map((file) => {
            const isExpanded = expandedFileId === file.fileId;
            const alreadyCoveredMemberIds = new Set<string>([
              ...view.members.map((member) => member.id),
              ...file.exceptions.map((exception) => exception.memberId),
            ]);

            return (
              <div key={file.fileId} className="rounded-lg border border-zinc-200 text-sm dark:border-zinc-800">
                <button
                  onClick={() => setExpandedFileId(isExpanded ? null : file.fileId)}
                  className="flex w-full items-center gap-2 px-4 py-3 text-left"
                >
                  {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  <span className="font-medium">{file.originalName}</span>
                </button>

                {isExpanded && (
                  <div className="border-t border-zinc-100 px-4 py-3 dark:border-zinc-900">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-medium uppercase text-zinc-400">Individual exceptions</div>
                      <button
                        onClick={() => setGrantingExceptionFor(file.fileId)}
                        className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                      >
                        <Plus className="h-3 w-3" />
                        Grant to member
                      </button>
                    </div>
                    <div className="mt-2 flex flex-col gap-1">
                      {file.exceptions.length === 0 && (
                        <span className="text-xs text-zinc-500">No individual exceptions.</span>
                      )}
                      {file.exceptions.map((exception) => (
                        <div key={exception.memberId} className="flex items-center justify-between text-sm">
                          <span>{exception.fullName}</span>
                          <button
                            onClick={() => handleRevokeException(exception.memberId, file.fileId)}
                            className="text-zinc-400 hover:text-red-600"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {grantingExceptionFor === file.fileId && (
                      <GrantExceptionDialog
                        orgId={view.orgId}
                        fileId={file.fileId}
                        members={view.allMembers}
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
      </section>

      {editingRole && (
        <RoleFormDialog
          orgId={view.orgId}
          scope={roleFormScope}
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
          onConfirm={() => handleDeleteRole(deletingRoleId)}
          onCancel={() => setDeletingRoleId(null)}
        />
      )}

      {inviting && (
        <InviteMemberDialog orgId={view.orgId} roles={manageableRoles} onClose={() => setInviting(false)} />
      )}

      {removingMemberId && (
        <ConfirmDialog
          title="Remove this member?"
          description="They'll lose access to any files granted through their role in this organization."
          confirmLabel="Remove"
          destructive
          onConfirm={() => handleRemoveMember(removingMemberId)}
          onCancel={() => setRemovingMemberId(null)}
        />
      )}
    </div>
  );
}
