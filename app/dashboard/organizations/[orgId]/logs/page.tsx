import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getOrgAuditLog, rangeToSinceIso } from "@/lib/data/audit-log";
import { TopBar } from "@/components/dashboard/top-bar";
import { AuditLogView } from "@/components/organizations/audit-log-view";

export default async function OrganizationLogsPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<{ range?: string }>;
}) {
  const { orgId } = await params;
  const { range } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const currentRange = range ?? "7d";
  const result = await getOrgAuditLog(orgId, user.id, { sinceIso: rangeToSinceIso(currentRange) });
  if (!result) redirect(`/dashboard/organizations/${orgId}/manage`);

  return (
    <>
      <TopBar />
      <main className="flex-1 px-8 py-6">
        <AuditLogView
          title={`${result.orgName} logs`}
          subtitle="Activity across the whole organization: files, roles, members, and folders."
          backHref={`/dashboard/organizations/${orgId}/manage`}
          entries={result.entries}
          currentRange={currentRange}
        />
      </main>
    </>
  );
}
