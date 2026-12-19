export const BUSINESS_TIMEZONE = "Asia/Kolkata";
export const EM_DASH = "—";

const istDateTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: BUSINESS_TIMEZONE,
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

const istDateOnlyFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: BUSINESS_TIMEZONE,
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const istTimeOnlyFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: BUSINESS_TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});

export function formatIstDateTime(isoOrDate: string | Date | null | undefined): string {
  if (!isoOrDate) return EM_DASH;
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return EM_DASH;
  return `${istDateTimeFormatter.format(date)} IST`;
}

export function formatIstDate(isoOrDate: string | Date | null | undefined): string {
  if (!isoOrDate) return EM_DASH;
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return EM_DASH;
  return istDateOnlyFormatter.format(date);
}

export function formatIstClock(date: Date | null | undefined): string {
  if (!date || Number.isNaN(date.getTime())) return "Not updated yet";
  return `${istTimeOnlyFormatter.format(date)} IST`;
}

export function formatValueOrDash(value: string | null | undefined): string {
  if (typeof value !== "string") return EM_DASH;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : EM_DASH;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

export function formatCourseLabel(courseId: string | null | undefined): string {
  if (!courseId || !courseId.trim()) return EM_DASH;
  const normalized = courseId.trim();
  if (normalized === "python-core") return "Python Core";
  return normalized;
}
