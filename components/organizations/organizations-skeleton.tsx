function Bar({ className = "w-24" }: { className?: string }) {
  return <div className={`h-3 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800 ${className}`} />;
}

function OrgRowSkeleton() {
  return (
    <div className="flex items-center justify-between rounded-lg border border-zinc-200 px-4 py-3 dark:border-zinc-800">
      <div className="flex items-center gap-3">
        <Bar className="w-32" />
        <div className="h-5 w-14 animate-pulse rounded-full bg-zinc-100 dark:bg-zinc-900" />
      </div>
      <div className="flex items-center gap-4">
        <Bar className="w-10" />
        <Bar className="w-10" />
      </div>
    </div>
  );
}

export function OrganizationsSkeleton() {
  return (
    <>
      <header className="flex items-center justify-between border-b border-zinc-200 px-8 py-4 dark:border-zinc-800">
        <div className="h-9 w-full max-w-sm animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
      </header>

      <main className="flex-1 px-8 py-6">
        <div className="h-7 w-40 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />

        <section className="mt-10">
          <div className="h-5 w-48 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="mt-2 h-4 w-80 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />

          <div className="mt-4">
            <div className="h-9 w-40 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />

            <div className="mt-6 flex flex-col gap-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <OrgRowSkeleton key={i} />
              ))}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
