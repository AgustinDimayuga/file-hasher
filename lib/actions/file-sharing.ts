"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getManagedFolderIds, getOrganizationsForUser } from "@/lib/data/organizations";
import { logAuditEvent } from "@/lib/data/audit-log";

export type ActionResult = { success: true } | { success: false; error: string };

export type FileShareState = {
  directSharingLocked: boolean;
  directShares: { userId: string; email: string; fullName: string }[];
  orgs: { id: string; name: string; alreadyShared: boolean; canManage: boolean }[];
};

export async function getFileShareState(fileId: string): Promise<FileShareState | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = createSupabaseServerClient();

  const { data: file } = await supabase.from("files").select("owner_id").eq("id", fileId).maybeSingle();
  if (!file || file.owner_id !== user.id) return null;

  const { data: permissions } = await supabase.from("file_permissions").select("user_id").eq("file_id", fileId);
  const userIds = (permissions ?? []).map((p) => p.user_id);

  const { data: users } =
    userIds.length > 0
      ? await supabase.from("users").select("id, email, full_name").in("id", userIds)
      : { data: [] as { id: string; email: string; full_name: string }[] };

  const orgs = await getOrganizationsForUser(user.id);
  const orgIds = orgs.map((o) => o.id);

  const { data: sharedWithOrgs } =
    orgIds.length > 0
      ? await supabase
          .from("organization_shared_files")
          .select("org_id, folder_id")
          .eq("file_id", fileId)
          .in("org_id", orgIds)
      : { data: [] as { org_id: string; folder_id: string | null }[] };

  const sharedByOrgId = new Map((sharedWithOrgs ?? []).map((s) => [s.org_id, s.folder_id]));

  const { data: anySharedFile } = await supabase
    .from("organization_shared_files")
    .select("id")
    .eq("file_id", fileId)
    .limit(1)
    .maybeSingle();

  const orgsWithAccess = await Promise.all(
    orgs.map(async (org) => {
      const alreadyShared = sharedByOrgId.has(org.id);
      let canManage = false;
      if (alreadyShared) {
        const managed = await getManagedFolderIds(org.id, user.id);
        const folderId = sharedByOrgId.get(org.id) ?? null;
        canManage = managed === "all" || (folderId !== null && managed.includes(folderId));
      }
      return { id: org.id, name: org.name, alreadyShared, canManage };
    }),
  );

  return {
    directSharingLocked: !!anySharedFile,
    directShares: (users ?? []).map((u) => ({ userId: u.id, email: u.email, fullName: u.full_name })),
    orgs: orgsWithAccess,
  };
}

function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === "23505";
}

export async function shareFileDirectly(fileId: string, email: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const supabase = createSupabaseServerClient();

  const { data: file } = await supabase.from("files").select("owner_id, original_name").eq("id", fileId).maybeSingle();
  if (!file) return { success: false, error: "File not found." };
  if (file.owner_id !== user.id) return { success: false, error: "Only the file owner can share it." };

  const { data: anySharedFile } = await supabase
    .from("organization_shared_files")
    .select("id")
    .eq("file_id", fileId)
    .limit(1)
    .maybeSingle();
  if (anySharedFile) {
    return {
      success: false,
      error: "This file is shared with an organization and can no longer be shared directly.",
    };
  }

  const normalizedEmail = email.trim().toLowerCase();
  const { data: targetUser } = await supabase
    .from("users")
    .select("id, email, full_name")
    .eq("email", normalizedEmail)
    .maybeSingle();
  if (!targetUser) return { success: false, error: "No SecureShare account found for that email." };

  if (targetUser.id === user.id) {
    return { success: false, error: "You already own this file." };
  }

  const { error } = await supabase
    .from("file_permissions")
    .insert({ file_id: fileId, user_id: targetUser.id, granted_by: user.id });

  if (error) {
    if (isUniqueViolation(error)) return { success: false, error: "Already shared with that person." };
    return { success: false, error: "Could not share file." };
  }

  await logAuditEvent({
    eventType: "share_granted",
    actorId: user.id,
    targetUserId: targetUser.id,
    fileId,
    detail: {
      actorName: user.full_name,
      actorEmail: user.email,
      targetName: targetUser.full_name,
      targetEmail: targetUser.email,
      fileName: file.original_name,
    },
  });

  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function revokeDirectShare(fileId: string, userId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const supabase = createSupabaseServerClient();

  const { data: file } = await supabase.from("files").select("owner_id, original_name").eq("id", fileId).maybeSingle();
  if (!file) return { success: false, error: "File not found." };
  if (file.owner_id !== user.id) return { success: false, error: "Only the file owner can revoke access." };

  const { data: targetUser } = await supabase.from("users").select("email, full_name").eq("id", userId).maybeSingle();

  const { error } = await supabase
    .from("file_permissions")
    .delete()
    .eq("file_id", fileId)
    .eq("user_id", userId);

  if (error) return { success: false, error: "Could not revoke access." };

  await logAuditEvent({
    eventType: "share_revoked",
    actorId: user.id,
    targetUserId: userId,
    fileId,
    detail: {
      actorName: user.full_name,
      actorEmail: user.email,
      targetName: targetUser?.full_name,
      targetEmail: targetUser?.email,
      fileName: file.original_name,
    },
  });

  revalidatePath("/dashboard", "layout");
  return { success: true };
}
