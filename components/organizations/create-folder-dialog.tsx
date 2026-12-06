"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createFolder } from "@/lib/actions/organizations";
import { Spinner } from "@/components/ui/spinner";

export function CreateFolderDialog({
  orgId,
  parentFolderId,
  onClose,
}: {
  orgId: string;
  parentFolderId?: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsPending(true);

    const formData = new FormData(event.currentTarget);
    if (parentFolderId) formData.set("parentFolderId", parentFolderId);

    const result = await createFolder(orgId, formData);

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
        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">New folder</div>

        <label className="mt-4 flex flex-col gap-1 text-sm">
          <span className="text-zinc-600 dark:text-zinc-400">Name</span>
          <input
            name="name"
            type="text"
            required
            autoFocus
            className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-800"
          />
        </label>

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
            disabled={isPending}
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {isPending && <Spinner className="h-3.5 w-3.5" />}
            {isPending ? "Creating..." : "Create"}
          </button>
        </div>
      </form>
    </div>
  );
}
