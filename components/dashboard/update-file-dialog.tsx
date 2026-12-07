"use client";

import { useRef, useState, type FormEvent } from "react";
import { Spinner } from "@/components/ui/spinner";

export function UpdateFileDialog({
  fileName,
  submitting,
  error,
  onSubmit,
  onClose,
}: {
  fileName: string;
  submitting: boolean;
  error: string | null;
  onSubmit: (file: File) => void;
  onClose: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);

    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setLocalError("Choose a file first.");
      return;
    }

    onSubmit(file);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <form
        onSubmit={handleSubmit}
        className="w-96 rounded-xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Update &quot;{fileName}&quot;</div>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          Choose the new version of this file. It will replace the current contents, but the file will keep its
          name: <span className="font-medium">{fileName}</span>.
        </p>

        <label className="mt-4 flex flex-col gap-1 text-sm">
          <span className="text-zinc-600 dark:text-zinc-400">New file</span>
          <input
            ref={fileInputRef}
            type="file"
            required
            disabled={submitting}
            className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800"
          />
        </label>

        {(localError || error) && (
          <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
            {localError ?? error}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting && <Spinner className="h-4 w-4" />}
            {submitting ? "Updating..." : "Update"}
          </button>
        </div>
      </form>
    </div>
  );
}
