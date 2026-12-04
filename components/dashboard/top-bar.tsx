import { Search } from "lucide-react";

export function TopBar() {
  return (
    <header className="flex items-center justify-between border-b border-zinc-200 px-8 py-4 dark:border-zinc-800">
      <div className="flex max-w-sm flex-1 items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800">
        <Search className="h-4 w-4 text-zinc-400" />
        <input
          type="text"
          placeholder="Search for documents, files, etc"
          className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-400"
        />
      </div>
    </header>
  );
}
