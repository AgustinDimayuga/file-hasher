import { DocumentsSection } from "@/components/dashboard/documents-section";
import { currentUser, getMyFiles } from "@/components/dashboard/mock-data";

export default function MyFilesPage() {
  return (
    <DocumentsSection
      pageTitle="My files"
      sectionTitle="My files"
      sectionDescription="Files you own and have uploaded."
      documents={getMyFiles(currentUser)}
    />
  );
}
