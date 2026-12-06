"use client";

import { useLayoutEffect, useRef, useState, useTransition, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { uploadFile } from "@/lib/actions/upload-file";
import { useUploadProgress } from "./upload-progress-context";

type Phase = "idle" | "uploading" | "refreshing";

export function UploadButton() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [isRefreshing, startTransition] = useTransition();
  const { setPendingFileName } = useUploadProgress();

  useLayoutEffect(() => {
    if (phase === "refreshing" && !isRefreshing) {
      setPhase("idle");
      setPendingFileName(null);
    }
  }, [phase, isRefreshing, setPendingFileName]);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setPhase("uploading");
    setPendingFileName(file.name);

    const formData = new FormData();
    formData.set("file", file);

    try {
      await uploadFile(formData);
    } finally {
      event.target.value = "";
    }

    setPhase("refreshing");
    startTransition(() => {
      router.refresh();
    });
  }

  const pending = phase !== "idle";

  return (
    <>
      <input ref={inputRef} type="file" className="hidden" onChange={handleFileChange} />
      <button
        type="button"
        disabled={pending}
        onClick={() => inputRef.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        <Upload className="h-4 w-4" />
        {pending ? "Uploading..." : "Upload files"}
      </button>
    </>
  );
}
