export type FileKind = "pdf" | "spreadsheet" | "archive" | "image" | "doc" | "other";

export type DashboardUser = {
  name: string;
  initials: string;
};

export type DashboardDocument = {
  id: string;
  name: string;
  kind: FileKind;
  sizeLabel: string;
  uploadedAt: string;
  updatedAt: string;
  owner: DashboardUser;
  canDelete: boolean;
  canUpdate: boolean;
  canShare: boolean;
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
