import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildDescendantClosure } from "@/lib/data/folder-tree";
import { getManagedFolderIds, getUserRoleInOrg } from "@/lib/data/organizations";

export type AuditEventType =
  | "login_success"
  | "login_failed"
  | "upload"
  | "download"
  | "download_denied"
  | "integrity_failure"
  | "share_granted"
  | "share_revoked"
  | "file_updated"
  | "file_deleted"
  | "org_created"
  | "org_deleted"
  | "org_role_created"
  | "org_role_updated"
  | "org_role_deleted"
  | "org_member_added"
  | "org_member_removed"
  | "org_member_left"
  | "org_member_role_changed"
  | "org_invite_sent"
  | "org_invite_cancelled"
  | "org_invite_declined"
  | "org_file_shared"
  | "org_file_unshared"
  | "org_file_moved"
  | "org_role_access_granted"
  | "org_role_access_revoked"
  | "file_exception_granted"
  | "file_exception_revoked"
  | "folder_created"
  | "folder_deleted";

export const EVENT_TYPE_LABELS: Record<AuditEventType, string> = {
  login_success: "Signed in",
  login_failed: "Failed sign-in",
  upload: "File uploaded",
  download: "File downloaded",
  download_denied: "Download denied",
  integrity_failure: "Integrity check failed",
  share_granted: "Shared with a person",
  share_revoked: "Share revoked",
  file_updated: "File updated",
  file_deleted: "File deleted",
  org_created: "Organization created",
  org_deleted: "Organization deleted",
  org_role_created: "Role created",
  org_role_updated: "Role updated",
  org_role_deleted: "Role deleted",
  org_member_added: "Member added",
  org_member_removed: "Member removed",
  org_member_left: "Member left",
  org_member_role_changed: "Member role changed",
  org_invite_sent: "Invite sent",
  org_invite_cancelled: "Invite cancelled",
  org_invite_declined: "Invite declined",
  org_file_shared: "File shared with organization",
  org_file_unshared: "File removed from organization",
  org_file_moved: "File moved",
  org_role_access_granted: "Role granted file access",
  org_role_access_revoked: "Role access revoked",
  file_exception_granted: "Individual access granted",
  file_exception_revoked: "Individual access revoked",
  folder_created: "Folder created",
  folder_deleted: "Folder deleted",
};

export type AuditDetail = {
  actorName?: string;
  actorEmail?: string;
  targetName?: string;
  targetEmail?: string;
  orgName?: string;
  folderName?: string;
  fileName?: string;
  roleName?: string;
  oldRoleName?: string;
  newRoleName?: string;
  folderIds?: string[];
  sizeBytes?: number;
  reason?: string;
  [key: string]: unknown;
};

type LogEventParams = {
  eventType: AuditEventType;
  actorId: string | null;
  targetUserId?: string | null;
  fileId?: string | null;
  orgId?: string | null;
  folderId?: string | null;
  detail?: AuditDetail;
};

export async function logAuditEvent(params: LogEventParams): Promise<void> {
  try {
    const supabase = createSupabaseServerClient();
    await supabase.from("audit_log").insert({
      event_type: params.eventType,
      user_id: params.actorId,
      target_user_id: params.targetUserId ?? null,
      file_id: params.fileId ?? null,
      org_id: params.orgId ?? null,
      folder_id: params.folderId ?? null,
      detail: params.detail ?? null,
    });
  } catch (error) {
    console.error("Failed to write audit log event", params.eventType, error);
  }
}

function quote(value: string | undefined): string {
  return `"${value ?? "unknown"}"`;
}

