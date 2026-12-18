"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, X } from "lucide-react";
import type { OrganizationDetail } from "@/lib/data/organizations";
import { cancelInvite, changeMemberRole, removeMember } from "@/lib/actions/organizations";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { InviteMemberDialog } from "./invite-member-dialog";

export function MembersPanel({ organization }: { organization: OrganizationDetail }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [inviting, setInviting] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [pendingInviteId, setPendingInviteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canManageAnyRole = organization.canManageAllFolders || organization.managedFolderIds.length > 0;
  const manageableRoles = organization.roles.filter((role) => role.canCurrentUserManage);
  const roleById = new Map(organization.roles.map((role) => [role.id, role]));

  async function handleCancelInvite(inviteId: string) {
    setPendingInviteId(inviteId);
    setError(null);

    const result = await cancelInvite(organization.id, inviteId);

    if (!result.success) {
      setPendingInviteId(null);
      setError(result.error);
      return;
    }

    startTransition(() => router.refresh());
  }

  async function handleRemove(memberId: string) {
    setRemovingId(null);
    setPendingId(memberId);
    setError(null);

    const result = await removeMember(organization.id, memberId);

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

    const result = await changeMemberRole(organization.id, memberId, newRoleId);

    if (!result.success) {
      setPendingId(null);
      setError(result.error);
      return;
    }

    startTransition(() => router.refresh());
  }

  return (
    <section className="mt-10">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Members</h2>
          <p className="mt-1 text-sm text-zinc-500">Who belongs to this organization and what role they hold.</p>
        </div>
        {canManageAnyRole && (
          <button
            onClick={() => setInviting(true)}
            className="flex items-center gap-2 rounded-lg cursor-pointer bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Invite member
          </button>
        )}
      </div>

      {error && (
        <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2">
        {organization.members.length === 0 && <p className="text-sm text-zinc-500">No members yet.</p>}
        {organization.members.map((member) => (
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
                  onClick={() => setRemovingId(member.id)}
                  className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {organization.pendingInvites.filter((invite) => roleById.get(invite.roleId)?.canCurrentUserManage).length >
        0 && (
        <div className="mt-6">
          <div className="text-xs font-medium uppercase text-zinc-400">Pending invites</div>
          <div className="mt-2 flex flex-col gap-2">
            {organization.pendingInvites
              .filter((invite) => roleById.get(invite.roleId)?.canCurrentUserManage)
              .map((invite) => (
                <div
                  key={invite.id}
                  className={`flex items-center justify-between rounded-lg border border-dashed border-zinc-200 px-4 py-3 text-sm transition-opacity dark:border-zinc-700 ${
                    pendingInviteId === invite.id ? "pointer-events-none opacity-40" : ""
                  }`}
                >
                  <div>
                    <div className="font-medium">{invite.fullName}</div>
                    <div className="text-xs text-zinc-500">
                      {invite.email} &middot; invited as {invite.roleName}
                    </div>
                  </div>
                  <button
                    onClick={() => handleCancelInvite(invite.id)}
                    className="rounded p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {inviting && (
        <InviteMemberDialog orgId={organization.id} roles={manageableRoles} onClose={() => setInviting(false)} />
      )}

      {removingId && (
        <ConfirmDialog
          title="Remove this member?"
          description="They'll lose access to any files granted through their role in this organization."
          confirmLabel="Remove"
          destructive
          onConfirm={() => handleRemove(removingId)}
          onCancel={() => setRemovingId(null)}
        />
      )}
    </section>
  );
}
