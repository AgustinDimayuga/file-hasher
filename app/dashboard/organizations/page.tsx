import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getOrganizationsForUser } from "@/lib/data/organizations";
import { TopBar } from "@/components/dashboard/top-bar";
import { OrganizationsList } from "@/components/organizations/organizations-list";

export default async function OrganizationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const organizations = await getOrganizationsForUser(user.id);

  return (
    <>
      <TopBar />
      <main className="flex-1 px-8 py-6">
        <h1 className="text-2xl font-semibold">Organizations</h1>

        <section className="mt-10">
          <h2 className="text-lg font-semibold">Your organizations</h2>
          <p className="mt-1 text-sm text-zinc-500">Groups you own or belong to, for sharing files by role.</p>
          <div className="mt-4">
            <OrganizationsList organizations={organizations} />
          </div>
        </section>
      </main>
    </>
  );
}
