"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

export function uploadDestinationKey(orgId: string | null, folderId: string | null): string {
  return orgId ? `${orgId}::${folderId ?? "root"}` : "my-files";
}

export type PendingUpload = { fileName: string; destinationKey: string };

type UploadProgressContextValue = {
  pendingUpload: PendingUpload | null;
  setPendingUpload: (pending: PendingUpload | null) => void;
};

const UploadProgressContext = createContext<UploadProgressContextValue | null>(null);

export function UploadProgressProvider({ children }: { children: ReactNode }) {
  const [pendingUpload, setPendingUpload] = useState<PendingUpload | null>(null);

  return (
    <UploadProgressContext.Provider value={{ pendingUpload, setPendingUpload }}>
      {children}
    </UploadProgressContext.Provider>
  );
}

export function useUploadProgress() {
  const context = useContext(UploadProgressContext);
  if (!context) {
    throw new Error("useUploadProgress must be used within UploadProgressProvider");
  }
  return context;
}
