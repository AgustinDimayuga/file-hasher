"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FolderOpen, LogOut, ScrollText, Trash2 } from "lucide-react";
import type { OrganizationDetail } from "@/lib/data/organizations";
import { deleteOrganization, leaveOrganization } from "@/lib/actions/organizations";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { FoldersPanel } from "./folders-panel";
import { RolesPanel } from "./roles-panel";
import { MembersPanel } from "./members-panel";
import { SharedFilesPanel } from "./shared-files-panel";

export function OrganizationDetailView({ organization }: { organization: OrganizationDetail }) {
  const router = useRouter();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setConfirmingDelete(false);
    setBusy(true);

    const result = await deleteOrganization(organization.id);

    if (!result.success) {
      setBusy(false);
      window.alert(result.error);
      return;
    }

    router.push("/dashboard/organizations");
    router.refresh();
  }

  async function handleLeave() {
    setConfirmingLeave(false);
    setBusy(true);
    setError(null);

    const result = await leaveOrganization(organization.id);

    if (!result.success) {
      setBusy(false);
      setError(result.error);
      return;
    }

    router.push("/dashboard/organizations");
    router.refresh();
  }

  return (
    <div className={busy ? "pointer-events-none opacity-40 transition-opacity" : ""}>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{organization.name}</h1>
        <div className="flex items-center gap-2">
          <Link
            href={`/dashboard/organizations/${organization.id}`}
            className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Browse
          </Link>
          {organization.canManageAllFolders && (
            <Link
              href={`/dashboard/organizations/${organization.id}/logs`}
              className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <ScrollText className="h-3.5 w-3.5" />
              Logs
            </Link>
          )}
          {organization.isCurrentUserOwner ? (
            <button
              onClick={() => setConfirmingDelete(true)}
              className="flex items-center gap-2 rounded-lg cursor-pointer border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete organization
            </button>
          ) : (
            <button
              onClick={() => setConfirmingLeave(true)}
              className="flex items-center gap-2 rounded-lg cursor-pointer border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave organization
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      {organization.canManageAllFolders ? (
        <>
          <FoldersPanel organization={organization} />
          <RolesPanel organization={organization} />
          <MembersPanel organization={organization} />
          <SharedFilesPanel organization={organization} />
        </>
      ) : (
        <div className="mt-10 rounded-lg border border-dashed border-zinc-200 px-4 py-6 text-sm text-zinc-500 dark:border-zinc-800">
          {organization.managedFolderIds.length > 0 ? (
            <>
              You manage one or more folders in this organization. Open a folder you manage from{" "}
              <Link href={`/dashboard/organizations/${organization.id}`} className="font-medium text-indigo-600 hover:underline">
                Browse
              </Link>{" "}
              and use its &quot;Manage this folder&quot; button to handle roles, members, and file access there.
            </>
          ) : (
            "Only the organization's owner and designated admins can see roles, members, and folder settings here."
          )}
        </div>
      )}

      {confirmingDelete && (
        <ConfirmDialog
          title={`Delete "${organization.name}"?`}
          description="This removes the organization, its roles, members, and file-sharing grants. Files themselves are not deleted."
          confirmLabel="Delete"
          destructive
          onConfirm={handleDelete}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}

      {confirmingLeave && (
        <ConfirmDialog
          title={`Leave "${organization.name}"?`}
          description="You'll lose access to any files shared with you through this organization, including individual exceptions."
          confirmLabel="Leave"
          destructive
          onConfirm={handleLeave}
          onCancel={() => setConfirmingLeave(false)}
        />
      )}
    </div>
  );
}
