"use client";

import { useEffect, useRef, useState } from "react";
import { Download, MoreVertical, Pencil, RefreshCw, Share2, Trash2 } from "lucide-react";
import { DownloadProgressModal, type DownloadStage } from "./download-progress-modal";

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function RowActions({ documentId, fileName }: { documentId: string; fileName: string }) {
  const [open, setOpen] = useState(false);
  const [downloadStage, setDownloadStage] = useState<DownloadStage | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleDownload() {
    setOpen(false);
    setDownloadError(null);
    setDownloadStage("fetching");

    try {
      const response = await fetch(`/files/${documentId}/download`);

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        if (response.status === 409) {
          setDownloadStage("verified");
        }
        setDownloadError(body?.error ?? "Download failed");
        return;
      }

      setDownloadStage("verifying");
      await delay(500);

      const blob = await response.blob();
      setDownloadStage("verified");
      await delay(400);

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      URL.revokeObjectURL(url);

      setDownloadStage("complete");
      await delay(1200);
      setDownloadStage(null);
    } catch {
      setDownloadError("Could not reach the server. Check your connection and try again.");
    }
  }

  const itemClassName =
    "flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800";

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((value) => !value)}
        className="rounded p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open && (
        <div className="absolute right-0 z-10 mt-1 w-36 rounded-lg border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
          <button onClick={handleDownload} className={itemClassName}>
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
          <button onClick={() => setOpen(false)} className={itemClassName}>
            <RefreshCw className="h-3.5 w-3.5" />
            Update
          </button>
          <button onClick={() => setOpen(false)} className={itemClassName}>
            <Share2 className="h-3.5 w-3.5" />
            Share
          </button>
          <button onClick={() => setOpen(false)} className={itemClassName}>
            <Pencil className="h-3.5 w-3.5" />
            Rename
          </button>
          <button onClick={() => setOpen(false)} className={itemClassName}>
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      )}

      {downloadStage && (
        <DownloadProgressModal
          fileName={fileName}
          stage={downloadStage}
          errorMessage={downloadError}
          onClose={() => setDownloadStage(null)}
        />
      )}
    </div>
  );
}
