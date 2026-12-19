"use client";

import Image from "next/image";
import { AlertCircle, Clock, RefreshCw } from "lucide-react";
import { formatIstClock } from "@/lib/formatters";
import ExportButton from "./ExportButton";

interface DashboardHeaderProps {
  lastUpdatedAt: Date | null;
  isRefreshing: boolean;
  isStale: boolean;
  isExporting: boolean;
  disableExport: boolean;
  onRefresh: () => void;
  onExport: () => void;
}

export default function DashboardHeader({
  lastUpdatedAt,
  isRefreshing,
  isStale,
  isExporting,
  disableExport,
  onRefresh,
  onExport,
}: DashboardHeaderProps) {
  return (
    <header className="bg-df-bg/95 backdrop-blur-sm border-b-2 border-df-dark">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          {/* Brand Logo & Dashboard Title */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 min-w-0">
            <div className="relative h-9 w-28 sm:h-10 sm:w-32 shrink-0">
              <Image
                src="/assets/lalima-logo.webp"
                alt="Lalima"
                fill
                priority
                sizes="(max-width: 640px) 112px, 128px"
                className="object-contain object-left"
              />
            </div>
            <span
              className="hidden sm:inline-block h-7 w-[2px] bg-df-dark/20"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-[32px] leading-tight font-bold tracking-tight text-df-dark">
                Leads Dashboard
              </h1>
              <p className="text-xs sm:text-[13px] text-df-gray mt-0.5">
                Read-only course enquiries &amp; UTM attribution (IST)
              </p>
            </div>
          </div>

          {/* Actions & Last Updated */}
          <div className="flex flex-col sm:items-end gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-busy={isRefreshing}
                className="tactile-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-df-card text-df-dark border-2 border-df-dark font-display text-sm font-bold shadow-brutal-sm disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
              </button>

              <ExportButton
                isExporting={isExporting}
                disabled={disableExport}
                onExport={onExport}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-df-gray">
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Last updated:{" "}
                  <strong className="font-semibold text-df-dark">
                    {formatIstClock(lastUpdatedAt)}
                  </strong>
                </span>
              </span>
              {isStale ? (
                <span
                  role="status"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-df-red-light border border-df-red text-df-red font-mono text-[11px] font-semibold"
                >
                  <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Stale data — last refresh failed</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
