import { DocumentsSection } from "@/components/dashboard/documents-section";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getSharedWithMe } from "@/lib/data/documents";

export default async function SharedWithMePage() {
  const user = await getCurrentUser();
  const documents = await getSharedWithMe(user.id);

  return (
    <DocumentsSection
      pageTitle="Shared with me"
      sectionTitle="Shared with me"
      sectionDescription="Files other users have given you access to."
      documents={documents}
    />
  );
}
