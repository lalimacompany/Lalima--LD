"use client";

import { Fragment, useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy } from "lucide-react";
import type { HistoryScope, LeadDetailData, LeadRow, PaginationMeta } from "@/lib/types";
import { EM_DASH, formatIstDateTime, formatNumber, formatValueOrDash } from "@/lib/formatters";
import LeadDetails from "./LeadDetails";

interface LeadsTableProps {
  leads: LeadRow[];
  pagination: PaginationMeta;
  expandedLeadId: string | null;
  leadDetail: LeadDetailData | null;
  detailLoading: boolean;
  detailError: string | null;
  detailErrorCode?: string;
  historyScope: HistoryScope;
  onToggleExpand: (leadId: string) => void;
  onRetryDetail: () => void;
  onChangeHistoryScope: (scope: HistoryScope) => void;
  onChangeHistoryPage: (page: number) => void;
}

export default function LeadsTable({
  leads,
  pagination,
  expandedLeadId,
  leadDetail,
  detailLoading,
  detailError,
  detailErrorCode,
  historyScope,
  onToggleExpand,
  onRetryDetail,
  onChangeHistoryScope,
  onChangeHistoryPage,
}: LeadsTableProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, value: string | null) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  return (
    <section
      aria-label="Leads table"
      className="rounded-2xl bg-df-card border-2 border-df-dark shadow-brutal overflow-hidden"
    >
      {/* Table Top Bar */}
      <div className="px-4 sm:px-5 py-3.5 border-b-2 border-df-dark bg-df-bg flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg sm:text-xl font-bold text-df-dark">
          Matching Unique Leads
        </h2>
        <p className="text-xs sm:text-sm font-mono text-df-gray">
          Showing{" "}
          <strong className="text-df-dark font-semibold">
            {formatNumber(pagination.startRow)}–{formatNumber(pagination.endRow)}
          </strong>{" "}
          of{" "}
          <strong className="text-df-dark font-semibold">
            {formatNumber(pagination.totalItems)}
          </strong>{" "}
          {pagination.totalItems === 1 ? "unique lead" : "unique leads"}
        </p>
      </div>

      {/* Scrollable Table Container */}
      <div className="w-full overflow-x-auto table-scroll">
        <table className="w-full min-w-[1040px] border-collapse text-left">
          <caption className="sr-only">
            Lalima course enquiries grouped by unique lead, showing latest matching enquiry details
          </caption>
          <thead className="sticky top-0 z-10 bg-[#F3F1EA] border-b-2 border-df-dark">
            <tr className="font-display text-xs font-bold uppercase tracking-wider text-df-dark">
              <th scope="col" className="py-3.5 pl-4 pr-2 w-14">
                S.No.
              </th>
              <th scope="col" className="py-3.5 px-3 min-w-[155px]">
                Name
              </th>
              <th scope="col" className="py-3.5 px-3 min-w-[150px]">
                Phone
              </th>
              <th scope="col" className="py-3.5 px-3 min-w-[200px]">
                Email
              </th>
              <th scope="col" className="py-3.5 px-3 min-w-[115px]">
                City
              </th>
              <th scope="col" className="py-3.5 px-3 text-center w-24">
                Enquiries
              </th>
              <th scope="col" className="py-3.5 px-3 min-w-[145px]">
                Source
              </th>
              <th scope="col" className="py-3.5 px-3 min-w-[145px]">
                Campaign
              </th>
              <th scope="col" className="py-3.5 px-3 min-w-[170px]">
                Last Enquiry
              </th>
              <th scope="col" className="py-3.5 pl-3 pr-4 text-right w-28">
                Details
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-neutral-200 text-sm">
            {leads.map((lead) => {
              const isExpanded = expandedLeadId === lead.id;
              const detailRowId = `lead-detail-row-${lead.serialNumber}`;
              const phoneCopyKey = `${lead.id}:phone`;
              const emailCopyKey = `${lead.id}:email`;

              return (
                <Fragment key={lead.id}>
                  <tr
                    className={`transition-colors ${
                      isExpanded ? "bg-df-blue-light/45" : "hover:bg-df-bg/70"
                    }`}
                  >
                    {/* S.No. */}
                    <td className="py-3.5 pl-4 pr-2 font-mono text-xs font-semibold text-df-gray align-top tabular-nums">
                      {lead.serialNumber}
                    </td>

                    {/* Name */}
                    <td className="py-3.5 px-3 font-semibold text-df-dark align-top break-words">
                      {formatValueOrDash(lead.name)}
                    </td>

                    {/* Phone + Copy */}
                    <td className="py-3.5 px-3 align-top">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[13px] text-df-dark whitespace-nowrap">
                          {formatValueOrDash(lead.phone)}
                        </span>
                        {lead.phone ? (
                          <button
                            type="button"
                            onClick={() => handleCopy(phoneCopyKey, lead.phone)}
                            aria-label={`Copy phone number for ${lead.name ?? "lead"}`}
                            title="Copy phone"
                            className="p-1 rounded-md text-df-gray hover:text-df-dark hover:bg-neutral-200/70 shrink-0"
                          >
                            {copiedKey === phoneCopyKey ? (
                              <Check className="h-3.5 w-3.5 text-df-green" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        ) : null}
                      </div>
                    </td>

                    {/* Email + Copy */}
                    <td className="py-3.5 px-3 align-top">
                      <div className="flex items-start gap-1.5 max-w-[240px]">
                        <span className="text-[13px] text-df-dark break-all leading-snug">
                          {formatValueOrDash(lead.email)}
                        </span>
                        {lead.email ? (
                          <button
                            type="button"
                            onClick={() => handleCopy(emailCopyKey, lead.email)}
                            aria-label={`Copy email address for ${lead.name ?? "lead"}`}
                            title="Copy email"
                            className="p-1 rounded-md text-df-gray hover:text-df-dark hover:bg-neutral-200/70 shrink-0"
                          >
                            {copiedKey === emailCopyKey ? (
                              <Check className="h-3.5 w-3.5 text-df-green" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        ) : null}
                      </div>
                    </td>

                    {/* City */}
                    <td className="py-3.5 px-3 text-df-dark align-top">
                      {formatValueOrDash(lead.city)}
                    </td>

                    {/* Matching Enquiries Count */}
                    <td className="py-3.5 px-3 text-center align-top">
                      <span
                        className={`inline-flex items-center justify-center min-w-7 px-2 py-0.5 rounded-full font-mono text-xs font-bold border ${
                          lead.matchingEnquiryCount > 1
                            ? "bg-df-yellow-light border-df-dark text-df-dark"
                            : "bg-df-bg border-neutral-300 text-df-dark"
                        }`}
                      >
                        {lead.matchingEnquiryCount}
                      </span>
                    </td>

                    {/* Source */}
                    <td className="py-3.5 px-3 align-top">
                      {lead.latestEnquiryIsAttributed ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-df-green-light border border-df-green/40 font-mono text-xs font-semibold text-df-green break-all">
                          {lead.latestUtm?.utm_source ?? EM_DASH}
                        </span>
                      ) : (
                        <div className="flex flex-col items-start gap-1">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-neutral-100 border border-neutral-300 font-mono text-[11px] font-medium text-df-gray whitespace-nowrap">
                            Direct / Unattributed
                          </span>
                          {lead.hasAnyAttributedEnquiry ? (
                            <span
                              title="Latest enquiry was direct; an earlier matching enquiry had UTM attribution. Expand Details to view."
                              className="inline-flex items-center px-2 py-0.5 rounded-md bg-df-yellow-light border border-df-yellow-dark/50 font-mono text-[10px] font-semibold text-df-dark whitespace-nowrap"
                            >
                              + Earlier UTM
                            </span>
                          ) : null}
                        </div>
                      )}
                    </td>

                    {/* Campaign */}
                    <td className="py-3.5 px-3 align-top">
                      {lead.latestEnquiryIsAttributed && lead.latestUtm?.utm_campaign ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-df-blue-light border border-df-blue/30 font-mono text-xs font-medium text-df-dark break-all">
                          {lead.latestUtm.utm_campaign}
                        </span>
                      ) : (
                        <span className="font-mono text-xs text-df-gray">{EM_DASH}</span>
                      )}
                    </td>

                    {/* Last Enquiry (IST) */}
                    <td className="py-3.5 px-3 font-mono text-xs text-df-dark align-top whitespace-nowrap">
                      {formatIstDateTime(lead.lastEnquiryAt)}
                    </td>

                    {/* Details Expand Button */}
                    <td className="py-3.5 pl-3 pr-4 text-right align-top">
                      <button
                        type="button"
                        onClick={() => onToggleExpand(lead.id)}
                        aria-expanded={isExpanded}
                        aria-controls={detailRowId}
                        className={`inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border-2 border-df-dark font-display text-xs font-bold transition-colors whitespace-nowrap ${
                          isExpanded
                            ? "bg-df-blue text-white"
                            : "bg-white text-df-dark hover:bg-df-yellow-light"
                        }`}
                      >
                        <span>{isExpanded ? "Hide" : "View"}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </td>
                  </tr>

                  {/* Expandable Detail Row */}
                  {isExpanded ? (
                    <tr id={detailRowId}>
                      <td colSpan={10} className="p-0">
                        <LeadDetails
                          detail={leadDetail}
                          isLoading={detailLoading}
                          errorMessage={detailError}
                          errorCode={detailErrorCode}
                          historyScope={historyScope}
                          onRetry={onRetryDetail}
                          onChangeScope={onChangeHistoryScope}
                          onChangeHistoryPage={onChangeHistoryPage}
                        />
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
