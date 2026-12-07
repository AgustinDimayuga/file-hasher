import { SearchBar } from "./search-bar";

export function TopBar() {
  return (
    <header className="flex items-center justify-between border-b border-zinc-200 px-8 py-4 dark:border-zinc-800">
      <SearchBar />
    </header>
  );
}
