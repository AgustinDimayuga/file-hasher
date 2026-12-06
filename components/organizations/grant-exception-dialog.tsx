"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { grantFileException } from "@/lib/actions/organizations";
import { Spinner } from "@/components/ui/spinner";
import type { OrganizationDetail } from "@/lib/data/organizations";

export function GrantExceptionDialog({
  orgId,
  fileId,
  members,
  alreadyCoveredMemberIds,
  onClose,
}: {
  orgId: string;
  fileId: string;
  members: OrganizationDetail["members"];
  alreadyCoveredMemberIds: Set<string>;
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eligibleMembers = members.filter((member) => !alreadyCoveredMemberIds.has(member.id));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsPending(true);

    const memberId = String(new FormData(event.currentTarget).get("memberId"));
    const result = await grantFileException(orgId, memberId, fileId);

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
        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Grant file access</div>

        <label className="mt-4 flex flex-col gap-1 text-sm">
          <span className="text-zinc-600 dark:text-zinc-400">Member</span>
          <select
            name="memberId"
            required
            disabled={eligibleMembers.length === 0}
            className="rounded-lg border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
          >
            {eligibleMembers.map((member) => (
              <option key={member.id} value={member.id}>
                {member.fullName}
              </option>
            ))}
          </select>
        </label>

        {eligibleMembers.length === 0 && (
          <p className="mt-2 text-xs text-zinc-500">Everyone already has access to this file.</p>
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
            disabled={isPending || eligibleMembers.length === 0}
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {isPending && <Spinner className="h-3.5 w-3.5" />}
            {isPending ? "Granting..." : "Grant"}
          </button>
        </div>
      </form>
    </div>
  );
}
