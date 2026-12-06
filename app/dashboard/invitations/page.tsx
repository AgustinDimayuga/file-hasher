import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getPendingInvitesForUser } from "@/lib/data/organizations";
import { TopBar } from "@/components/dashboard/top-bar";
import { InvitationsList } from "@/components/organizations/invitations-list";

export default async function InvitationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const invites = await getPendingInvitesForUser(user.id);

  return (
    <>
      <TopBar />
      <main className="flex-1 px-8 py-6">
        <h1 className="text-2xl font-semibold">Invitations</h1>

        <section className="mt-10">
          <h2 className="text-lg font-semibold">Pending invitations</h2>
          <p className="mt-1 text-sm text-zinc-500">Organizations that have invited you to join.</p>
          <div className="mt-4">
            <InvitationsList invites={invites} />
          </div>
        </section>
      </main>
    </>
  );
}
