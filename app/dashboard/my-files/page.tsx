import { redirect } from "next/navigation";
import { DocumentsSection } from "@/components/dashboard/documents-section";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getMyFiles } from "@/lib/data/documents";

export default async function MyFilesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const documents = await getMyFiles(user.id);

  return (
    <DocumentsSection
      pageTitle="My files"
      sectionTitle="My files"
      sectionDescription="Files you own and have uploaded."
      documents={documents}
    />
  );
}
