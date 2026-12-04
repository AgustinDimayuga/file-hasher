import { TopBar } from "@/components/dashboard/top-bar";
import { DocumentsTable } from "@/components/dashboard/documents-table";
import { documents } from "@/components/dashboard/mock-data";

export default function DashboardPage() {
  return (
    <>
      <TopBar />
      <main className="flex-1 px-8 py-6">
        <h1 className="text-2xl font-semibold">Dashboard</h1>

        <section className="mt-10">
          <h2 className="text-lg font-semibold">All documents</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Overview of every file or document that you have stored.
          </p>
          <div className="mt-4">
            <DocumentsTable documents={documents} />
          </div>
        </section>
      </main>
    </>
  );
}
