function Bar({ className = "w-24" }: { className?: string }) {
  return <div className={`h-3 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800 ${className}`} />;
}

function InviteRowSkeleton() {
  return (
    <div className="flex items-center justify-between rounded-lg border border-zinc-200 px-4 py-3 dark:border-zinc-800">
      <div className="flex flex-col gap-1.5">
        <Bar className="w-32" />
        <Bar className="w-44" />
      </div>
      <div className="flex items-center gap-2">
        <div className="h-7 w-20 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
        <div className="h-7 w-20 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
      </div>
    </div>
  );
}

export function InvitationsSkeleton() {
  return (
    <>
      <header className="flex items-center justify-between border-b border-zinc-200 px-8 py-4 dark:border-zinc-800">
        <div className="h-9 w-full max-w-sm animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
      </header>

      <main className="flex-1 px-8 py-6">
        <div className="h-7 w-32 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />

        <section className="mt-10">
          <div className="h-5 w-48 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="mt-2 h-4 w-64 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />

          <div className="mt-4 flex flex-col gap-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <InviteRowSkeleton key={i} />
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
