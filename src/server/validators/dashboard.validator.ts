import "server-only";
import { z } from "zod";
import { PAGINATION, QUERY_LIMITS } from "@/server/config/constants";
import { parseStrictCalendarDate } from "@/server/utils/dateRange";

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const optionalTrimmedString = (maxLength: number, label: string) =>
  z
    .string({ message: `${label} must be a string.` })
    .transform((v) => v.trim())
    .refine((v) => v.length <= maxLength, `${label} must not exceed ${maxLength} characters.`)
    .transform((v) => (v.length === 0 ? undefined : v))
    .optional();

const strictPositiveInt = (min: number, max: number, label: string) =>
  z.preprocess(
    (val) => {
      if (typeof val === "number") return val;
      if (typeof val === "string") {
        const trimmed = val.trim();
        // Reject partial numbers like "1abc", floats like "1.5", or negative strings
        if (/^\d+$/.test(trimmed)) {
          return Number(trimmed);
        }
        return NaN;
      }
      return val;
    },
    z
      .number({ message: `${label} must be a whole number.` })
      .int(`${label} must be a whole number.`)
      .min(min, `${label} must be at least ${min}.`)
      .max(max, `${label} must not exceed ${max}.`)
  );

const strictLimitSchema = z.preprocess(
  (val) => {
    if (typeof val === "number") return val;
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (/^\d+$/.test(trimmed)) {
        return Number(trimmed);
      }
      return NaN;
    }
    return val;
  },
  z
    .number({ message: "Limit must be one of 10, 25, 50, or 100." })
    .int("Limit must be an integer.")
    .refine(
      (n): n is 10 | 25 | 50 | 100 =>
        (PAGINATION.ALLOWED_LIMITS as readonly number[]).includes(n),
      "Limit must be one of 10, 25, 50, or 100."
    )
);

const optionalStrictDate = (label: string) =>
  z
    .string({ message: `${label} must be in YYYY-MM-DD format.` })
    .transform((v) => v.trim())
    .transform((v) => (v.length === 0 ? undefined : v))
    .optional()
    .refine(
      (v) => v === undefined || parseStrictCalendarDate(v) !== null,
      `${label} must be a valid calendar date in YYYY-MM-DD format.`
    );

export const dateRangeBaseFields = {
  period: z.enum(["today", "last_7_days", "custom"]).default("today"),
  startDate: optionalStrictDate("Start date"),
  endDate: optionalStrictDate("End date"),
};

function refineDateRange(
  data: { period: "today" | "last_7_days" | "custom"; startDate?: string; endDate?: string },
  ctx: z.RefinementCtx
) {
  if (data.period === "custom") {
    if (!data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["startDate"],
        message: "Start date is required for a custom range.",
      });
    }
    if (!data.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "End date is required for a custom range.",
      });
    }
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateRange"],
        message: "Start date cannot be later than end date.",
      });
    }
  } else if (data.startDate !== undefined || data.endDate !== undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["dateRange"],
      message: "Custom dates are only allowed when period is 'custom'.",
    });
  }
}

export const dashboardFilterFields = {
  ...dateRangeBaseFields,
  search: optionalTrimmedString(QUERY_LIMITS.SEARCH_MAX_LENGTH, "Search"),
  city: optionalTrimmedString(QUERY_LIMITS.FILTER_VALUE_MAX_LENGTH, "City"),
  utm_source: optionalTrimmedString(QUERY_LIMITS.FILTER_VALUE_MAX_LENGTH, "UTM source"),
  utm_campaign: optionalTrimmedString(QUERY_LIMITS.FILTER_VALUE_MAX_LENGTH, "UTM campaign"),
  utm_medium: optionalTrimmedString(QUERY_LIMITS.FILTER_VALUE_MAX_LENGTH, "UTM medium"),
  attribution: z.enum(["all", "attributed", "direct"]).default("all"),
  courseId: optionalTrimmedString(QUERY_LIMITS.FILTER_VALUE_MAX_LENGTH, "Course"),
};

export const FiltersOptionsRequestSchema = z
  .object(dateRangeBaseFields)
  .strict()
  .superRefine(refineDateRange);

export const StatsRequestSchema = z
  .object(dashboardFilterFields)
  .strict()
  .superRefine(refineDateRange);

export const LeadsRequestSchema = z
  .object({
    ...dashboardFilterFields,
    sort: z.enum(["latest", "oldest"]).default("latest"),
    page: strictPositiveInt(1, PAGINATION.MAX_PAGE, "Page").default(PAGINATION.DEFAULT_PAGE),
    limit: strictLimitSchema.default(PAGINATION.DEFAULT_LIMIT),
  })
  .strict()
  .superRefine(refineDateRange);

export const ExportRequestSchema = z
  .object({
    ...dashboardFilterFields,
    sort: z.enum(["latest", "oldest"]).default("latest"),
  })
  .strict()
  .superRefine(refineDateRange);

export const LeadDetailRequestSchema = z
  .object({
    ...dateRangeBaseFields,
    historyScope: z.enum(["matching", "all"]).default("matching"),
    page: strictPositiveInt(1, PAGINATION.MAX_PAGE, "Page").default(PAGINATION.DEFAULT_PAGE),
    limit: strictPositiveInt(1, PAGINATION.DETAIL_MAX_LIMIT, "Limit").default(
      PAGINATION.DETAIL_DEFAULT_LIMIT
    ),
  })
  .strict()
  .superRefine(refineDateRange);

export type ValidatedFiltersOptionsInput = z.infer<typeof FiltersOptionsRequestSchema>;
export type ValidatedStatsInput = z.infer<typeof StatsRequestSchema>;
export type ValidatedLeadsInput = z.infer<typeof LeadsRequestSchema>;
export type ValidatedExportInput = z.infer<typeof ExportRequestSchema>;
export type ValidatedLeadDetailInput = z.infer<typeof LeadDetailRequestSchema>;

export function isValidObjectIdString(id: string): boolean {
  return typeof id === "string" && OBJECT_ID_REGEX.test(id);
}

export function formatZodErrors(error: z.ZodError): {
  message: string;
  details: Record<string, string[]>;
} {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "request";
    if (!details[key]) {
      details[key] = [];
    }
    details[key].push(issue.message);
  }
  const firstMessage = error.issues[0]?.message ?? "Invalid request parameters.";
  return { message: firstMessage, details };
}
