"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Download, Loader2, MoreVertical, RefreshCw, UserPlus, ShieldCheck, Trash2 } from "lucide-react";
import { DownloadProgressModal, type DownloadStage } from "./download-progress-modal";
import { ConfirmDialog } from "./confirm-dialog";
import { ShareFileDialog } from "./share-file-dialog";
import { UpdateFileDialog } from "./update-file-dialog";
import { deleteFile } from "@/lib/actions/delete-file";
import { updateFile } from "@/lib/actions/update-file";

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function RowActions({
  documentId,
  fileName,
  hideShare,
  manageHref,
  hideDelete,
  hideUpdate,
  onDeletingChange,
}: {
  documentId: string;
  fileName: string;
  hideShare?: boolean;
  manageHref?: string;
  hideDelete?: boolean;
  hideUpdate?: boolean;
  onDeletingChange?: (deleting: boolean) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [downloadStage, setDownloadStage] = useState<DownloadStage | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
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

  async function handleUpdateSubmit(file: File) {
    setReplacing(true);
    setUpdateError(null);

    const formData = new FormData();
    formData.set("file", file);

    const result = await updateFile(documentId, formData);

    if (!result.success) {
      setReplacing(false);
      setUpdateError(result.error);
      return;
    }

    setReplacing(false);
    setUpdating(false);
    startTransition(() => {
      router.refresh();
    });
  }

  async function handleConfirmDelete() {
    setConfirmingDelete(false);
    setDeleting(true);
    onDeletingChange?.(true);

    const result = await deleteFile(documentId);

    if (!result.success) {
      setDeleting(false);
      onDeletingChange?.(false);
      window.alert(result.error);
      return;
    }

    startTransition(() => {
      router.refresh();
    });
  }

  const itemClassName =
    "rounded cursor-pointer p-1.5 text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800";
    

  return (
    <div ref={ref} className="relative">
      {/* <button
        onClick={() => setOpen((value) => !value)}
        disabled={deleting}
        className="rounded p-1 text-zinc-400 hover:bg-zinc-100 disabled:opacity-60 dark:hover:bg-zinc-800"
      >
        {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreVertical className="h-4 w-4" />}
      </button> */}

      <div className="flex gap-1.5">
        <button title="Download" onClick={handleDownload} className={itemClassName}>
          <Download className="h-4 w-4" />
        </button>

        {!hideUpdate && (
          <button
            title="Update"
            onClick={() => {
              setOpen(false);
              setUpdateError(null);
              setUpdating(true);
            }}
            className={itemClassName}
            >
            <RefreshCw className="h-4 w-4" />
          </button>
        )}

        {manageHref ? (
          <Link title="Manage access" href={manageHref} onClick={() => setOpen(false)} className={itemClassName}>
            <ShieldCheck className="h-4 w-4" />
          </Link>
            ) : (
              !hideShare && (
                <button
                  title="Share"
                  onClick={() => {
                    setOpen(false);
                    setSharing(true);
                  }}
                  className={itemClassName}
                >
                  <UserPlus className="h-4 w-4" />
                </button>
              )
            )}

        {!hideDelete && (
          <button
            title="Delete"
            onClick={() => {
              setOpen(false);
              setConfirmingDelete(true);
            }}
            className={itemClassName}
            >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute right-0 z-10 mt-1 w-36 rounded-lg border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
          <button onClick={handleDownload} className={itemClassName}>
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
          {!hideUpdate && (
            <button
              onClick={() => {
                setOpen(false);
                setUpdateError(null);
                setUpdating(true);
              }}
              className={itemClassName}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Update
            </button>
          )}
          {manageHref ? (
            <Link href={manageHref} onClick={() => setOpen(false)} className={itemClassName}>
              <ShieldCheck className="h-3.5 w-3.5" />
              Manage access
            </Link>
          ) : (
            !hideShare && (
              <button
                onClick={() => {
                  setOpen(false);
                  setSharing(true);
                }}
                className={itemClassName}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Share
              </button>
            )
          )}
          {!hideDelete && (
            <button
              onClick={() => {
                setOpen(false);
                setConfirmingDelete(true);
              }}
              className={itemClassName}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          )}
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

      {sharing && (
        <ShareFileDialog fileId={documentId} fileName={fileName} onClose={() => setSharing(false)} />
      )}

      {updating && (
        <UpdateFileDialog
          fileName={fileName}
          submitting={replacing}
          error={updateError}
          onSubmit={handleUpdateSubmit}
          onClose={() => setUpdating(false)}
        />
      )}

      {confirmingDelete && (
        <ConfirmDialog
          title={`Delete "${fileName}"?`}
          description="This cannot be undone. The file will be permanently removed."
          confirmLabel="Delete"
          destructive
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </div>
  );
}
