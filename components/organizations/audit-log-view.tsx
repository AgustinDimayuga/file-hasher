"use client";

import { Fragment, useMemo, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChevronDown, ChevronRight, RefreshCw, Search } from "lucide-react";
import type { AuditLogEntry, AuditEventType } from "@/lib/data/audit-log";
import { EVENT_TYPE_LABELS } from "@/lib/data/audit-log";

const RANGE_OPTIONS: { value: string; label: string }[] = [
  { value: "1h", label: "Last hour" },
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "all", label: "All time" },
];

type Tone = "neutral" | "success" | "warning" | "danger";

const DANGER_EVENTS = new Set<AuditEventType>([
  "download_denied",
  "integrity_failure",
  "login_failed",
  "file_deleted",
  "org_deleted",
  "org_role_deleted",
  "org_member_removed",
  "org_file_unshared",
  "file_exception_revoked",
  "org_role_access_revoked",
  "folder_deleted",
  "org_invite_cancelled",
  "org_invite_declined",
  "share_revoked",
]);

const SUCCESS_EVENTS = new Set<AuditEventType>([
  "upload",
  "download",
  "login_success",
  "org_created",
  "org_role_created",
  "org_member_added",
  "org_invite_sent",
  "org_file_shared",
  "file_exception_granted",
  "org_role_access_granted",
  "folder_created",
  "share_granted",
]);

function toneForEvent(eventType: AuditEventType): Tone {
  if (DANGER_EVENTS.has(eventType)) return "danger";
  if (SUCCESS_EVENTS.has(eventType)) return "success";
  return "neutral";
}

const TONE_DOT_CLASSES: Record<Tone, string> = {
  neutral: "bg-zinc-400 dark:bg-zinc-500",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-red-500",
};

function formatTimestamp(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString(undefined, { month: "short", day: "2-digit" }),
    time: d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
  };
}

