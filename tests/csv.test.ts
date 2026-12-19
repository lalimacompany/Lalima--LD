import { describe, expect, it } from "vitest";
import {
  buildExportFilename,
  buildLeadsCsv,
  CSV_HEADERS,
  formatPhoneForCsv,
  neutralizeCsvFormula,
} from "@/server/utils/csv";
import type { LeadRow } from "@/lib/types";

describe("CSV export security & formatting", () => {
  it("neutralizes spreadsheet formula prefixes including after leading whitespace", () => {
    expect(neutralizeCsvFormula("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(neutralizeCsvFormula("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(neutralizeCsvFormula("-2+3")).toBe("'-2+3");
    expect(neutralizeCsvFormula("@SUM(1,2)")).toBe("'@SUM(1,2)");
    expect(neutralizeCsvFormula("   =HYPERLINK(\"http://evil\")")).toBe(
      "'   =HYPERLINK(\"http://evil\")"
    );
    expect(neutralizeCsvFormula("\t=1+1")).toBe("'\t=1+1");
    expect(neutralizeCsvFormula("\r+1")).toBe("'\r+1");
    expect(neutralizeCsvFormula("Normal message")).toBe("Normal message");
  });

  it("preserves phone numbers safely as text", () => {
    expect(formatPhoneForCsv("+91 98765-43210")).toBe("'+91 98765-43210");
    expect(formatPhoneForCsv("919876543210")).toBe("'919876543210");
    expect(formatPhoneForCsv("9876543210")).toBe("'9876543210");
    expect(formatPhoneForCsv(null)).toBe("");
  });

  it("includes UTF-8 BOM, exact headers, proper quoting for commas/quotes/newlines, and does not leak earlier UTMs on direct latest enquiry", () => {
    const rows: LeadRow[] = [
      {
        id: "507f1f77bcf86cd799439011",
        serialNumber: 1,
        name: 'Aarav "Ace", Sharma',
        email: "aarav@example.com",
        phone: "+91 98765 43210",
        city: "Bengaluru",
        courseId: "python-core",
        courseLabel: "Python Core",
        matchingEnquiryCount: 2,
        latestEnquiryIsAttributed: true,
        hasAnyAttributedEnquiry: true,
        latestUtm: {
          utm_source: "google",
          utm_medium: "cpc",
          utm_campaign: "python_dec",
          utm_content: "ad_1",
          utm_term: "learn python",
        },
        lastEnquiryAt: "2026-12-19T05:00:00.000Z",
        firstRegistrationAt: "2026-10-01T04:00:00.000Z",
        latestMessage: "Line 1, with comma\n=FORMULA_ATTEMPT",
        latestRoute: "/",
      },
      {
        id: "507f1f77bcf86cd799439012",
        serialNumber: 2,
        name: "Diya Nair",
        email: "diya@example.com",
        phone: "9876500001",
        city: "Mumbai",
        courseId: "python-core",
        courseLabel: "Python Core",
        matchingEnquiryCount: 2,
        latestEnquiryIsAttributed: false,
        hasAnyAttributedEnquiry: true,
        latestUtm: null,
        lastEnquiryAt: "2026-12-19T06:00:00.000Z",
        firstRegistrationAt: "2026-12-18T06:00:00.000Z",
        latestMessage: "  +Direct follow up",
        latestRoute: "/",
      },
    ];

    const csv = buildLeadsCsv(rows);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).not.toContain("507f1f77bcf86cd799439011");

    const withoutBom = csv.slice(1);
    const headerLine = withoutBom.split("\r\n")[0];
    expect(headerLine).toBe(CSV_HEADERS.map((h) => `"${h}"`).join(","));

    // Verify quotes doubled and multiline preserved
    expect(withoutBom).toContain('"Aarav ""Ace"", Sharma"');
    expect(withoutBom).toContain('"Line 1, with comma\n=FORMULA_ATTEMPT"');
    // Verify phone text safety
    expect(withoutBom).toContain('"\'+91 98765 43210"');
    expect(withoutBom).toContain('"\'9876500001"');
    // Verify formula after leading spaces neutralized
    expect(withoutBom).toContain('"\'  +Direct follow up"');
    // Verify direct latest enquiry emits empty UTM fields
    expect(withoutBom).toContain('"","","","","","/"');
  });

  it("builds descriptive filenames from selected range", () => {
    expect(
      buildExportFilename({
        period: "today",
        startLocalDate: "2026-12-19",
        endLocalDate: "2026-12-19",
        startIso: "",
        endIso: "",
        timezone: "Asia/Kolkata",
      })
    ).toBe("lalima-leads-2026-12-19.csv");

    expect(
      buildExportFilename({
        period: "last_7_days",
        startLocalDate: "2026-12-13",
        endLocalDate: "2026-12-19",
        startIso: "",
        endIso: "",
        timezone: "Asia/Kolkata",
      })
    ).toBe("lalima-leads-2026-12-13-to-2026-12-19.csv");
  });
});
