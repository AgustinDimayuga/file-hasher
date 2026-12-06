export type FolderNode = { id: string; parentFolderId: string | null };

export function buildDescendantClosure(folders: FolderNode[]): Map<string, Set<string>> {
  const childrenByParent = new Map<string, string[]>();
  for (const folder of folders) {
    if (!folder.parentFolderId) continue;
    const children = childrenByParent.get(folder.parentFolderId) ?? [];
    children.push(folder.id);
    childrenByParent.set(folder.parentFolderId, children);
  }

  const closure = new Map<string, Set<string>>();

  function collect(folderId: string): Set<string> {
    const cached = closure.get(folderId);
    if (cached) return cached;

    const result = new Set<string>([folderId]);
    closure.set(folderId, result);

    for (const childId of childrenByParent.get(folderId) ?? []) {
      for (const descendantId of collect(childId)) {
        result.add(descendantId);
      }
    }

    return result;
  }

  for (const folder of folders) {
    collect(folder.id);
  }

  return closure;
}

export function sortFoldersWithDepth<T extends { id: string; parentFolderId: string | null }>(
  folders: T[],
): (T & { depth: number })[] {
  const byParent = new Map<string | null, T[]>();
  for (const folder of folders) {
    const list = byParent.get(folder.parentFolderId) ?? [];
    list.push(folder);
    byParent.set(folder.parentFolderId, list);
  }

  const result: (T & { depth: number })[] = [];
  function walk(parentId: string | null, depth: number) {
    for (const folder of byParent.get(parentId) ?? []) {
      result.push({ ...folder, depth });
      walk(folder.id, depth + 1);
    }
  }
  walk(null, 0);

  return result;
}

export function expandFolderIds(folderIds: Iterable<string>, closure: Map<string, Set<string>>): Set<string> {
  const expanded = new Set<string>();
  for (const folderId of folderIds) {
    for (const descendantId of closure.get(folderId) ?? [folderId]) {
      expanded.add(descendantId);
    }
  }
  return expanded;
}
