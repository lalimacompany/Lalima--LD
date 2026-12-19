"use client";

import { Inbox, RotateCcw, SearchX } from "lucide-react";

interface EmptyStateProps {
  hasActiveFilters: boolean;
  periodLabel: string;
  onResetFilters: () => void;
}

export default function EmptyState({
  hasActiveFilters,
  periodLabel,
  onResetFilters,
}: EmptyStateProps) {
  return (
    <div className="rounded-2xl bg-df-card border-2 border-df-dark shadow-brutal p-8 sm:p-12 text-center">
      <div className="mx-auto mb-4 h-12 w-12 rounded-xl bg-df-yellow-light border-2 border-df-dark flex items-center justify-center shadow-brutal-xs">
        {hasActiveFilters ? (
          <SearchX className="h-6 w-6 text-df-dark" aria-hidden="true" />
        ) : (
          <Inbox className="h-6 w-6 text-df-dark" aria-hidden="true" />
        )}
      </div>
      <h2 className="font-display text-xl font-bold text-df-dark mb-2">
        {hasActiveFilters ? "No leads match your filters." : "No enquiries found for this period."}
      </h2>
      <p className="text-sm text-df-gray max-w-md mx-auto">
        {hasActiveFilters
          ? "Try clearing one or more active filters, or broaden your search query."
          : `No course enquiries were recorded for ${periodLabel}. Try switching to Last 7 Days or a Custom Range.`}
      </p>
      {hasActiveFilters ? (
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-df-yellow border-2 border-df-dark font-display text-sm font-bold text-df-dark shadow-brutal-sm tactile-btn"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Reset Filters</span>
        </button>
      ) : null}
    </div>
  );
}
