import { TopBar } from "./top-bar";
import { DocumentsTable } from "./documents-table";
import type { DashboardDocument } from "./types";

export function DocumentsSection({
  pageTitle,
  sectionTitle,
  sectionDescription,
  documents,
  destinationKey,
  highlightId,
}: {
  pageTitle: string;
  sectionTitle: string;
  sectionDescription: string;
  documents: DashboardDocument[];
  destinationKey?: string;
  highlightId?: string;
}) {
  return (
    <>
      <TopBar />
      <main className="flex-1 px-8 py-6">
        <h1 className="text-2xl font-semibold">{pageTitle}</h1>

        <section className="mt-10">
          <h2 className="text-lg font-semibold">{sectionTitle}</h2>
          <p className="mt-1 text-sm text-zinc-500">{sectionDescription}</p>
          <div className="mt-4">
            <DocumentsTable documents={documents} destinationKey={destinationKey} highlightId={highlightId} />
          </div>
        </section>
      </main>
    </>
  );
}
