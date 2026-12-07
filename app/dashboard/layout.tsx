import { redirect } from "next/navigation";
import { Sidebar } from "@/components/dashboard/sidebar";
import { UploadProgressProvider } from "@/components/dashboard/upload-progress-context";
import { GlobalUploadOverlay } from "@/components/dashboard/global-upload-overlay";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getNavCounts } from "@/lib/data/documents";
import { getOrganizationsForUser, getPendingInvitesForUser } from "@/lib/data/organizations";
import { toInitials } from "@/lib/data/format";
import type { NavSection } from "@/components/dashboard/types";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/");
  }

  const [counts, organizations, pendingInvites] = await Promise.all([
    getNavCounts(user.id),
    getOrganizationsForUser(user.id),
    getPendingInvitesForUser(user.id),
  ]);

  const navSections: NavSection[] = [
    {
      title: "Documents",
      items: [
        { label: "My files", href: "/dashboard/my-files", count: counts.myFiles },
        { label: "Shared with me", href: "/dashboard/shared", count: counts.shared },
      ],
    },
    {
      title: "Organizations",
      items: [
        { label: "Organizations", href: "/dashboard/organizations", count: organizations.length },
        { label: "Invitations", href: "/dashboard/invitations", count: pendingInvites.length },
      ],
    },
  ];

  return (
    <UploadProgressProvider>
      <div className="flex h-screen w-full">
        <Sidebar
          user={{ name: user.full_name, initials: toInitials(user.full_name) }}
          navSections={navSections}
        />
        <div className="flex flex-1 flex-col overflow-y-auto">{children}</div>
      </div>
      <GlobalUploadOverlay />
    </UploadProgressProvider>
  );
}
