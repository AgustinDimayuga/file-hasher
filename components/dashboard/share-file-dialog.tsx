"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Building2, Loader2, Lock, Plus, X } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { Checkbox } from "@/components/ui/checkbox";
import {
  getFileShareState,
  revokeDirectShare,
  shareFileDirectly,
  type FileShareState,
} from "@/lib/actions/file-sharing";
import { shareFileToOrg, unshareFileFromOrg } from "@/lib/actions/organizations";
import { ConfirmDialog } from "./confirm-dialog";

export function ShareFileDialog({
  fileId,
  fileName,
  onClose,
}: {
  fileId: string;
  fileName: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<FileShareState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [sharing, setSharing] = useState(false);
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [pendingOrgId, setPendingOrgId] = useState<string | null>(null);
  const [confirmingOrg, setConfirmingOrg] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    let active = true;
    getFileShareState(fileId).then((result) => {
      if (!active) return;
      setState(result);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fileId]);

  async function refresh() {
    const result = await getFileShareState(fileId);
    setState(result);
    router.refresh();
  }

  async function handleShareByEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSharing(true);

    const result = await shareFileDirectly(fileId, email);

    if (!result.success) {
      setError(result.error);
      setSharing(false);
      return;
    }

    setEmail("");
    setSharing(false);
    await refresh();
  }

  async function handleRevokeDirect(userId: string) {
    setError(null);
    setPendingUserId(userId);

    const result = await revokeDirectShare(fileId, userId);

    if (!result.success) {
      setError(result.error);
      setPendingUserId(null);
      return;
    }

    await refresh();
    setPendingUserId(null);
  }

  async function handleShareToOrg(orgId: string) {
    setConfirmingOrg(null);
    setError(null);
    setPendingOrgId(orgId);

    const result = await shareFileToOrg(orgId, fileId);

    if (!result.success) {
      setError(result.error);
      setPendingOrgId(null);
      return;
    }

    await refresh();
    setPendingOrgId(null);
  }

  async function handleUnshareFromOrg(orgId: string) {
    setError(null);
    setPendingOrgId(orgId);

    const result = await unshareFileFromOrg(orgId, fileId);

    if (!result.success) {
      setError(result.error);
      setPendingOrgId(null);
      return;
    }

    await refresh();
    setPendingOrgId(null);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-96 rounded-xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Share &quot;{fileName}&quot;</div>

        {loading ? (
          <div className="mt-6 flex items-center justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
          </div>
        ) : !state ? (
          <p className="mt-4 text-sm text-zinc-500">Only the file owner can manage sharing.</p>
        ) : (
          <>
            {state.directSharingLocked ? (
              <div className="mt-4 rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-500 dark:bg-zinc-800/60">
                This file is shared with an organization, so it can no longer be shared directly with individuals.
                Ask someone who manages the folder it&apos;s in to grant individual access instead.
              </div>
            ) : (
              <form onSubmit={handleShareByEmail} className="mt-4 flex gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Person's email"
                  className="flex-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-800"
                />
                <button
                  type="submit"
                  disabled={sharing}
                  className="flex items-center gap-1.5 rounded-lg cursor-pointer bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {sharing ? <Spinner className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  Share
                </button>
              </form>
            )}

            {error && (
              <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
                {error}
              </div>
            )}

            {state.directShares.length > 0 && (
              <div className="mt-4">
                <div className="text-xs font-medium uppercase text-zinc-400">People</div>
                <div className="mt-2 flex flex-col gap-1">
                  {state.directShares.map((share) => (
                    <div
                      key={share.userId}
                      className={`flex items-center justify-between text-sm transition-opacity ${
                        pendingUserId === share.userId ? "pointer-events-none opacity-40" : ""
                      }`}
                    >
                      <div>
                        <div>{share.fullName}</div>
                        <div className="text-xs text-zinc-500">{share.email}</div>
                      </div>
                      <button
                        onClick={() => handleRevokeDirect(share.userId)}
                        className="text-zinc-400 hover:text-red-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4">
              <div className="text-xs font-medium uppercase text-zinc-400">Organizations</div>
              <div className="mt-2 flex flex-col gap-1">
                {state.orgs.length === 0 && (
                  <span className="text-xs text-zinc-500">You don&apos;t belong to any organizations yet.</span>
                )}
                {state.orgs.map((org) => {
                  const isLocked = org.alreadyShared && !org.canManage;
                  const isPending = pendingOrgId === org.id;
                  return (
                    <div
                      key={org.id}
                      className={`flex items-center justify-between text-sm transition-opacity ${
                        isPending ? "opacity-60" : ""
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5 text-zinc-400" />
                        {org.name}
                      </span>
                      {isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                      ) : isLocked ? (
                        <span
                          title="Only someone who manages this folder can unshare it"
                          className="flex items-center gap-1 text-xs text-zinc-400"
                        >
                          <Lock className="h-3 w-3" />
                          Shared
                        </span>
                      ) : (
                        <Checkbox
                          checked={org.alreadyShared}
                          onChange={() =>
                            org.alreadyShared
                              ? handleUnshareFromOrg(org.id)
                              : setConfirmingOrg({ id: org.id, name: org.name })
                          }
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        <div className="mt-5 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-lg border cursor-pointer border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Done
          </button>
        </div>
      </div>

      {confirmingOrg && (
        <ConfirmDialog
          title={`Share with "${confirmingOrg.name}"?`}
          description="Once shared, this file can only be removed from the organization by someone who manages that folder — you won't be able to unshare it yourself unless you do, and it can no longer be shared directly with individuals."
          confirmLabel="Share"
          onConfirm={() => handleShareToOrg(confirmingOrg.id)}
          onCancel={() => setConfirmingOrg(null)}
        />
      )}
    </div>
  );
}
