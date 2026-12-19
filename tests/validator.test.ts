import { describe, expect, it } from "vitest";
import {
  ExportRequestSchema,
  isValidObjectIdString,
  LeadDetailRequestSchema,
  LeadsRequestSchema,
  StatsRequestSchema,
} from "@/server/validators/dashboard.validator";
import {
  DatabaseConfigError,
  extractDbNameFromMongoUri,
  resolveMongoConfig,
} from "@/server/config/db";
import { evaluateDashboardAccess } from "@/server/config/auth-guard";

describe("dashboard validators", () => {
  it("accepts valid lead queries with defaults", () => {
    const parsed = LeadsRequestSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.period).toBe("today");
      expect(parsed.data.page).toBe(1);
      expect(parsed.data.limit).toBe(25);
      expect(parsed.data.sort).toBe("latest");
      expect(parsed.data.attribution).toBe("all");
    }
  });

  it("rejects unknown fields, partial numbers, invalid limits, bad dates, and oversized search", () => {
    expect(LeadsRequestSchema.safeParse({ unknownField: "x" }).success).toBe(false);
    expect(LeadsRequestSchema.safeParse({ page: "1abc" }).success).toBe(false);
    expect(LeadsRequestSchema.safeParse({ page: -1 }).success).toBe(false);
    expect(LeadsRequestSchema.safeParse({ page: 0 }).success).toBe(false);
    expect(LeadsRequestSchema.safeParse({ limit: 15 }).success).toBe(false);
    expect(LeadsRequestSchema.safeParse({ limit: "25px" }).success).toBe(false);
    expect(LeadsRequestSchema.safeParse({ sort: "name_asc" }).success).toBe(false);
    expect(LeadsRequestSchema.safeParse({ search: "a".repeat(121) }).success).toBe(false);
    expect(
      StatsRequestSchema.safeParse({
        period: "custom",
        startDate: "2026-12-20",
        endDate: "2026-12-19",
      }).success
    ).toBe(false);
    expect(
      ExportRequestSchema.safeParse({
        period: "custom",
        startDate: "2026-02-30",
        endDate: "2026-03-01",
      }).success
    ).toBe(false);
    expect(
      LeadDetailRequestSchema.safeParse({
        period: "today",
        historyScope: "invalid",
      }).success
    ).toBe(false);
  });

  it("validates 24-hex MongoDB ObjectIds strictly", () => {
    expect(isValidObjectIdString("507f1f77bcf86cd799439011")).toBe(true);
    expect(isValidObjectIdString("not-an-object-id")).toBe(false);
    expect(isValidObjectIdString("507f1f77bcf86cd79943901g")).toBe(false);
    expect(isValidObjectIdString("507f1f77bcf86cd79943901")).toBe(false);
  });
});

describe("MongoDB configuration resolution", () => {
  it("extracts explicit database name from URI path", () => {
    expect(
      extractDbNameFromMongoUri("mongodb+srv://user:pass@cluster.example.net/lalima_preview?w=1")
    ).toBe("lalima_preview");
    expect(extractDbNameFromMongoUri("mongodb://127.0.0.1:27017/test_db")).toBe("test_db");
    expect(
      extractDbNameFromMongoUri("mongodb+srv://user:pass@cluster.example.net/?retryWrites=true")
    ).toBeNull();
  });

  it("supports URI dbName, optional MONGODB_DB_NAME fallback, and rejects mismatches or missing dbName", () => {
    const fromUri = resolveMongoConfig({
      NODE_ENV: "test",
      MONGODB_URI: "mongodb://127.0.0.1:27017/lalima_preview",
    });
    expect(fromUri.dbName).toBe("lalima_preview");
    expect(fromUri.source).toBe("uri");

    const fromEnv = resolveMongoConfig({
      NODE_ENV: "test",
      MONGODB_URI: "mongodb://127.0.0.1:27017/?retryWrites=true",
      MONGODB_DB_NAME: "lalima_preview",
    });
    expect(fromEnv.dbName).toBe("lalima_preview");
    expect(fromEnv.source).toBe("env");

    const matched = resolveMongoConfig({
      NODE_ENV: "test",
      MONGODB_URI: "mongodb://127.0.0.1:27017/lalima_preview",
      MONGODB_DB_NAME: "lalima_preview",
    });
    expect(matched.dbName).toBe("lalima_preview");
    expect(matched.source).toBe("both-matched");

    // Conflict between URI path and MONGODB_DB_NAME must throw
    expect(() =>
      resolveMongoConfig({
        NODE_ENV: "test",
        MONGODB_URI: "mongodb://127.0.0.1:27017/lalima_preview",
        MONGODB_DB_NAME: "lalima_leads",
      })
    ).toThrow(DatabaseConfigError);

    // Neither specifies DB name -> must throw instead of silently guessing
    expect(() =>
      resolveMongoConfig({
        NODE_ENV: "test",
        MONGODB_URI: "mongodb://127.0.0.1:27017/",
      })
    ).toThrow(DatabaseConfigError);

    // Missing URI -> must throw
    expect(() => resolveMongoConfig({ NODE_ENV: "test" })).toThrow(DatabaseConfigError);
  });
});

describe("hosted access protection guard", () => {
  it("allows localhost development and blocks unrestricted Vercel hosting by default", () => {
    const prevVercel = process.env.VERCEL;
    const prevConfirmed = process.env.DASHBOARD_HOSTING_PROTECTION_CONFIRMED;

    try {
      delete process.env.VERCEL;
      delete process.env.DASHBOARD_HOSTING_PROTECTION_CONFIRMED;
      expect(evaluateDashboardAccess("127.0.0.1:3000").allowed).toBe(true);
      expect(evaluateDashboardAccess("localhost:3000").allowed).toBe(true);

      process.env.VERCEL = "1";
      expect(evaluateDashboardAccess("leads.example.com")).toEqual({
        allowed: false,
        reason: "HOSTED_PROTECTION_REQUIRED",
      });

      process.env.DASHBOARD_HOSTING_PROTECTION_CONFIRMED = "true";
      expect(evaluateDashboardAccess("leads.example.com").allowed).toBe(true);
    } finally {
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
      if (prevConfirmed === undefined) delete process.env.DASHBOARD_HOSTING_PROTECTION_CONFIRMED;
      else process.env.DASHBOARD_HOSTING_PROTECTION_CONFIRMED = prevConfirmed;
    }
  });
});
