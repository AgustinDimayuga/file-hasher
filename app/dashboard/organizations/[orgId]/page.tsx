import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getOrganizationDetail } from "@/lib/data/organizations";
import { TopBar } from "@/components/dashboard/top-bar";
import { OrganizationDetailView } from "@/components/organizations/organization-detail-view";

export default async function OrganizationDetailPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const organization = await getOrganizationDetail(orgId, user.id);
  if (!organization) redirect("/dashboard/organizations");

  return (
    <>
      <TopBar />
      <main className="flex-1 px-8 py-6">
        <OrganizationDetailView organization={organization} />
      </main>
    </>
  );
}
