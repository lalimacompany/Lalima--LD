"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import type { DashboardStatsData } from "@/lib/types";
import { EM_DASH, formatNumber } from "@/lib/formatters";
import { SummaryCardsSkeleton } from "./LoadingState";

interface SummaryCardsProps {
  stats: DashboardStatsData | null;
  isLoading: boolean;
}

export default function SummaryCards({ stats, isLoading }: SummaryCardsProps) {
  const [showTopSourceTip, setShowTopSourceTip] = useState(false);

  if (isLoading && !stats) {
    return <SummaryCardsSkeleton />;
  }

  const uniqueLeads = stats?.uniqueLeads ?? 0;
  const totalEnquiries = stats?.totalEnquiries ?? 0;
  const attributedLeads = stats?.attributedLeads ?? 0;
  const directLeads = stats?.directLeads ?? 0;
  const topSource = stats?.topSource ?? null;

  return (
    <section aria-label="Lead summary metrics">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Card 1: Unique Leads */}
        <article className="rounded-xl bg-df-card border-2 border-df-dark p-4 sm:p-5 shadow-brutal-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-df-gray">
              Unique Leads
            </h2>
            <span className="h-2.5 w-2.5 rounded-full bg-df-blue shrink-0" aria-hidden="true" />
          </div>
          <p className="font-display text-[34px] sm:text-[38px] leading-none font-bold text-df-dark mt-3 tabular-nums">
            {formatNumber(uniqueLeads)}
          </p>
          <p className="text-xs text-df-gray mt-2.5">Distinct users with matching enquiries</p>
        </article>

        {/* Card 2: Total Enquiries */}
        <article className="rounded-xl bg-df-card border-2 border-df-dark p-4 sm:p-5 shadow-brutal-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-df-gray">
              Total Enquiries
            </h2>
            <span className="h-2.5 w-2.5 rounded-full bg-df-yellow shrink-0" aria-hidden="true" />
          </div>
          <p className="font-display text-[34px] sm:text-[38px] leading-none font-bold text-df-dark mt-3 tabular-nums">
            {formatNumber(totalEnquiries)}
          </p>
          <p className="text-xs text-df-gray mt-2.5">Includes repeat submissions in range</p>
        </article>

        {/* Card 3: Attributed Leads */}
        <article className="rounded-xl bg-df-card border-2 border-df-dark p-4 sm:p-5 shadow-brutal-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-df-gray">
              Attributed Leads
            </h2>
            <span className="h-2.5 w-2.5 rounded-full bg-df-green shrink-0" aria-hidden="true" />
          </div>
          <p className="font-display text-[34px] sm:text-[38px] leading-none font-bold text-df-green mt-3 tabular-nums">
            {formatNumber(attributedLeads)}
          </p>
          <p className="text-xs text-df-gray mt-2.5">With at least one UTM-tracked enquiry</p>
        </article>

        {/* Card 4: Direct / Unattributed Leads */}
        <article className="rounded-xl bg-df-card border-2 border-df-dark p-4 sm:p-5 shadow-brutal-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-df-gray">
              Direct Leads
            </h2>
            <span className="h-2.5 w-2.5 rounded-full bg-df-gray shrink-0" aria-hidden="true" />
          </div>
          <p className="font-display text-[34px] sm:text-[38px] leading-none font-bold text-df-dark mt-3 tabular-nums">
            {formatNumber(directLeads)}
          </p>
          <p className="text-xs text-df-gray mt-2.5">Direct / Unattributed in filtered set</p>
        </article>

        {/* Card 5: Top Source */}
        <article className="rounded-xl bg-df-yellow-light border-2 border-df-dark p-4 sm:p-5 shadow-brutal-sm flex flex-col justify-between relative sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-df-dark">
              Top Source
            </h2>
            <button
              type="button"
              onClick={() => setShowTopSourceTip((prev) => !prev)}
              onBlur={() => setShowTopSourceTip(false)}
              aria-expanded={showTopSourceTip}
              aria-describedby="top-source-tooltip"
              aria-label="How Top Source is calculated"
              className="p-1 rounded-md text-df-dark/80 hover:text-df-dark hover:bg-df-yellow/40 transition-colors"
            >
              <Info className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {showTopSourceTip ? (
            <div
              id="top-source-tooltip"
              role="tooltip"
              className="absolute right-3 top-11 z-20 w-60 rounded-xl bg-df-dark text-white text-xs leading-relaxed p-3 shadow-lg"
            >
              Most frequent non-empty <code className="font-mono text-df-yellow">utm_source</code>{" "}
              across all matching enquiries (not only each lead&apos;s latest enquiry).
            </div>
          ) : null}

          <div className="mt-3 min-w-0">
            <p
              className="font-display text-2xl sm:text-[26px] leading-tight font-bold text-df-dark truncate"
              title={topSource ? topSource.source : "No attributed source"}
            >
              {topSource ? topSource.source : EM_DASH}
            </p>
          </div>

          <p className="text-xs font-mono text-df-dark/80 mt-2.5">
            {topSource
              ? `${formatNumber(topSource.count)} ${topSource.count === 1 ? "enquiry" : "enquiries"}`
              : "No UTM source in range"}
          </p>
        </article>
      </div>
    </section>
  );
}
