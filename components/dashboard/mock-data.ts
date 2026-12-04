import type { DashboardDocument, NavSection } from "./types";

export const navSections: NavSection[] = [
  {
    title: "Documents",
    items: [
      { label: "My files", href: "/dashboard", count: 12 },
      { label: "Shared with me", href: "/dashboard/shared", count: 4 },
    ],
  },
];

export const documents: DashboardDocument[] = [
  {
    id: "1",
    name: "Project-proposal.pdf",
    kind: "pdf",
    sizeLabel: "1.3 MB",
    uploadedAt: "Dec 2, 2025",
    updatedAt: "an hour ago",
    owner: { name: "Agustin Dimayuga", initials: "AD" },
  },
  {
    id: "2",
    name: "Threat-model-notes.xlsx",
    kind: "spreadsheet",
    sizeLabel: "2.1 MB",
    uploadedAt: "Dec 2, 2025",
    updatedAt: "an hour ago",
    owner: { name: "Guy Elyashar", initials: "GE" },
  },
  {
    id: "3",
    name: "Architecture-diagram.png",
    kind: "image",
    sizeLabel: "1.2 MB",
    uploadedAt: "Dec 3, 2025",
    updatedAt: "15 minutes ago",
    owner: { name: "Agustin Dimayuga", initials: "AD" },
  },
  {
    id: "4",
    name: "Final-report-draft.pdf",
    kind: "pdf",
    sizeLabel: "1.5 MB",
    uploadedAt: "Dec 3, 2025",
    updatedAt: "15 minutes ago",
    owner: { name: "Guy Elyashar", initials: "GE" },
  },
  {
    id: "5",
    name: "Test-accounts-export.zip",
    kind: "archive",
    sizeLabel: "2.0 MB",
    uploadedAt: "Dec 4, 2025",
    updatedAt: "a moment ago",
    owner: { name: "Agustin Dimayuga", initials: "AD" },
  },
  {
    id: "6",
    name: "Evaluation-notes.docx",
    kind: "doc",
    sizeLabel: "2.3 MB",
    uploadedAt: "Dec 4, 2025",
    updatedAt: "a moment ago",
    owner: { name: "Guy Elyashar", initials: "GE" },
  },
];
