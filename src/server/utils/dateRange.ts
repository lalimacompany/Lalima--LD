import "server-only";
import { TZDate } from "@date-fns/tz";
import { addDays, format, subDays } from "date-fns";
import { BUSINESS_TIMEZONE } from "@/server/config/constants";
import type { DatePeriod, DateRangeMeta } from "@/lib/types";

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface ResolvedDateRange {
  startUtc: Date;
  endUtc: Date;
  meta: DateRangeMeta;
}

export class DateRangeValidationError extends Error {
  constructor(
    message: string,
    public readonly field: "period" | "startDate" | "endDate" | "dateRange" = "dateRange"
  ) {
    super(message);
    this.name = "DateRangeValidationError";
  }
}

/**
 * Strictly validates an exact YYYY-MM-DD calendar date string.
 * Rejects non-existent dates like 2026-02-30 or malformed strings.
 */
export function parseStrictCalendarDate(value: string): {
  year: number;
  month: number;
  day: number;
} | null {
  if (typeof value !== "string") return null;
  const match = ISO_DATE_REGEX.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

export function getLocalStartOfDayUtc(dateStr: string, timezone = BUSINESS_TIMEZONE): Date {
  const parsed = parseStrictCalendarDate(dateStr);
  if (!parsed) {
    throw new DateRangeValidationError(`Invalid calendar date: ${dateStr}`);
  }
  const tzDate = new TZDate(parsed.year, parsed.month - 1, parsed.day, 0, 0, 0, 0, timezone);
  return new Date(tzDate.getTime());
}

export function getNextLocalDayString(dateStr: string): string {
  const parsed = parseStrictCalendarDate(dateStr);
  if (!parsed) {
    throw new DateRangeValidationError(`Invalid calendar date: ${dateStr}`);
  }
  const utcDay = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  const nextUtcDay = addDays(utcDay, 1);
  const y = String(nextUtcDay.getUTCFullYear()).padStart(4, "0");
  const m = String(nextUtcDay.getUTCMonth() + 1).padStart(2, "0");
  const d = String(nextUtcDay.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Resolves the requested period into UTC [startUtc, endUtc) boundaries
 * strictly aligned to local calendar days in Asia/Kolkata.
 */
export function resolveDateRange(
  params: {
    period: DatePeriod;
    startDate?: string;
    endDate?: string;
  },
  now: Date = new Date(),
  timezone = BUSINESS_TIMEZONE
): ResolvedDateRange {
  const nowInTz = new TZDate(now.getTime(), timezone);
  const todayLocalStr = format(nowInTz, "yyyy-MM-dd");

  let startLocalDate: string;
  let endLocalDate: string;

  if (params.period === "today") {
    if (params.startDate !== undefined || params.endDate !== undefined) {
      throw new DateRangeValidationError(
        "Custom start and end dates are only allowed when period is 'custom'.",
        "dateRange"
      );
    }
    startLocalDate = todayLocalStr;
    endLocalDate = todayLocalStr;
  } else if (params.period === "last_7_days") {
    if (params.startDate !== undefined || params.endDate !== undefined) {
      throw new DateRangeValidationError(
        "Custom start and end dates are only allowed when period is 'custom'.",
        "dateRange"
      );
    }
    const sixDaysAgoInTz = subDays(nowInTz, 6);
    startLocalDate = format(sixDaysAgoInTz, "yyyy-MM-dd");
    endLocalDate = todayLocalStr;
  } else if (params.period === "custom") {
    if (!params.startDate) {
      throw new DateRangeValidationError(
        "Start date is required for a custom range.",
        "startDate"
      );
    }
    if (!params.endDate) {
      throw new DateRangeValidationError("End date is required for a custom range.", "endDate");
    }
    if (!parseStrictCalendarDate(params.startDate)) {
      throw new DateRangeValidationError(
        "Start date must be a valid calendar date in YYYY-MM-DD format.",
        "startDate"
      );
    }
    if (!parseStrictCalendarDate(params.endDate)) {
      throw new DateRangeValidationError(
        "End date must be a valid calendar date in YYYY-MM-DD format.",
        "endDate"
      );
    }
    if (params.startDate > params.endDate) {
      throw new DateRangeValidationError(
        "Start date cannot be later than end date.",
        "dateRange"
      );
    }
    startLocalDate = params.startDate;
    endLocalDate = params.endDate;
  } else {
    throw new DateRangeValidationError("Unsupported date period.", "period");
  }

  const startUtc = getLocalStartOfDayUtc(startLocalDate, timezone);
  const nextDayAfterEnd = getNextLocalDayString(endLocalDate);
  const endUtc = getLocalStartOfDayUtc(nextDayAfterEnd, timezone);

  return {
    startUtc,
    endUtc,
    meta: {
      period: params.period,
      startLocalDate,
      endLocalDate,
      startIso: startUtc.toISOString(),
      endIso: endUtc.toISOString(),
      timezone,
    },
  };
}
