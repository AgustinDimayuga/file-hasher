import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getOrgBrowseView } from "@/lib/data/organizations";
import { TopBar } from "@/components/dashboard/top-bar";
import { OrgBrowseView } from "@/components/organizations/org-browse-view";

export default async function OrganizationBrowseFolderPage({
  params,
}: {
  params: Promise<{ orgId: string; folderId: string }>;
}) {
  const { orgId, folderId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const view = await getOrgBrowseView(orgId, folderId, user.id);
  if (!view) redirect(`/dashboard/organizations/${orgId}`);

  return (
    <>
      <TopBar />
      <main className="flex-1 px-8 py-6">
        <OrgBrowseView view={view} />
      </main>
    </>
  );
}
