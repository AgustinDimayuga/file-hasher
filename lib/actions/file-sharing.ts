"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getOrganizationsForUser } from "@/lib/data/organizations";

export type ActionResult = { success: true } | { success: false; error: string };

export type FileShareState = {
  directShares: { userId: string; email: string; fullName: string }[];
  orgs: { id: string; name: string; alreadyShared: boolean }[];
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
      ? await supabase.from("organization_shared_files").select("org_id").eq("file_id", fileId).in("org_id", orgIds)
      : { data: [] as { org_id: string }[] };

  const sharedOrgIdSet = new Set((sharedWithOrgs ?? []).map((s) => s.org_id));

  return {
    directShares: (users ?? []).map((u) => ({ userId: u.id, email: u.email, fullName: u.full_name })),
    orgs: orgs.map((org) => ({ id: org.id, name: org.name, alreadyShared: sharedOrgIdSet.has(org.id) })),
  };
}

function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === "23505";
}

export async function shareFileDirectly(fileId: string, email: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const supabase = createSupabaseServerClient();

  const { data: file } = await supabase.from("files").select("owner_id").eq("id", fileId).maybeSingle();
  if (!file) return { success: false, error: "File not found." };
  if (file.owner_id !== user.id) return { success: false, error: "Only the file owner can share it." };

  const normalizedEmail = email.trim().toLowerCase();
  const { data: targetUser } = await supabase
    .from("users")
    .select("id")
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

  revalidatePath("/dashboard", "layout");
  return { success: true };
}

export async function revokeDirectShare(fileId: string, userId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: "You must be signed in." };

  const supabase = createSupabaseServerClient();

  const { data: file } = await supabase.from("files").select("owner_id").eq("id", fileId).maybeSingle();
  if (!file) return { success: false, error: "File not found." };
  if (file.owner_id !== user.id) return { success: false, error: "Only the file owner can revoke access." };

  const { error } = await supabase
    .from("file_permissions")
    .delete()
    .eq("file_id", fileId)
    .eq("user_id", userId);

  if (error) return { success: false, error: "Could not revoke access." };

  revalidatePath("/dashboard", "layout");
  return { success: true };
}
