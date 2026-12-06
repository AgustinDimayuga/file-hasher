"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import type { PendingInvite } from "@/lib/data/organizations";
import { acceptInvite, declineInvite } from "@/lib/actions/organizations";

export function InvitationsList({ invites }: { invites: PendingInvite[] }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleAccept(inviteId: string) {
    setPendingId(inviteId);
    setError(null);

    const result = await acceptInvite(inviteId);

    if (!result.success) {
      setPendingId(null);
      setError(result.error);
      return;
    }

    startTransition(() => router.refresh());
  }

  async function handleDecline(inviteId: string) {
    setPendingId(inviteId);
    setError(null);

    const result = await declineInvite(inviteId);

    if (!result.success) {
      setPendingId(null);
      setError(result.error);
      return;
    }

    startTransition(() => router.refresh());
  }

  if (invites.length === 0) {
    return <p className="text-sm text-zinc-500">You have no pending invitations.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {error && (
        <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}
      {invites.map((invite) => (
        <div
          key={invite.id}
          className={`flex items-center justify-between rounded-lg border border-zinc-200 px-4 py-3 text-sm transition-opacity dark:border-zinc-800 ${
            pendingId === invite.id ? "pointer-events-none opacity-40" : ""
          }`}
        >
          <div>
            <div className="font-medium">{invite.orgName}</div>
            <div className="text-xs text-zinc-500">
              Invited by {invite.invitedBy} as {invite.roleName}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleDecline(invite.id)}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <X className="h-3.5 w-3.5" />
              Decline
            </button>
            <button
              onClick={() => handleAccept(invite.id)}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Check className="h-3.5 w-3.5" />
              Accept
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
