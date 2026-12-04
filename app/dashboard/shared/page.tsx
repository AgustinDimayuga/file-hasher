import { DocumentsSection } from "@/components/dashboard/documents-section";
import { currentUser, getSharedWithMe } from "@/components/dashboard/mock-data";

export default function SharedWithMePage() {
  return (
    <DocumentsSection
      pageTitle="Shared with me"
      sectionTitle="Shared with me"
      sectionDescription="Files other users have given you access to."
      documents={getSharedWithMe(currentUser)}
    />
  );
}