export function AuditLogView({
  title,
  subtitle,
  backHref,
  entries,
  currentRange,
}: {
  title: string;
  subtitle: string;
  backHref: string;
  entries: AuditLogEntry[];
  currentRange: string;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [search, setSearch] = useState("");
  const [selectedEventTypes, setSelectedEventTypes] = useState<Set<AuditEventType>>(new Set());
  const [selectedActor, setSelectedActor] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const eventTypeCounts = useMemo(() => {
    const counts = new Map<AuditEventType, number>();
    for (const entry of entries) {
      counts.set(entry.eventType, (counts.get(entry.eventType) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [entries]);

  const actorOptions = useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>();
    for (const entry of entries) {
      const key = entry.actorEmail ?? entry.actorName;
      const existing = counts.get(key);
      counts.set(key, { label: entry.actorName, count: (existing?.count ?? 0) + 1 });
    }
    return Array.from(counts.entries()).sort((a, b) => b[1].count - a[1].count);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (selectedEventTypes.size > 0 && !selectedEventTypes.has(entry.eventType)) return false;
      if (selectedActor !== "all" && (entry.actorEmail ?? entry.actorName) !== selectedActor) return false;
      if (needle) {
        const haystack = [entry.summary, entry.actorName, entry.targetName, entry.fileName, entry.folderName]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [entries, selectedEventTypes, selectedActor, search]);

  function toggleEventType(eventType: AuditEventType) {
    setSelectedEventTypes((prev) => {
      const next = new Set(prev);
      if (next.has(eventType)) next.delete(eventType);
      else next.add(eventType);
      return next;
    });
  }

  function handleRangeChange(value: string) {
    router.push(`${pathname}?range=${value}`);
  }

  return (
    <div>
      <nav className="flex items-center gap-1 text-sm text-zinc-500">
        <Link href={backHref} className="flex items-center gap-1 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Link>
      </nav>

      <div className="mt-2 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>
        </div>
        <button
          onClick={() => router.refresh()}
          className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-6 lg:flex-row">
        <aside className="w-full shrink-0 lg:w-56">
          <div className="flex flex-col gap-1 text-sm">
            <span className="text-xs font-medium uppercase tracking-wide text-zinc-400">Timeline</span>
            <select
              value={currentRange}
              onChange={(event) => handleRangeChange(event.target.value)}
              className="mt-1 rounded-lg border border-zinc-200 bg-transparent px-2 py-1.5 text-sm dark:border-zinc-700"
            >
              {RANGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-6">
            <span className="text-xs font-medium uppercase tracking-wide text-zinc-400">Event type</span>
            <div className="mt-2 flex max-h-80 flex-col gap-1 overflow-y-auto pr-1">
              {eventTypeCounts.length === 0 && <p className="text-xs text-zinc-500">No events in range.</p>}
              {eventTypeCounts.map(([eventType, count]) => (
                <label
                  key={eventType}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded px-1 py-1 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <span className="flex items-center gap-2 truncate">
                    <input
                      type="checkbox"
                      checked={selectedEventTypes.has(eventType)}
                      onChange={() => toggleEventType(eventType)}
                      className="h-3.5 w-3.5 rounded border-zinc-300 dark:border-zinc-600"
                    />
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${TONE_DOT_CLASSES[toneForEvent(eventType)]}`} />
                    <span className="truncate text-zinc-600 dark:text-zinc-300">{EVENT_TYPE_LABELS[eventType]}</span>
                  </span>
                  <span className="shrink-0 text-xs text-zinc-400">{count}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <span className="text-xs font-medium uppercase tracking-wide text-zinc-400">Actor</span>
            <select
              value={selectedActor}
              onChange={(event) => setSelectedActor(event.target.value)}
              className="mt-2 w-full rounded-lg border border-zinc-200 bg-transparent px-2 py-1.5 text-sm dark:border-zinc-700"
            >
              <option value="all">All ({entries.length})</option>
              {actorOptions.map(([key, info]) => (
                <option key={key} value={key}>
                  {info.label} ({info.count})
                </option>
              ))}
            </select>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800">
            <Search className="h-4 w-4 text-zinc-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search logs..."
              className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-400"
            />
          </div>

          <div className="mt-4 overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50">
                  <th className="w-40 py-2.5 pl-4 pr-2 font-medium">Time</th>
                  <th className="w-40 py-2.5 pr-2 font-medium">Actor</th>
                  <th className="py-2.5 pr-4 font-medium">Message</th>
                </tr>
              </thead>
              <tbody className="font-mono text-[13px]">
                {filteredEntries.map((entry) => {
                  const { date, time } = formatTimestamp(entry.createdAt);
                  const isExpanded = expandedId === entry.id;
                  return (
                    <Fragment key={entry.id}>
                      <tr
                        onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                        className="cursor-pointer border-b border-zinc-100 align-top hover:bg-zinc-50 dark:border-zinc-900 dark:hover:bg-zinc-900/50"
                      >
                        <td className="py-2.5 pl-4 pr-2 text-zinc-400">
                          <div className="flex items-center gap-1">
                            {isExpanded ? (
                              <ChevronDown className="h-3 w-3 shrink-0" />
                            ) : (
                              <ChevronRight className="h-3 w-3 shrink-0" />
                            )}
                            <span className="whitespace-nowrap">
                              {date} {time}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 pr-2 text-zinc-500">
                          <span className="truncate">{entry.actorName}</span>
                        </td>
                        <td className="py-2.5 pr-4">
                          <span className="flex items-center gap-2">
                            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${TONE_DOT_CLASSES[toneForEvent(entry.eventType)]}`} />
                            <span className="text-zinc-700 dark:text-zinc-300">{entry.summary}</span>
                          </span>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="border-b border-zinc-100 bg-zinc-50 dark:border-zinc-900 dark:bg-zinc-900/50">
                          <td colSpan={3} className="px-4 py-3">
                            <pre className="overflow-x-auto whitespace-pre-wrap text-xs text-zinc-500 dark:text-zinc-400">
                              {JSON.stringify({ eventType: entry.eventType, ...entry.detail }, null, 2)}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>

            {filteredEntries.length === 0 && (
              <div className="px-4 py-10 text-center text-sm text-zinc-500">
                No logs match the current filters within this timeline.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
