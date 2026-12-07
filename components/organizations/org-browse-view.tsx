"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, FileText, Folder, Folders, Plus, Settings, ShieldCheck } from "lucide-react";
import type { OrgBrowseView as OrgBrowseViewData } from "@/lib/data/organizations";
import { DocumentsTable } from "@/components/dashboard/documents-table";
import { uploadDestinationKey, useUploadProgress } from "@/components/dashboard/upload-progress-context";
import { CreateFolderDialog } from "./create-folder-dialog";

export function OrgBrowseView({ view, highlightId }: { view: OrgBrowseViewData; highlightId?: string }) {
  const [creatingFolder, setCreatingFolder] = useState(false);
  const { pendingUpload } = useUploadProgress();
  const thisDestinationKey = uploadDestinationKey(view.orgId, view.currentFolderId);
  const hasPendingUploadHere = pendingUpload?.destinationKey === thisDestinationKey;

  return (
    <div>
      <div className="flex items-center justify-between">
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          <Link
            href="/dashboard/organizations"
            className="text-zinc-500 hover:underline dark:text-zinc-400"
          >
            Organizations
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
          <Link
            href={`/dashboard/organizations/${view.orgId}`}
            className="font-semibold text-zinc-900 hover:underline dark:text-zinc-100"
          >
            {view.orgName}
          </Link>
          {view.breadcrumb.map((crumb) => (
            <span key={crumb.id} className="flex items-center gap-1">
              <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
              <Link
                href={`/dashboard/organizations/${view.orgId}/folders/${crumb.id}`}
                className="text-zinc-600 hover:underline dark:text-zinc-300"
              >
                {crumb.name}
              </Link>
            </span>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {view.canManageCurrentFolder && (
            <button
              onClick={() => setCreatingFolder(true)}
              className="flex items-center gap-2 rounded-lg cursor-pointer bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              New folder
            </button>
          )}
          {view.currentFolderId && view.canManageCurrentFolder && (
            <Link
              href={`/dashboard/organizations/${view.orgId}/folders/${view.currentFolderId}/manage`}
              className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Manage this folder
            </Link>
          )}
          <Link
            href={`/dashboard/organizations/${view.orgId}/manage`}
            className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Settings className="h-3.5 w-3.5" />
            {view.canManageAllFolders ? "Manage" : "Org settings"}
          </Link>
        </div>
      </div>

      {view.folders.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {view.folders.map((folder) => (
            <Link
              key={folder.id}
              href={`/dashboard/organizations/${view.orgId}/folders/${folder.id}`}
              className="flex flex-col gap-2 rounded-lg border border-zinc-200 px-4 py-3 text-sm hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900/50"
            >
              <Folder className="h-6 w-6 text-indigo-500" />
              <span className="truncate font-medium">{folder.name}</span>
              <span className="flex items-center gap-2 text-xs text-zinc-500">
                {folder.subfolderCount > 0 && 
                  <span className="flex items-center gap-1">
                    <Folders className="h-3 w-3" />
                    {folder.subfolderCount}
                  </span>}
                <span className="flex items-center gap-1">
                  <FileText className="h-3 w-3" />
                  {folder.fileCount}
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-8">
        {view.folders.length === 0 && view.files.length === 0 && !hasPendingUploadHere ? (
          <p className="text-sm text-zinc-500">
            {view.currentFolderId
              ? "This folder is empty."
              : "Nothing shared with this organization yet. Share a file from your dashboard's “Share” menu, or upload directly into this organization."}
          </p>
        ) : (
          (view.files.length > 0 || hasPendingUploadHere) && (
            <DocumentsTable
              documents={view.files}
              hideShare={!view.canManageCurrentFolder}
              manageHref={
                view.canManageCurrentFolder
                  ? view.currentFolderId
                    ? `/dashboard/organizations/${view.orgId}/folders/${view.currentFolderId}/manage`
                    : `/dashboard/organizations/${view.orgId}/manage`
                  : undefined
              }
              destinationKey={thisDestinationKey}
              highlightId={highlightId}
            />
          )
        )}
      </div>

      {creatingFolder && (
        <CreateFolderDialog
          orgId={view.orgId}
          parentFolderId={view.currentFolderId}
          onClose={() => setCreatingFolder(false)}
        />
      )}
    </div>
  );
}
