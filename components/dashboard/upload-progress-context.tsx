"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type UploadProgressContextValue = {
  pendingFileName: string | null;
  setPendingFileName: (name: string | null) => void;
};

const UploadProgressContext = createContext<UploadProgressContextValue | null>(null);

export function UploadProgressProvider({ children }: { children: ReactNode }) {
  const [pendingFileName, setPendingFileName] = useState<string | null>(null);

  return (
    <UploadProgressContext.Provider value={{ pendingFileName, setPendingFileName }}>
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
