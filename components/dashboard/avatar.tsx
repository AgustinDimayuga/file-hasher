const AVATAR_COLORS = [
  "bg-indigo-600",
  "bg-emerald-600",
  "bg-amber-600",
  "bg-rose-600",
  "bg-sky-600",
  "bg-violet-600",
  "bg-teal-600",
  "bg-orange-600",
  "bg-pink-600",
  "bg-cyan-600",
];

function colorForName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function Avatar({ initials, name }: { initials: string; name: string }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${colorForName(name)} text-xs font-medium text-white`}
      >
        {initials}
      </span>
      <span className="text-sm text-zinc-700 dark:text-zinc-300">{name}</span>
    </div>
  );
}
