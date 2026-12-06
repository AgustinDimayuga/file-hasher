"use client";

import { useLayoutEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { uploadFile } from "@/lib/actions/upload-file";
import { useUploadProgress } from "./upload-progress-context";
import { UploadDestinationDialog } from "./upload-destination-dialog";

type Phase = "idle" | "picking" | "uploading" | "refreshing";

export function UploadButton() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [isRefreshing, startTransition] = useTransition();
  const { setPendingFileName } = useUploadProgress();

  useLayoutEffect(() => {
    if (phase === "refreshing" && !isRefreshing) {
      setPhase("idle");
      setPendingFileName(null);
    }
  }, [phase, isRefreshing, setPendingFileName]);

  async function handleUpload(file: File, orgId: string | null, folderId: string | null) {
    setPhase("uploading");
    setPendingFileName(file.name);

    const formData = new FormData();
    formData.set("file", file);
    if (orgId) formData.set("orgId", orgId);
    if (folderId) formData.set("folderId", folderId);

    await uploadFile(formData);

    setPhase("refreshing");
    startTransition(() => {
      router.refresh();
    });
  }

  const pending = phase === "uploading" || phase === "refreshing";

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => setPhase("picking")}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        <Upload className="h-4 w-4" />
        {pending ? "Uploading..." : "Upload files"}
      </button>

      {phase === "picking" && (
        <UploadDestinationDialog onClose={() => setPhase("idle")} onSubmit={handleUpload} />
      )}
    </>
  );
}
