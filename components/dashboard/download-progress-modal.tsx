"use client";

import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

export type DownloadStage = "fetching" | "verifying" | "verified" | "complete";

const STEPS: { stage: DownloadStage; label: string }[] = [
  { stage: "fetching", label: "Grabbing file from storage" },
  { stage: "verifying", label: "Checking file authenticity (SHA-256)" },
  { stage: "verified", label: "Hash matched — file is untampered" },
  { stage: "complete", label: "Download complete" },
];

const ORDER: DownloadStage[] = ["fetching", "verifying", "verified", "complete"];

export function DownloadProgressModal({
  fileName,
  stage,
  errorMessage,
  onClose,
}: {
  fileName: string;
  stage: DownloadStage;
  errorMessage: string | null;
  onClose: () => void;
}) {
  const currentIndex = ORDER.indexOf(stage);
  const hasError = errorMessage !== null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-80 rounded-xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{fileName}</div>

        <div className="mt-4 flex flex-col gap-3">
          {STEPS.map((step, index) => {
            const isFailed = hasError && index === currentIndex;
            const isDone = index < currentIndex || (!hasError && stage === "complete");
            const isActive = !hasError && stage !== "complete" && index === currentIndex;

            return (
              <div key={step.stage} className="flex items-center gap-2 text-sm">
                {isFailed ? (
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
                ) : isDone ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                ) : isActive ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-500" />
                ) : (
                  <span className="h-4 w-4 shrink-0 rounded-full border border-zinc-300 dark:border-zinc-700" />
                )}
                <span className={isDone || isActive ? "text-zinc-700 dark:text-zinc-200" : "text-zinc-400 dark:text-zinc-600"}>
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>

        {hasError && (
          <>
            <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
              {errorMessage}
            </div>
            <button
              onClick={onClose}
              className="mt-3 w-full rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Close
            </button>
          </>
        )}
      </div>
    </div>
  );
}
