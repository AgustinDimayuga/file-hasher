"use client";

import { Loader2 } from "lucide-react";
import { useUploadProgress } from "./upload-progress-context";

export function GlobalUploadOverlay() {
  const { pendingUpload } = useUploadProgress();

  if (!pendingUpload) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50">
      <div className="flex w-80 flex-col items-center gap-3 rounded-xl border border-zinc-200 bg-white px-6 py-6 text-center shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
        <div>
          <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Uploading</div>
          <div className="mt-1 max-w-full truncate text-xs text-zinc-500" title={pendingUpload.fileName}>
            {pendingUpload.fileName}
          </div>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div className="upload-bar-indicator h-full w-1/3 rounded-full bg-indigo-500" />
        </div>
      </div>
    </div>
  );
}
