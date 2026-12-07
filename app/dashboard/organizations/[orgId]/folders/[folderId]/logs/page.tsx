import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getOrgAuditLog, rangeToSinceIso } from "@/lib/data/audit-log";
import { TopBar } from "@/components/dashboard/top-bar";
import { AuditLogView } from "@/components/organizations/audit-log-view";

export default async function FolderLogsPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string; folderId: string }>;
  searchParams: Promise<{ range?: string }>;
}) {
  const { orgId, folderId } = await params;
  const { range } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const currentRange = range ?? "7d";
  const result = await getOrgAuditLog(orgId, user.id, { folderId, sinceIso: rangeToSinceIso(currentRange) });
  if (!result) redirect(`/dashboard/organizations/${orgId}/folders/${folderId}/manage`);

  return (
    <>
      <TopBar />
      <main className="flex-1 px-8 py-6">
        <AuditLogView
          title={`${result.scopeFolderName ?? "Folder"} logs`}
          subtitle={`Activity scoped to this folder in ${result.orgName} and anything nested inside it.`}
          backHref={`/dashboard/organizations/${orgId}/folders/${folderId}/manage`}
          entries={result.entries}
          currentRange={currentRange}
        />
      </main>
    </>
  );
}
