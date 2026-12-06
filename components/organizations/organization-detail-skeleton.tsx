function Bar({ className = "w-24" }: { className?: string }) {
  return <div className={`h-3 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800 ${className}`} />;
}

function SectionHeading({ titleWidth, descriptionWidth }: { titleWidth: string; descriptionWidth: string }) {
  return (
    <>
      <div className={`h-5 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800 ${titleWidth}`} />
      <div className={`mt-2 h-4 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900 ${descriptionWidth}`} />
    </>
  );
}

function RoleCardSkeleton() {
  return (
    <div className="rounded-lg border border-zinc-200 px-4 py-3 dark:border-zinc-800">
      <Bar className="w-20" />
      <div className="mt-2 flex items-center gap-2">
        <Bar className="w-16" />
        <Bar className="w-12" />
        <Bar className="w-28" />
      </div>
    </div>
  );
}

function MemberRowSkeleton() {
  return (
    <div className="flex items-center justify-between rounded-lg border border-zinc-200 px-4 py-3 dark:border-zinc-800">
      <div className="flex flex-col gap-1.5">
        <Bar className="w-32" />
        <Bar className="w-44" />
      </div>
      <Bar className="w-12" />
    </div>
  );
}

function SharedFileRowSkeleton() {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-zinc-200 px-4 py-3 dark:border-zinc-800">
      <div className="h-4 w-4 shrink-0 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="flex flex-col gap-1.5">
        <Bar className="w-40" />
        <Bar className="w-28" />
      </div>
    </div>
  );
}

export function OrganizationDetailSkeleton() {
  return (
    <>
      <header className="flex items-center justify-between border-b border-zinc-200 px-8 py-4 dark:border-zinc-800">
        <div className="h-9 w-full max-w-sm animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
      </header>

      <main className="flex-1 px-8 py-6">
        <div className="flex items-center justify-between">
          <div className="h-7 w-40 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-8 w-32 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
        </div>

        <section className="mt-10">
          <SectionHeading titleWidth="w-16" descriptionWidth="w-72" />
          <div className="mt-4 flex flex-col gap-2">
            <RoleCardSkeleton />
          </div>
        </section>

        <section className="mt-10">
          <SectionHeading titleWidth="w-24" descriptionWidth="w-80" />
          <div className="mt-4 flex flex-col gap-2">
            <MemberRowSkeleton />
          </div>
        </section>

        <section className="mt-10">
          <SectionHeading titleWidth="w-28" descriptionWidth="w-96" />
          <div className="mt-4 flex flex-col gap-2">
            <SharedFileRowSkeleton />
          </div>
        </section>
      </main>
    </>
  );
}
