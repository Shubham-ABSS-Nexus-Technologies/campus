import React from "react";

export function PageSkeleton({
  cards = 4,
  rows = 6,
}: {
  cards?: number;
  rows?: number;
}) {
  return (
    <div
      className="space-y-6 p-1"
      role="status"
      aria-live="polite"
      aria-label="Loading page content"
    >
      {/* Header skeleton */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-56 animate-pulse rounded-lg bg-slate-200/80" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded-md bg-slate-200/60" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 animate-pulse rounded-lg bg-slate-200/80" />
          <div className="h-9 w-32 animate-pulse rounded-lg bg-slate-200/70" />
        </div>
      </div>

      {/* KPI cards skeleton */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200/80" />
              <div className="h-8 w-8 animate-pulse rounded-lg bg-slate-100" />
            </div>
            <div className="mt-3 h-7 w-28 animate-pulse rounded-md bg-slate-200/90" />
            <div className="mt-2 h-3 w-36 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </div>

      {/* Table / workspace panel skeleton */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="h-5 w-44 animate-pulse rounded bg-slate-200/80" />
          <div className="flex gap-2">
            <div className="h-9 w-52 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-9 w-28 animate-pulse rounded-lg bg-slate-100" />
          </div>
        </div>
        <div className="divide-y divide-slate-100 p-4">
          {Array.from({ length: rows }).map((_, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 py-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-slate-200/70" />
                <div className="space-y-1.5">
                  <div className="h-4 w-40 animate-pulse rounded bg-slate-200/80" />
                  <div className="h-3 w-28 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
              <div className="hidden gap-3 sm:flex">
                <div className="h-6 w-20 animate-pulse rounded-full bg-slate-100" />
                <div className="h-6 w-24 animate-pulse rounded-md bg-slate-200/70" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
