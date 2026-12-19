"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PaginationMeta } from "@/lib/types";
import { formatNumber } from "@/lib/formatters";

interface PaginationProps {
  pagination: PaginationMeta;
  isLoading: boolean;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: 10 | 25 | 50 | 100) => void;
}

const ALLOWED_LIMITS = [10, 25, 50, 100] as const;

export default function Pagination({
  pagination,
  isLoading,
  onPageChange,
  onLimitChange,
}: PaginationProps) {
  const { page, limit, totalItems, totalPages, startRow, endRow } = pagination;
  const canGoPrev = !isLoading && page > 1;
  const canGoNext = !isLoading && page < totalPages;

  return (
    <nav
      aria-label="Leads pagination"
      className="rounded-2xl bg-df-card border-2 border-df-dark px-4 sm:px-5 py-3.5 shadow-brutal-sm flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      {/* Result range */}
      <p className="text-sm text-df-gray">
        {totalItems === 0 ? (
          "Showing 0 results"
        ) : (
          <>
            Showing{" "}
            <strong className="font-semibold text-df-dark">
              {formatNumber(startRow)}–{formatNumber(endRow)}
            </strong>{" "}
            of <strong className="font-semibold text-df-dark">{formatNumber(totalItems)}</strong>{" "}
            {totalItems === 1 ? "unique lead" : "unique leads"}
          </>
        )}
      </p>

      {/* Rows per page + Prev / Next */}
      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        <div className="flex items-center gap-2">
          <label
            htmlFor="rows-per-page-select"
            className="text-xs font-display font-bold uppercase tracking-wider text-df-gray whitespace-nowrap"
          >
            Rows per page
          </label>
          <select
            id="rows-per-page-select"
            value={limit}
            disabled={isLoading}
            onChange={(e) => onLimitChange(Number(e.target.value) as 10 | 25 | 50 | 100)}
            className="h-9 px-2.5 rounded-lg bg-white border-2 border-df-dark text-sm font-mono font-semibold text-df-dark"
          >
            {ALLOWED_LIMITS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-white border-2 border-df-dark font-display text-xs font-bold text-df-dark hover:bg-df-bg disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous</span>
          </button>

          <span className="font-mono text-xs text-df-dark px-1 whitespace-nowrap">
            Page <strong>{totalPages === 0 ? 0 : page}</strong> of{" "}
            <strong>{totalPages}</strong>
          </span>

          <button
            type="button"
            disabled={!canGoNext}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-white border-2 border-df-dark font-display text-xs font-bold text-df-dark hover:bg-df-bg disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </nav>
  );
}
