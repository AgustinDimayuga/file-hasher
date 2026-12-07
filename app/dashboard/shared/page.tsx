import { redirect } from "next/navigation";
import { DocumentsSection } from "@/components/dashboard/documents-section";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getSharedWithMe } from "@/lib/data/documents";

export default async function SharedWithMePage({
  searchParams,
}: {
  searchParams: Promise<{ highlight?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const { highlight } = await searchParams;
  const documents = await getSharedWithMe(user.id);

  return (
    <DocumentsSection
      pageTitle="Shared with me"
      sectionTitle="Shared with me"
      sectionDescription="Files other users have given you access to."
      documents={documents}
      highlightId={highlight}
    />
  );
}
