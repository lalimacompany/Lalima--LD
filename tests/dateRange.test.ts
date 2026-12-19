import { describe, expect, it } from "vitest";
import {
  DateRangeValidationError,
  parseStrictCalendarDate,
  resolveDateRange,
} from "@/server/utils/dateRange";

describe("dateRange (Asia/Kolkata)", () => {
  it("validates strict YYYY-MM-DD calendar dates and rejects impossible dates", () => {
    expect(parseStrictCalendarDate("2026-12-19")).toEqual({ year: 2026, month: 12, day: 19 });
    expect(parseStrictCalendarDate("2024-02-29")).toEqual({ year: 2024, month: 2, day: 29 });

    expect(parseStrictCalendarDate("2026-02-29")).toBeNull();
    expect(parseStrictCalendarDate("2026-02-30")).toBeNull();
    expect(parseStrictCalendarDate("2026-04-31")).toBeNull();
    expect(parseStrictCalendarDate("2026-13-01")).toBeNull();
    expect(parseStrictCalendarDate("2026-1-5")).toBeNull();
    expect(parseStrictCalendarDate("2026-12-19T00:00:00Z")).toBeNull();
  });

  it("computes Today boundaries accurately in IST around midnight", () => {
    // 2026-12-19 00:15:00 IST is 2026-12-18T18:45:00.000Z
    const nowUtc = new Date("2026-12-18T18:45:00.000Z");
    const range = resolveDateRange({ period: "today" }, nowUtc);

    expect(range.meta.startLocalDate).toBe("2026-12-19");
    expect(range.meta.endLocalDate).toBe("2026-12-19");
    expect(range.meta.timezone).toBe("Asia/Kolkata");
    // 2026-12-19 00:00:00 IST == 2026-12-18T18:30:00.000Z
    expect(range.startUtc.toISOString()).toBe("2026-12-18T18:30:00.000Z");
    // 2026-12-20 00:00:00 IST == 2026-12-19T18:30:00.000Z (exclusive upper bound)
    expect(range.endUtc.toISOString()).toBe("2026-12-19T18:30:00.000Z");
  });

  it("computes Last 7 Days as today plus preceding 6 local calendar days", () => {
    const nowUtc = new Date("2026-12-19T09:00:00.000Z"); // 14:30 IST on Dec 19
    const range = resolveDateRange({ period: "last_7_days" }, nowUtc);

    expect(range.meta.startLocalDate).toBe("2026-12-13");
    expect(range.meta.endLocalDate).toBe("2026-12-19");
    expect(range.startUtc.toISOString()).toBe("2026-12-12T18:30:00.000Z");
    expect(range.endUtc.toISOString()).toBe("2026-12-19T18:30:00.000Z");
  });

  it("computes Custom Range with inclusive start and exclusive next-day end", () => {
    const range = resolveDateRange({
      period: "custom",
      startDate: "2026-11-01",
      endDate: "2026-11-03",
    });

    expect(range.startUtc.toISOString()).toBe("2026-10-31T18:30:00.000Z");
    expect(range.endUtc.toISOString()).toBe("2026-11-03T18:30:00.000Z");
  });

  it("rejects reversed, missing, or invalid custom ranges", () => {
    expect(() =>
      resolveDateRange({ period: "custom", startDate: "2026-12-20", endDate: "2026-12-19" })
    ).toThrow(DateRangeValidationError);

    expect(() => resolveDateRange({ period: "custom", startDate: "2026-12-19" })).toThrow(
      DateRangeValidationError
    );

    expect(() =>
      resolveDateRange({ period: "custom", startDate: "2026-02-30", endDate: "2026-03-01" })
    ).toThrow(DateRangeValidationError);

    expect(() =>
      resolveDateRange({ period: "today", startDate: "2026-12-19", endDate: "2026-12-19" })
    ).toThrow(DateRangeValidationError);
  });
});
