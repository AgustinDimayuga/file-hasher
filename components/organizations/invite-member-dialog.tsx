"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { inviteMember } from "@/lib/actions/organizations";
import { Spinner } from "@/components/ui/spinner";
import type { OrganizationRole } from "@/lib/data/organizations";

export function InviteMemberDialog({
  orgId,
  roles,
  onClose,
}: {
  orgId: string;
  roles: OrganizationRole[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsPending(true);

    const result = await inviteMember(orgId, new FormData(event.currentTarget));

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
        className="w-80 rounded-xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Invite member</div>
        <p className="mt-1 text-xs text-zinc-500">
          They&apos;ll see this invite on their dashboard and must accept it before joining.
        </p>

        <label className="mt-4 flex flex-col gap-1 text-sm">
          <span className="text-zinc-600 dark:text-zinc-400">Email</span>
          <input
            name="email"
            type="email"
            required
            autoFocus
            className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-800"
          />
        </label>

        <label className="mt-3 flex flex-col gap-1 text-sm">
          <span className="text-zinc-600 dark:text-zinc-400">Role</span>
          <select
            name="roleId"
            required
            disabled={roles.length === 0}
            className="rounded-lg border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
          >
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </select>
        </label>

        {roles.length === 0 && (
          <p className="mt-2 text-xs text-zinc-500">Create a role first before adding members.</p>
        )}

        {error && (
          <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
            {error}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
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
            disabled={isPending || roles.length === 0}
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {isPending && <Spinner className="h-3.5 w-3.5" />}
            {isPending ? "Sending..." : "Send invite"}
          </button>
        </div>
      </form>
    </div>
  );
}
