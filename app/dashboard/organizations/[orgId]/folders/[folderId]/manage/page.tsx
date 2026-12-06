import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getFolderManageView } from "@/lib/data/organizations";
import { TopBar } from "@/components/dashboard/top-bar";
import { FolderManageView } from "@/components/organizations/folder-manage-view";

export default async function FolderManagePage({
  params,
}: {
  params: Promise<{ orgId: string; folderId: string }>;
}) {
  const { orgId, folderId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const view = await getFolderManageView(orgId, folderId, user.id);
  if (!view) redirect(`/dashboard/organizations/${orgId}/folders/${folderId}`);

  return (
    <>
      <TopBar />
      <main className="flex-1 px-8 py-6">
        <FolderManageView view={view} />
      </main>
    </>
  );
}
