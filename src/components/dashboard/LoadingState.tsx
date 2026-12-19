"use client";

export function SummaryCardsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
      aria-label="Loading summary metrics"
      role="status"
    >
      {Array.from({ length: 5 }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl bg-df-card border-2 border-df-dark p-4 shadow-brutal-sm animate-pulse"
        >
          <div className="h-3.5 w-24 rounded bg-neutral-200 mb-3" />
          <div className="h-9 w-20 rounded bg-neutral-200 mb-2" />
          <div className="h-3 w-32 rounded bg-neutral-100" />
        </div>
      ))}
    </div>
  );
}

export function LeadsTableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div
      className="rounded-2xl bg-df-card border-2 border-df-dark shadow-brutal overflow-hidden"
      role="status"
      aria-label="Loading leads table"
    >
      <div className="px-5 py-4 border-b-2 border-df-dark bg-[#FAF9F5] flex items-center justify-between">
        <div className="h-5 w-44 rounded bg-neutral-200 animate-pulse" />
        <div className="h-4 w-28 rounded bg-neutral-200 animate-pulse" />
      </div>
      <div className="divide-y divide-neutral-200">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="px-5 py-4 grid grid-cols-2 sm:grid-cols-6 gap-4 animate-pulse">
            <div className="h-4 rounded bg-neutral-200" />
            <div className="h-4 rounded bg-neutral-200" />
            <div className="h-4 rounded bg-neutral-100 hidden sm:block" />
            <div className="h-4 rounded bg-neutral-100 hidden sm:block" />
            <div className="h-4 rounded bg-neutral-100 hidden sm:block" />
            <div className="h-4 rounded bg-neutral-200 hidden sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LeadDetailsSkeleton() {
  return (
    <div className="p-4 sm:p-5 space-y-4 animate-pulse" role="status" aria-label="Loading lead details">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="h-28 rounded-xl bg-neutral-100 border border-neutral-200" />
        <div className="h-28 rounded-xl bg-neutral-100 border border-neutral-200" />
      </div>
      <div className="h-24 rounded-xl bg-neutral-100 border border-neutral-200" />
    </div>
  );
}
