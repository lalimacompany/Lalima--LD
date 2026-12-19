import "server-only";
import { formatIstDateTime } from "@/lib/formatters";
import type { DateRangeMeta, LeadRow } from "@/lib/types";

export const CSV_HEADERS = [
  "Serial Number",
  "Full Name",
  "Email",
  "Phone",
  "City",
  "Course",
  "Latest Enquiry Message",
  "Matching Enquiry Count",
  "First Registration Date",
  "Last Enquiry Date",
  "UTM Source",
  "UTM Medium",
  "UTM Campaign",
  "UTM Content",
  "UTM Term",
  "Landing Route",
] as const;

const FORMULA_TRIGGER_CHARS = new Set(["=", "+", "-", "@"]);

/**
 * Neutralizes spreadsheet formula injection (OWASP CSV Injection mitigation),
 * including dangerous formula prefixes hidden after leading whitespace, tabs,
 * or carriage returns.
 */
export function neutralizeCsvFormula(value: string): string {
  if (value.length === 0) return value;

  const firstChar = value[0];
  if (firstChar === "\t" || firstChar === "\r" || firstChar === "\n") {
    return `'${value}`;
  }

  const trimmedLeft = value.replace(/^[\s\u00A0\uFEFF]+/, "");
  if (trimmedLeft.length > 0 && FORMULA_TRIGGER_CHARS.has(trimmedLeft[0])) {
    return `'${value}`;
  }

  return value;
}

/**
 * Formats a phone number for CSV so Excel/Sheets treats it as text
 * without evaluating leading '+' as a formula or turning long digit strings
 * into scientific notation.
 */
export function formatPhoneForCsv(phone: string | null | undefined): string {
  if (!phone) return "";
  const trimmed = phone.trim();
  if (!trimmed) return "";

  const neutralized = neutralizeCsvFormula(trimmed);
  if (neutralized !== trimmed) {
    return neutralized;
  }

  // Long pure-digit strings (e.g. 919876543210) get converted to scientific notation by Excel
  if (/^\d{10,}$/.test(trimmed)) {
    return `'${trimmed}`;
  }

  return trimmed;
}

export function escapeCsvCell(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? String(raw) : "";
  }
  const safe = neutralizeCsvFormula(raw);
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

function escapePreformattedCsvText(text: string): string {
  if (!text) return "";
  const escaped = text.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildLeadsCsv(rows: LeadRow[]): string {
  const lines: string[] = [];
  lines.push(CSV_HEADERS.map((h) => escapeCsvCell(h)).join(","));

  for (const row of rows) {
    const utm = row.latestEnquiryIsAttributed ? row.latestUtm : null;
    const cells = [
      escapeCsvCell(row.serialNumber),
      escapeCsvCell(row.name ?? ""),
      escapeCsvCell(row.email ?? ""),
      escapePreformattedCsvText(formatPhoneForCsv(row.phone)),
      escapeCsvCell(row.city ?? ""),
      escapeCsvCell(row.courseLabel ?? row.courseId ?? ""),
      escapeCsvCell(row.latestMessage ?? ""),
      escapeCsvCell(row.matchingEnquiryCount),
      escapeCsvCell(row.firstRegistrationAt ? formatIstDateTime(row.firstRegistrationAt) : ""),
      escapeCsvCell(row.lastEnquiryAt ? formatIstDateTime(row.lastEnquiryAt) : ""),
      escapeCsvCell(utm?.utm_source ?? ""),
      escapeCsvCell(utm?.utm_medium ?? ""),
      escapeCsvCell(utm?.utm_campaign ?? ""),
      escapeCsvCell(utm?.utm_content ?? ""),
      escapeCsvCell(utm?.utm_term ?? ""),
      escapeCsvCell(row.latestRoute ?? ""),
    ];
    lines.push(cells.join(","));
  }

  // UTF-8 BOM for Microsoft Excel compatibility + RFC 4180 CRLF line endings
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function buildExportFilename(range: DateRangeMeta): string {
  const sanitizeDate = (d: string) => d.replace(/[^0-9-]/g, "");
  const start = sanitizeDate(range.startLocalDate);
  const end = sanitizeDate(range.endLocalDate);
  if (start === end) {
    return `lalima-leads-${start}.csv`;
  }
  return `lalima-leads-${start}-to-${end}.csv`;
}
