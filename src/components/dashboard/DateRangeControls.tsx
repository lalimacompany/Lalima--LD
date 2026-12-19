"use client";

import { useState } from "react";
import { Calendar, Check, X } from "lucide-react";
import type { DatePeriod, DateRangeMeta } from "@/lib/types";
import { formatIstDate } from "@/lib/formatters";

interface DateRangeControlsProps {
  period: DatePeriod;
  appliedStartDate: string;
  appliedEndDate: string;
  resolvedRange: DateRangeMeta | null;
  onSelectPeriod: (period: "today" | "last_7_days") => void;
  onApplyCustomRange: (startDate: string, endDate: string) => void;
  onResetCustomRange: () => void;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidCalendarDate(val: string): boolean {
  const m = ISO_DATE_RE.exec(val);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const probe = new Date(Date.UTC(y, mo - 1, d));
  return (
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() === mo - 1 &&
    probe.getUTCDate() === d
  );
}

function getTodayIstString(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export default function DateRangeControls({
  period,
  appliedStartDate,
  appliedEndDate,
  resolvedRange,
  onSelectPeriod,
  onApplyCustomRange,
  onResetCustomRange,
}: DateRangeControlsProps) {
  const [showCustomInputs, setShowCustomInputs] = useState(period === "custom");
  const [draftStart, setDraftStart] = useState(appliedStartDate || getTodayIstString());
  const [draftEnd, setDraftEnd] = useState(appliedEndDate || getTodayIstString());
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleQuickPeriod = (next: "today" | "last_7_days") => {
    setShowCustomInputs(false);
    setValidationError(null);
    onSelectPeriod(next);
  };

  const handleOpenCustom = () => {
    setShowCustomInputs(true);
    setValidationError(null);
    if (!draftStart) setDraftStart(appliedStartDate || getTodayIstString());
    if (!draftEnd) setDraftEnd(appliedEndDate || getTodayIstString());
  };

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const s = draftStart.trim();
    const en = draftEnd.trim();

    if (!s || !en) {
      setValidationError("Please select both a start date and an end date.");
      return;
    }
    if (!isValidCalendarDate(s) || !isValidCalendarDate(en)) {
      setValidationError("Please enter valid calendar dates in YYYY-MM-DD format.");
      return;
    }
    if (s > en) {
      setValidationError("Start date cannot be later than end date.");
      return;
    }

    setValidationError(null);
    onApplyCustomRange(s, en);
  };

  const handleClear = () => {
    const today = getTodayIstString();
    setDraftStart(today);
    setDraftEnd(today);
    setValidationError(null);
    setShowCustomInputs(false);
    onResetCustomRange();
  };

  const activeRangeSummary = resolvedRange
    ? resolvedRange.startLocalDate === resolvedRange.endLocalDate
      ? `${formatIstDate(`${resolvedRange.startLocalDate}T00:00:00+05:30`)} (IST)`
      : `${formatIstDate(`${resolvedRange.startLocalDate}T00:00:00+05:30`)} – ${formatIstDate(`${resolvedRange.endLocalDate}T00:00:00+05:30`)} (IST)`
    : "Asia/Kolkata (IST)";

  const isCustomActive = period === "custom" || showCustomInputs;

  return (
    <section
      aria-label="Date period controls"
      className="rounded-2xl bg-df-card border-2 border-df-dark p-4 shadow-brutal-sm"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Preset Period Buttons */}
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Select date period"
        >
          <button
            type="button"
            aria-pressed={period === "today" && !showCustomInputs}
            onClick={() => handleQuickPeriod("today")}
            className={`px-4 py-2 rounded-xl font-display text-sm font-bold border-2 transition-colors ${
              period === "today" && !showCustomInputs
                ? "bg-df-blue text-white border-df-dark shadow-brutal-xs"
                : "bg-df-bg text-df-dark border-df-dark hover:bg-df-blue-light"
            }`}
          >
            Today
          </button>

          <button
            type="button"
            aria-pressed={period === "last_7_days" && !showCustomInputs}
            onClick={() => handleQuickPeriod("last_7_days")}
            className={`px-4 py-2 rounded-xl font-display text-sm font-bold border-2 transition-colors ${
              period === "last_7_days" && !showCustomInputs
                ? "bg-df-blue text-white border-df-dark shadow-brutal-xs"
                : "bg-df-bg text-df-dark border-df-dark hover:bg-df-blue-light"
            }`}
          >
            Last 7 Days
          </button>

          <button
            type="button"
            aria-pressed={isCustomActive}
            onClick={handleOpenCustom}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-display text-sm font-bold border-2 transition-colors ${
              isCustomActive
                ? "bg-df-blue text-white border-df-dark shadow-brutal-xs"
                : "bg-df-bg text-df-dark border-df-dark hover:bg-df-blue-light"
            }`}
          >
            <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Custom Range</span>
          </button>
        </div>

        {/* Active Range Label */}
        <div className="flex items-center gap-2 text-xs sm:text-sm text-df-gray">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-df-bg border border-df-dark/25 font-mono text-xs text-df-dark">
            <Calendar className="h-3.5 w-3.5 text-df-blue shrink-0" aria-hidden="true" />
            <span>{activeRangeSummary}</span>
          </span>
        </div>
      </div>

      {/* Custom Date Range Form */}
      {showCustomInputs ? (
        <form
          onSubmit={handleApply}
          noValidate
          className="mt-4 pt-4 border-t border-neutral-200 flex flex-col gap-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end gap-3">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="custom-start-date"
                className="font-display text-xs font-bold uppercase tracking-wider text-df-dark"
              >
                Start date (IST)
              </label>
              <input
                id="custom-start-date"
                name="startDate"
                type="date"
                value={draftStart}
                onChange={(e) => {
                  setDraftStart(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                aria-invalid={validationError ? "true" : "false"}
                className="h-10 px-3 rounded-xl bg-white border-2 border-df-dark text-sm font-mono text-df-dark"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="custom-end-date"
                className="font-display text-xs font-bold uppercase tracking-wider text-df-dark"
              >
                End date (IST)
              </label>
              <input
                id="custom-end-date"
                name="endDate"
                type="date"
                value={draftEnd}
                onChange={(e) => {
                  setDraftEnd(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                aria-invalid={validationError ? "true" : "false"}
                className="h-10 px-3 rounded-xl bg-white border-2 border-df-dark text-sm font-mono text-df-dark"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-1">
              <button
                type="submit"
                className="tactile-btn inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-df-yellow text-df-dark border-2 border-df-dark font-display text-sm font-bold shadow-brutal-xs"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Apply</span>
              </button>

              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-df-bg text-df-dark border-2 border-df-dark font-display text-sm font-semibold hover:bg-neutral-200/70 transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {validationError ? (
            <p
              role="alert"
              className="text-xs font-mono font-semibold text-df-red bg-df-red-light border border-df-red rounded-lg px-3 py-2"
            >
              {validationError}
            </p>
          ) : null}
        </form>
      ) : null}
    </section>
  );
}
