"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getAccessibleFolderIds, getOrgFolderTree, getOrganizationsForUser } from "@/lib/data/organizations";
import { inferFileKind } from "@/lib/data/file-kind";
import type { FileKind } from "@/components/dashboard/types";

export type SearchResult = {
  id: string;
  type: "file" | "folder";
  name: string;
  kind: FileKind | null;
  location: string;
  href: string;
};

function matches(name: string, needle: string): boolean {
  return name.toLowerCase().includes(needle);
}

function rank(name: string, needle: string): number {
  return name.toLowerCase().startsWith(needle) ? 0 : 1;
}

export async function searchWorkspace(query: string): Promise<SearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length === 0) return [];

  const user = await getCurrentUser();
  if (!user) return [];

  const supabase = createSupabaseServerClient();
  const needle = trimmed.toLowerCase();

  const [{ data: ownedFiles }, { data: directPermissions }, orgs] = await Promise.all([
    supabase.from("files").select("id").eq("owner_id", user.id),
    supabase.from("file_permissions").select("file_id").eq("user_id", user.id),
    getOrganizationsForUser(user.id),
  ]);

  const ownedFileIds = new Set((ownedFiles ?? []).map((f) => f.id));

  type OrgFileContext = { orgId: string; orgName: string; folderId: string | null; folderName: string | null };
  const orgFileContext = new Map<string, OrgFileContext>();
  const folderResults: SearchResult[] = [];

  await Promise.all(
    orgs.map(async (org) => {
      const [accessibleFolders, sharedFilesResult, folderTree] = await Promise.all([
        getAccessibleFolderIds(org.id, user.id),
        supabase.from("organization_shared_files").select("file_id, folder_id").eq("org_id", org.id),
        getOrgFolderTree(org.id),
      ]);

      const folderNameById = new Map(folderTree.map((f) => [f.id, f.name]));
      const accessibleSet = accessibleFolders === "all" ? null : new Set(accessibleFolders);

      for (const shared of sharedFilesResult.data ?? []) {
        const canSeeFolder =
          accessibleSet === null || shared.folder_id === null || accessibleSet.has(shared.folder_id);
        if (!canSeeFolder) continue;
        if (!orgFileContext.has(shared.file_id)) {
          orgFileContext.set(shared.file_id, {
            orgId: org.id,
            orgName: org.name,
            folderId: shared.folder_id,
            folderName: shared.folder_id ? folderNameById.get(shared.folder_id) ?? null : null,
          });
        }
      }

      for (const folder of folderTree) {
        if (accessibleSet && !accessibleSet.has(folder.id)) continue;
        if (!matches(folder.name, needle)) continue;
        folderResults.push({
          id: folder.id,
          type: "folder",
          name: folder.name,
          kind: null,
          location: org.name,
          href: `/dashboard/organizations/${org.id}/folders/${folder.id}`,
        });
      }
    }),
  );

  const candidateFileIds = Array.from(
    new Set([...ownedFileIds, ...(directPermissions ?? []).map((p) => p.file_id), ...orgFileContext.keys()]),
  );

  let fileResults: SearchResult[] = [];
  if (candidateFileIds.length > 0) {
    const { data: matchingFiles } = await supabase
      .from("files")
      .select("id, original_name, content_type")
      .in("id", candidateFileIds)
      .ilike("original_name", `%${trimmed}%`)
      .order("created_at", { ascending: false })
      .limit(25);

    fileResults = (matchingFiles ?? []).map((file) => {
      const orgContext = orgFileContext.get(file.id);
      let location: string;
      let href: string;

      if (orgContext) {
        location = `${orgContext.orgName} / ${orgContext.folderName ?? "No folder"}`;
        href = orgContext.folderId
          ? `/dashboard/organizations/${orgContext.orgId}/folders/${orgContext.folderId}?highlight=${file.id}`
          : `/dashboard/organizations/${orgContext.orgId}?highlight=${file.id}`;
      } else if (ownedFileIds.has(file.id)) {
        location = "My files";
        href = `/dashboard/my-files?highlight=${file.id}`;
      } else {
        location = "Shared with me";
        href = `/dashboard/shared?highlight=${file.id}`;
      }

      return {
        id: file.id,
        type: "file" as const,
        name: file.original_name,
        kind: inferFileKind(file.content_type, file.original_name),
        location,
        href,
      };
    });
  }

  const combined = [...fileResults, ...folderResults].sort((a, b) => rank(a.name, needle) - rank(b.name, needle));

  return combined.slice(0, 15);
}
