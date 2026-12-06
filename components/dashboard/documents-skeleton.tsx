function Bar({ className = "w-24" }: { className?: string }) {
  return <div className={`h-3 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800 ${className}`} />;
}

export function DocumentRowSkeleton() {
  return (
    <tr className="border-b border-zinc-100 dark:border-zinc-900">
      <td className="py-4 pr-4">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 shrink-0 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          <div className="flex flex-col gap-1.5">
            <Bar className="w-32" />
            <Bar className="w-14" />
          </div>
        </div>
      </td>
      <td className="py-4 pr-4">
        <Bar className="w-20" />
      </td>
      <td className="py-4 pr-4">
        <Bar className="w-24" />
      </td>
      <td className="py-4 pr-4">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 shrink-0 animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-800" />
          <Bar className="w-24" />
        </div>
      </td>
      <td className="py-4" />
    </tr>
  );
}

export function DocumentsSkeleton() {
  return (
    <>
      <header className="flex items-center justify-between border-b border-zinc-200 px-8 py-4 dark:border-zinc-800">
        <div className="h-9 w-full max-w-sm animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
      </header>

      <main className="flex-1 px-8 py-6">
        <div className="h-7 w-40 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />

        <section className="mt-10">
          <div className="h-5 w-32 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="mt-2 h-4 w-72 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />

          <div className="mt-4">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800">
                  <th className="py-3 pr-4 font-medium">File name</th>
                  <th className="py-3 pr-4 font-medium">Date uploaded</th>
                  <th className="py-3 pr-4 font-medium">Last updated</th>
                  <th className="py-3 pr-4 font-medium">Owner</th>
                  <th className="w-8 py-3" />
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 6 }).map((_, i) => (
                  <DocumentRowSkeleton key={i} />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
