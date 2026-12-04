export type FileKind = "pdf" | "spreadsheet" | "archive" | "image" | "doc" | "other";

export type DashboardDocument = {
  id: string;
  name: string;
  kind: FileKind;
  sizeLabel: string;
  uploadedAt: string;
  updatedAt: string;
  owner: {
    name: string;
    initials: string;
  };
};

export type NavItem = {
  label: string;
  href: string;
  count?: number;
};

export type NavSection = {
  title: string;
  items: NavItem[];
};