export function describeAuditEvent(eventType: AuditEventType, detail: AuditDetail): string {
  const actor = detail.actorName ?? "Someone";
  const target = detail.targetName ?? "a member";
  const file = quote(detail.fileName);
  const role = quote(detail.roleName);
  const folder = quote(detail.folderName);
  const org = quote(detail.orgName);

  switch (eventType) {
    case "login_success":
      return `${actor} signed in`;
    case "login_failed":
      return `Failed sign-in attempt for ${detail.actorEmail ?? "unknown email"}`;
    case "upload":
      return `${actor} uploaded ${file}`;
    case "download":
      return `${actor} downloaded ${file}`;
    case "download_denied":
      return `${actor} was denied access while trying to download ${file}`;
    case "integrity_failure":
      return `Integrity check failed for ${file} during a download by ${actor}`;
    case "share_granted":
      return `${actor} shared ${file} with ${target}`;
    case "share_revoked":
      return `${actor} revoked ${target}'s access to ${file}`;
    case "file_updated":
      return `${actor} replaced the contents of ${file}`;
    case "file_deleted":
      return `${actor} deleted ${file}`;
    case "org_created":
      return `${actor} created the organization ${org}`;
    case "org_deleted":
      return `${actor} deleted the organization ${org}`;
    case "org_role_created":
      return `${actor} created the role ${role}`;
    case "org_role_updated":
      return `${actor} updated the role ${role}`;
    case "org_role_deleted":
      return `${actor} deleted the role ${role}`;
    case "org_member_added":
      return detail.targetName
        ? `${actor} added ${target} as ${role}`
        : `${actor} joined the organization as ${role}`;
    case "org_member_removed":
      return `${actor} removed ${target} from the organization`;
    case "org_member_left":
      return `${actor} left the organization`;
    case "org_member_role_changed":
      return `${actor} changed ${target}'s role from ${quote(detail.oldRoleName)} to ${quote(detail.newRoleName)}`;
    case "org_invite_sent":
      return `${actor} invited ${target} as ${role}`;
    case "org_invite_cancelled":
      return `${actor} cancelled the invite for ${target}`;
    case "org_invite_declined":
      return `${actor} declined an invite to join`;
    case "org_file_shared":
      return detail.folderName
        ? `${actor} shared ${file} with the organization in ${folder}`
        : `${actor} shared ${file} with the organization`;
    case "org_file_unshared":
      return `${actor} removed ${file} from the organization`;
    case "org_file_moved":
      return detail.folderName
        ? `${actor} moved ${file} to ${folder}`
        : `${actor} moved ${file} to the organization's root`;
    case "org_role_access_granted":
      return `${actor} gave the ${role} role access to ${file}`;
    case "org_role_access_revoked":
      return `${actor} revoked the ${role} role's access to ${file}`;
    case "file_exception_granted":
      return `${actor} granted ${target} individual access to ${file}`;
    case "file_exception_revoked":
      return `${actor} revoked ${target}'s individual access to ${file}`;
    case "folder_created":
      return `${actor} created the folder ${folder}`;
    case "folder_deleted":
      return `${actor} deleted the folder ${folder}`;
    default:
      return `${actor} performed ${eventType}`;
  }
}

export type AuditLogEntry = {
  id: string;
  eventType: AuditEventType;
  createdAt: string;
  actorName: string;
  actorEmail: string | null;
  targetName: string | null;
  fileId: string | null;
  fileName: string | null;
  folderId: string | null;
  folderName: string | null;
  summary: string;
  detail: AuditDetail;
};

type RawAuditRow = {
  id: string;
  event_type: AuditEventType;
  user_id: string | null;
  target_user_id: string | null;
  file_id: string | null;
  org_id: string | null;
  folder_id: string | null;
  detail: AuditDetail | null;
  created_at: string;
};

function fileVisibleInScope(folderId: string | null, scope: "all" | string[]): boolean {
  if (scope === "all") return true;
  if (folderId === null) return false;
  return scope.includes(folderId);
}

function rowMatchesScope(row: RawAuditRow, scope: "all" | string[]): boolean {
  if (scope === "all") return true;
  if (!row.org_id) return true;
  if (row.folder_id) return scope.includes(row.folder_id);
  const detailFolderIds = row.detail?.folderIds;
  if (Array.isArray(detailFolderIds)) {
    return detailFolderIds.some((id) => scope.includes(id));
  }
  return false;
}

