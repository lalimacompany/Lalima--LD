"use client";

import { useState } from "react";
import { BookOpen, Check, Copy, User } from "lucide-react";
import type { HistoryScope, LeadDetailData } from "@/lib/types";
import { formatIstDateTime, formatValueOrDash } from "@/lib/formatters";
import EnquiryTimeline from "./EnquiryTimeline";
import ErrorState from "./ErrorState";
import { LeadDetailsSkeleton } from "./LoadingState";

interface LeadDetailsProps {
  detail: LeadDetailData | null;
  isLoading: boolean;
  errorMessage: string | null;
  errorCode?: string;
  historyScope: HistoryScope;
  onRetry: () => void;
  onChangeScope: (scope: HistoryScope) => void;
  onChangeHistoryPage: (page: number) => void;
}

export default function LeadDetails({
  detail,
  isLoading,
  errorMessage,
  errorCode,
  historyScope,
  onRetry,
  onChangeScope,
  onChangeHistoryPage,
}: LeadDetailsProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopy = async (field: string, value: string | null) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => {
        setCopiedField((curr) => (curr === field ? null : curr));
      }, 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  if (isLoading && !detail) {
    return <LeadDetailsSkeleton />;
  }

  if (errorMessage && !detail) {
    return (
      <div className="p-4 sm:p-5">
        <ErrorState
          compact
          title="Unable to load lead details"
          message={errorMessage}
          code={errorCode}
          onRetry={onRetry}
        />
      </div>
    );
  }

  if (!detail) {
    return null;
  }

  const { lead } = detail;

  return (
    <div className="p-4 sm:p-6 bg-df-bg/80 border-t-2 border-df-dark/15 space-y-5">
      {errorMessage ? (
        <ErrorState
          compact
          title="Unable to refresh history"
          message={errorMessage}
          code={errorCode}
          onRetry={onRetry}
        />
      ) : null}

      {/* Top Two-Column Overview: Contact + Course Info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Contact Information */}
        <section className="rounded-xl bg-white border-2 border-df-dark/20 p-4 space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-neutral-200">
            <User className="h-4 w-4 text-df-blue shrink-0" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-df-dark">
              Contact Information
            </h3>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="min-w-0">
              <dt className="text-xs text-df-gray">Full Name</dt>
              <dd className="font-semibold text-df-dark mt-0.5 break-words">
                {formatValueOrDash(lead.name)}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="text-xs text-df-gray">City</dt>
              <dd className="font-semibold text-df-dark mt-0.5 break-words">
                {formatValueOrDash(lead.city)}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="text-xs text-df-gray">Email</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 min-w-0">
                <span className="text-df-dark break-all">{formatValueOrDash(lead.email)}</span>
                {lead.email ? (
                  <button
                    type="button"
                    onClick={() => handleCopy("email", lead.email)}
                    aria-label="Copy lead email"
                    className="p-1 rounded hover:bg-neutral-100 text-df-gray hover:text-df-dark shrink-0"
                  >
                    {copiedField === "email" ? (
                      <Check className="h-3.5 w-3.5 text-df-green" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                ) : null}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="text-xs text-df-gray">Phone</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 min-w-0">
                <span className="font-mono text-df-dark break-all">
                  {formatValueOrDash(lead.phone)}
                </span>
                {lead.phone ? (
                  <button
                    type="button"
                    onClick={() => handleCopy("phone", lead.phone)}
                    aria-label="Copy lead phone"
                    className="p-1 rounded hover:bg-neutral-100 text-df-gray hover:text-df-dark shrink-0"
                  >
                    {copiedField === "phone" ? (
                      <Check className="h-3.5 w-3.5 text-df-green" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                ) : null}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="text-xs text-df-gray">First Registration</dt>
              <dd className="font-mono text-xs text-df-dark mt-0.5">
                {formatIstDateTime(lead.firstRegistrationAt)}
              </dd>
            </div>

            <div className="min-w-0">
              <dt className="text-xs text-df-gray">Latest Matching Enquiry</dt>
              <dd className="font-mono text-xs text-df-dark mt-0.5">
                {formatIstDateTime(lead.latestMatchingEnquiryAt)}
              </dd>
            </div>
          </dl>
        </section>

        {/* Course & Latest Enquiry Information */}
        <section className="rounded-xl bg-white border-2 border-df-dark/20 p-4 space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-neutral-200">
            <BookOpen className="h-4 w-4 text-df-yellow-dark shrink-0" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-df-dark">
              Course &amp; Latest Enquiry
            </h3>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-df-gray">Course</dt>
              <dd className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-df-dark">
                  {formatValueOrDash(lead.latestCourseLabel)}
                </span>
                {lead.latestCourseId ? (
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-df-bg border border-neutral-200 text-df-gray">
                    {lead.latestCourseId}
                  </span>
                ) : null}
              </dd>
            </div>

            <div>
              <dt className="text-xs text-df-gray">Landing Route</dt>
              <dd className="font-mono text-xs text-df-dark mt-1">
                {formatValueOrDash(lead.latestRoute)}
              </dd>
            </div>

            <div className="sm:col-span-2">
              <dt className="text-xs text-df-gray">Latest Enquiry Message</dt>
              <dd className="mt-1 rounded-lg bg-df-bg border border-neutral-200 p-3 text-sm text-df-dark whitespace-pre-wrap break-words leading-relaxed">
                {formatValueOrDash(lead.latestMessage)}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Enquiry History Timeline */}
      <EnquiryTimeline
        enquiries={detail.enquiries}
        pagination={detail.pagination}
        historyScope={historyScope}
        matchingCount={lead.matchingEnquiryCount}
        allTimeCount={lead.totalAllTimeEnquiries}
        isLoading={isLoading}
        onChangeScope={onChangeScope}
        onChangePage={onChangeHistoryPage}
      />
    </div>
  );
}
