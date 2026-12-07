import { redirect } from "next/navigation";
import { DocumentsSection } from "@/components/dashboard/documents-section";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getVisibleDocuments } from "@/lib/data/documents";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ highlight?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const { highlight } = await searchParams;
  const documents = await getVisibleDocuments(user.id);

  return (
    <DocumentsSection
      pageTitle="Dashboard"
      sectionTitle="All documents"
      sectionDescription="Overview of every file or document that you have stored."
      documents={documents}
      destinationKey="my-files"
      highlightId={highlight}
    />
  );
}