const RANGE_HOURS: Record<string, number> = {
  "1h": 1,
  "24h": 24,
  "7d": 24 * 7,
  "30d": 24 * 30,
};

export function rangeToSinceIso(range: string): string | null {
  const hours = RANGE_HOURS[range];
  if (!hours) return null;
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

export type AuditLogResult = {
  orgName: string;
  scope: "org" | "folder";
  scopeFolderName: string | null;
  entries: AuditLogEntry[];
};

export async function getOrgAuditLog(
  orgId: string,
  requestingUserId: string,
  options: { folderId?: string | null; sinceIso?: string | null },
): Promise<AuditLogResult | null> {
  const access = await getUserRoleInOrg(orgId, requestingUserId);
  if (!access) return null;

  const managed = await getManagedFolderIds(orgId, requestingUserId);
  if (managed !== "all" && managed.length === 0) return null;

  const supabase = createSupabaseServerClient();
  const { data: org } = await supabase.from("organizations").select("name").eq("id", orgId).maybeSingle();
  if (!org) return null;

  let scopeFolderIds: "all" | string[] = managed;
  let scopeFolderName: string | null = null;

  if (options.folderId) {
    if (managed !== "all" && !managed.includes(options.folderId)) return null;

    const [{ data: folder }, { data: allFolders }] = await Promise.all([
      supabase
        .from("organization_folders")
        .select("id, name")
        .eq("id", options.folderId)
        .eq("org_id", orgId)
        .maybeSingle(),
      supabase.from("organization_folders").select("id, parent_folder_id").eq("org_id", orgId),
    ]);
    if (!folder) return null;

    scopeFolderName = folder.name;
    const closure = buildDescendantClosure(
      (allFolders ?? []).map((f) => ({ id: f.id, parentFolderId: f.parent_folder_id })),
    );
    const thisClosure = Array.from(closure.get(options.folderId) ?? new Set([options.folderId]));
    scopeFolderIds = managed === "all" ? thisClosure : thisClosure.filter((id) => managed.includes(id));
  } else if (managed !== "all") {
    return null;
  }

  const { data: sharedFiles } = await supabase
    .from("organization_shared_files")
    .select("file_id, folder_id")
    .eq("org_id", orgId);

  const relevantFileIds = (sharedFiles ?? [])
    .filter((f) => fileVisibleInScope(f.folder_id, scopeFolderIds))
    .map((f) => f.file_id);

  let query = supabase
    .from("audit_log")
    .select("id, event_type, user_id, target_user_id, file_id, org_id, folder_id, detail, created_at")
    .order("created_at", { ascending: false })
    .limit(1000);

  if (options.sinceIso) {
    query = query.gte("created_at", options.sinceIso);
  }

  const orParts = [`org_id.eq.${orgId}`];
  if (relevantFileIds.length > 0) {
    orParts.push(`file_id.in.(${relevantFileIds.join(",")})`);
  }
  query = query.or(orParts.join(","));

  const { data: rows } = await query.overrideTypes<RawAuditRow[]>();

  const entries: AuditLogEntry[] = (rows ?? [])
    .filter((row) => rowMatchesScope(row, scopeFolderIds))
    .map((row) => {
      const detail = row.detail ?? {};
      return {
        id: row.id,
        eventType: row.event_type,
        createdAt: row.created_at,
        actorName: detail.actorName ?? "Unknown",
        actorEmail: detail.actorEmail ?? null,
        targetName: detail.targetName ?? null,
        fileId: row.file_id,
        fileName: detail.fileName ?? null,
        folderId: row.folder_id,
        folderName: detail.folderName ?? null,
        summary: describeAuditEvent(row.event_type, detail),
        detail,
      };
    });

  return {
    orgName: org.name,
    scope: options.folderId ? "folder" : "org",
    scopeFolderName,
    entries,
  };
}
