"use client";

import { LayoutDashboard, Pencil, LogOut} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logOut } from "@/lib/actions/auth";
import { clearToken } from "@/lib/auth/client-token";
import type { DashboardUser, NavSection } from "./types";
import { Avatar } from "./avatar";
import { UploadButton } from "./upload-button";

export function Sidebar({ user, navSections }: { user: DashboardUser; navSections: NavSection[] }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogOut() {
    await logOut();
    clearToken();
    router.push("/");
  }

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="px-2 text-lg font-semibold">SecureShare</div>

      <div className="mt-4">
        <UploadButton />
      </div>

      <nav className="mt-6 flex flex-1 flex-col gap-6">
        <Link
          href="/dashboard"
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
            pathname === "/dashboard"
              ? "bg-zinc-100 dark:bg-zinc-900"
              : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          Dashboard
        </Link>

        {navSections.map((section) => (
          <div key={section.title}>
            <div className="px-3 text-xs font-medium uppercase text-zinc-400">{section.title}</div>
            <div className="mt-2 flex flex-col gap-1">
              {section.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${
                    pathname === item.href
                      ? "bg-zinc-100 font-medium dark:bg-zinc-900"
                      : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span className="text-xs text-zinc-400">{item.count}</span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <Link
       href="/dashboard/change-passphrase"
        className="flex items-center gap-2 rounded-lg cursor-pointer px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
      >
        <Pencil className="h-4 w-4" />
        Change passphrase
      </Link>

      <button
        onClick={handleLogOut}
        className="flex items-center gap-2 rounded-lg cursor-pointer px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
      >
        <LogOut className="h-4 w-4" />
        Log out
      </button>

      <div className="mt-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <Avatar initials={user.initials} name={user.name} />
      </div>
    </aside>
  );
}
