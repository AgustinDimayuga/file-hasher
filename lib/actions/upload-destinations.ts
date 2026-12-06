"use server";

import { getCurrentUser } from "@/lib/auth/current-user";
import { getAccessibleFolderIds, getOrgFolderTree, getOrganizationsForUser } from "@/lib/data/organizations";

export type UploadDestinationFolder = { id: string; name: string; depth: number };
export type UploadDestinationOrg = { id: string; name: string; folders: UploadDestinationFolder[] };

export async function getUploadDestinations(): Promise<UploadDestinationOrg[]> {
  const user = await getCurrentUser();
  if (!user) return [];

  const orgs = await getOrganizationsForUser(user.id);

  const destinations = await Promise.all(
    orgs.map(async (org) => {
      const [tree, accessible] = await Promise.all([
        getOrgFolderTree(org.id),
        getAccessibleFolderIds(org.id, user.id),
      ]);
      const folders = accessible === "all" ? tree : tree.filter((folder) => accessible.includes(folder.id));
      return {
        id: org.id,
        name: org.name,
        folders: folders.map((folder) => ({ id: folder.id, name: folder.name, depth: folder.depth })),
      };
    }),
  );

  return destinations;
}
