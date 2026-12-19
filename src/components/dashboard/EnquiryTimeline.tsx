"use client";

import { ChevronLeft, ChevronRight, Clock, Globe, Tag } from "lucide-react";
import type { EnquiryHistoryItem, HistoryScope, PaginationMeta } from "@/lib/types";
import { EM_DASH, formatIstDateTime, formatValueOrDash } from "@/lib/formatters";

interface EnquiryTimelineProps {
  enquiries: EnquiryHistoryItem[];
  pagination: PaginationMeta;
  historyScope: HistoryScope;
  matchingCount: number;
  allTimeCount: number;
  isLoading: boolean;
  onChangeScope: (scope: HistoryScope) => void;
  onChangePage: (page: number) => void;
}

const UTM_LABELS: Array<{ key: keyof NonNullable<EnquiryHistoryItem["utm"]>; label: string }> = [
  { key: "utm_source", label: "utm_source" },
  { key: "utm_medium", label: "utm_medium" },
  { key: "utm_campaign", label: "utm_campaign" },
  { key: "utm_content", label: "utm_content" },
  { key: "utm_term", label: "utm_term" },
];

export default function EnquiryTimeline({
  enquiries,
  pagination,
  historyScope,
  matchingCount,
  allTimeCount,
  isLoading,
  onChangeScope,
  onChangePage,
}: EnquiryTimelineProps) {
  return (
    <div className="space-y-3">
      {/* Header + Scope Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h4 className="font-display text-sm font-bold uppercase tracking-wider text-df-dark">
          Enquiry History
        </h4>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Enquiry history scope">
          <button
            type="button"
            disabled={isLoading}
            aria-pressed={historyScope === "matching"}
            onClick={() => onChangeScope("matching")}
            className={`px-3 py-1.5 rounded-lg font-display text-xs font-bold border-2 transition-colors ${
              historyScope === "matching"
                ? "bg-df-blue text-white border-df-dark"
                : "bg-white text-df-dark border-df-dark hover:bg-df-blue-light"
            }`}
          >
            Selected period ({matchingCount})
          </button>

          <button
            type="button"
            disabled={isLoading}
            aria-pressed={historyScope === "all"}
            onClick={() => onChangeScope("all")}
            className={`px-3 py-1.5 rounded-lg font-display text-xs font-bold border-2 transition-colors ${
              historyScope === "all"
                ? "bg-df-blue text-white border-df-dark"
                : "bg-white text-df-dark border-df-dark hover:bg-df-blue-light"
            }`}
          >
            View complete history ({allTimeCount})
          </button>
        </div>
      </div>

      {/* Enquiry Records */}
      {enquiries.length === 0 ? (
        <div className="rounded-xl bg-white border border-neutral-300 p-4 text-sm text-df-gray">
          No enquiry submissions found in this scope.
        </div>
      ) : (
        <ol className="space-y-3">
          {enquiries.map((item, idx) => {
            const recordNumber = (pagination.page - 1) * pagination.limit + idx + 1;
            return (
              <li
                key={item.id}
                className="rounded-xl bg-white border-2 border-df-dark/20 p-4 space-y-3"
              >
                {/* Record Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-neutral-200">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-df-bg border border-df-dark/25 font-mono text-xs font-semibold text-df-dark">
                      #{recordNumber}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono text-df-dark">
                      <Clock className="h-3.5 w-3.5 text-df-gray shrink-0" aria-hidden="true" />
                      {formatIstDateTime(item.createdAt)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-df-blue-light border border-df-blue/30 font-mono text-xs font-medium text-df-dark">
                      {item.courseLabel ?? formatValueOrDash(item.courseId)}
                    </span>
                    {item.isAttributed ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-df-green-light border border-df-green/40 font-mono text-xs font-semibold text-df-green">
                        <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
                        Attributed
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-neutral-100 border border-neutral-300 font-mono text-xs font-medium text-df-gray">
                        Direct / Unattributed
                      </span>
                    )}
                  </div>
                </div>

                {/* Contact Snapshot + Route */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                  <div>
                    <span className="text-df-gray block">Submitted Name</span>
                    <span className="font-semibold text-df-dark break-words">
                      {formatValueOrDash(item.nameSnapshot)}
                    </span>
                  </div>
                  <div>
                    <span className="text-df-gray block">Submitted Phone</span>
                    <span className="font-mono text-df-dark break-all">
                      {formatValueOrDash(item.phoneSnapshot)}
                    </span>
                  </div>
                  <div>
                    <span className="text-df-gray block">Submitted Email</span>
                    <span className="text-df-dark break-all">
                      {formatValueOrDash(item.emailSnapshot)}
                    </span>
                  </div>
                  <div>
                    <span className="text-df-gray block">City &amp; Route</span>
                    <span className="text-df-dark inline-flex items-center gap-1.5 flex-wrap">
                      <span>{formatValueOrDash(item.city)}</span>
                      <span className="text-df-gray">•</span>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] bg-df-bg px-1.5 py-0.5 rounded border border-neutral-200">
                        <Globe className="h-3 w-3 text-df-gray" aria-hidden="true" />
                        {formatValueOrDash(item.route)}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Message */}
                <div className="rounded-lg bg-df-bg border border-neutral-200 p-3">
                  <span className="text-[11px] font-display font-bold uppercase tracking-wider text-df-gray block mb-1">
                    Message
                  </span>
                  <p className="text-sm text-df-dark whitespace-pre-wrap break-words leading-relaxed">
                    {formatValueOrDash(item.message)}
                  </p>
                </div>

                {/* Per-Enquiry UTM Attribution */}
                <div>
                  <span className="text-[11px] font-display font-bold uppercase tracking-wider text-df-gray block mb-1.5">
                    UTM Attribution
                  </span>
                  {item.isAttributed && item.utm ? (
                    <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                      {UTM_LABELS.map(({ key, label }) => (
                        <div
                          key={key}
                          className="rounded-lg bg-df-green-light/50 border border-df-green/30 px-2.5 py-1.5 min-w-0"
                        >
                          <dt className="font-mono text-[10px] text-df-gray">{label}</dt>
                          <dd
                            className="font-mono text-xs font-semibold text-df-dark truncate mt-0.5"
                            title={item.utm?.[key] ?? EM_DASH}
                          >
                            {formatValueOrDash(item.utm?.[key])}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="text-xs font-mono text-df-gray bg-neutral-100 inline-block px-2.5 py-1 rounded-md border border-neutral-200">
                      Direct / Unattributed — no campaign linked to this enquiry
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {/* History Pagination */}
      {pagination.totalPages > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-200 text-xs">
          <span className="text-df-gray font-mono">
            Showing {pagination.startRow}–{pagination.endRow} of {pagination.totalItems} enquiries
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isLoading || pagination.page <= 1}
              onClick={() => onChangePage(pagination.page - 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-df-dark font-display font-bold text-df-dark disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Prev</span>
            </button>
            <span className="font-mono text-df-dark">
              Page {pagination.page} / {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={isLoading || pagination.page >= pagination.totalPages}
              onClick={() => onChangePage(pagination.page + 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-df-dark font-display font-bold text-df-dark disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
