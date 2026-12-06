"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { getUploadDestinations, type UploadDestinationOrg } from "@/lib/actions/upload-destinations";

export function UploadDestinationDialog({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (file: File, orgId: string | null, folderId: string | null) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [destinations, setDestinations] = useState<UploadDestinationOrg[]>([]);
  const [destinationValue, setDestinationValue] = useState("my-files");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getUploadDestinations().then((result) => {
      if (!active) return;
      setDestinations(result);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setError("Choose a file first.");
      return;
    }

    if (destinationValue === "my-files") {
      onSubmit(file, null, null);
      return;
    }

    const [orgId, folderId] = destinationValue.split("::");
    onSubmit(file, orgId, folderId === "root" ? null : folderId);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <form
        onSubmit={handleSubmit}
        className="w-96 rounded-xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Upload file</div>

        <label className="mt-4 flex flex-col gap-1 text-sm">
          <span className="text-zinc-600 dark:text-zinc-400">File</span>
          <input
            ref={fileInputRef}
            type="file"
            required
            className="rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-800"
          />
        </label>

        <label className="mt-3 flex flex-col gap-1 text-sm">
          <span className="text-zinc-600 dark:text-zinc-400">Save to</span>
          {loading ? (
            <div className="flex items-center gap-2 py-2 text-sm text-zinc-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading your organizations...
            </div>
          ) : (
            <select
              value={destinationValue}
              onChange={(event) => setDestinationValue(event.target.value)}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-800"
            >
              <option value="my-files">My files (private)</option>
              {destinations.map((org) => (
                <optgroup key={org.id} label={org.name}>
                  <option value={`${org.id}::root`}>{org.name} (no folder)</option>
                  {org.folders.map((folder) => (
                    <option key={folder.id} value={`${org.id}::${folder.id}`}>
                      {"— ".repeat(folder.depth + 1)}
                      {folder.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          )}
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
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Upload
          </button>
        </div>
      </form>
    </div>
  );
}
