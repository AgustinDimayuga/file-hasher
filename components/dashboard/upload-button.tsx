"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { uploadFile } from "@/lib/actions/upload-file";

export function UploadButton() {
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      ref={formRef}
      action={async (formData) => {
        setPending(true);
        try {
          await uploadFile(formData);
          formRef.current?.reset();
        } finally {
          setPending(false);
        }
      }}
    >
      <input
        ref={inputRef}
        type="file"
        name="file"
        className="hidden"
        onChange={() => formRef.current?.requestSubmit()}
      />
      <button
        type="button"
        disabled={pending}
        onClick={() => inputRef.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        <Upload className="h-4 w-4" />
        {pending ? "Uploading..." : "Upload files"}
      </button>
    </form>
  );
}
