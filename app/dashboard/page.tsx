import { DocumentsSection } from "@/components/dashboard/documents-section";
import { currentUser, getVisibleDocuments } from "@/components/dashboard/mock-data";

export default function DashboardPage() {
  return (
    <DocumentsSection
      pageTitle="Dashboard"
      sectionTitle="All documents"
      sectionDescription="Overview of every file or document that you have stored."
      documents={getVisibleDocuments(currentUser)}
    />
  );
}
