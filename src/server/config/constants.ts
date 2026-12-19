import "server-only";

export const BUSINESS_TIMEZONE = "Asia/Kolkata";

export const COLLECTIONS = {
  USERS: "users",
  ENQUIRIES: "enquiries",
  UTM_CAMPAIGNS: "utm_campaigns",
} as const;

export const COURSE_LABELS: Record<string, string> = {
  "python-core": "Python Core",
};

export const UTM_FIELDS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  MAX_PAGE: 10000,
  DEFAULT_LIMIT: 25 as const,
  ALLOWED_LIMITS: [10, 25, 50, 100] as const,
  DETAIL_DEFAULT_LIMIT: 20,
  DETAIL_MAX_LIMIT: 50,
} as const;

export const QUERY_LIMITS = {
  EXPORT_MAX_ROWS: 1000,
  FILTER_OPTIONS_MAX: 200,
  SEARCH_MAX_LENGTH: 120,
  FILTER_VALUE_MAX_LENGTH: 200,
  MAX_REQUEST_BODY_BYTES: 16384,
} as const;

export const HTTP_STATUS = {
  OK: 200,
  BAD_REQUEST: 400,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;

export const ERROR_CODES = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  MALFORMED_JSON: "MALFORMED_JSON",
  PAYLOAD_TOO_LARGE: "PAYLOAD_TOO_LARGE",
  UNSUPPORTED_MEDIA_TYPE: "UNSUPPORTED_MEDIA_TYPE",
  METHOD_NOT_ALLOWED: "METHOD_NOT_ALLOWED",
  ACCESS_PROTECTION_REQUIRED: "ACCESS_PROTECTION_REQUIRED",
  NOT_FOUND: "NOT_FOUND",
  CONFIGURATION_ERROR: "CONFIGURATION_ERROR",
  DATABASE_UNAVAILABLE: "DATABASE_UNAVAILABLE",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;

export function resolveCourseLabel(courseId: string | null | undefined): string | null {
  if (!courseId || typeof courseId !== "string") return null;
  const trimmed = courseId.trim();
  if (!trimmed) return null;
  return COURSE_LABELS[trimmed] ?? trimmed;
}
