"use client";

import { useState } from "react";
import Link from "next/link";
import { FileText, Plus, Users } from "lucide-react";
import type { OrgSummary } from "@/lib/data/organizations";
import { CreateOrganizationDialog } from "./create-organization-dialog";

export function OrganizationsList({ organizations }: { organizations: OrgSummary[] }) {
  const [creating, setCreating] = useState(false);

  return (
    <div>
      <button
        onClick={() => setCreating(true)}
        className="flex items-center gap-2 rounded-lg cursor-pointer bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
      >
        <Plus className="h-4 w-4" />
        New organization
      </button>

      {organizations.length === 0 ? (
        <p className="mt-6 text-sm text-zinc-500">You don&apos;t belong to any organizations yet.</p>
      ) : (
        <div className="mt-6 flex flex-col gap-2">
          {organizations.map((org) => (
            <Link
              key={org.id}
              href={`/dashboard/organizations/${org.id}`}
              className="flex items-center justify-between rounded-lg border border-zinc-200 px-4 py-3 text-sm hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900/50"
            >
              <div className="flex items-center gap-3">
                <span className="font-medium">{org.name}</span>
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {org.isOwner ? "Owner" : org.roleName}
                </span>
              </div>
              <div className="flex items-center gap-4 text-zinc-500">
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {org.memberCount}
                </span>
                <span className="flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" />
                  {org.fileCount}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {creating && <CreateOrganizationDialog onClose={() => setCreating(false)} />}
    </div>
  );
}
