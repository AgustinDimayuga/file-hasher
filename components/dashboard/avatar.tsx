export function Avatar({ initials, name }: { initials: string; name: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-medium text-white">
        {initials}
      </span>
      <span className="text-sm text-zinc-700 dark:text-zinc-300">{name}</span>
    </div>
  );
}
