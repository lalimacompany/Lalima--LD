import "server-only";
import type { Document } from "mongodb";
import { COLLECTIONS, QUERY_LIMITS } from "@/server/config/constants";
import type { AttributionFilter, LeadSortOrder } from "@/lib/types";

export interface SharedPipelineFilters {
  startUtc: Date;
  endUtc: Date;
  search?: string;
  city?: string;
  utm_source?: string;
  utm_campaign?: string;
  utm_medium?: string;
  attribution: AttributionFilter;
  courseId?: string;
}

/**
 * Escapes all RegExp metacharacters so user search input can never trigger
 * regex injection or unintended pattern matching.
 */
export function escapeRegexLiteral(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Safely trims a field ONLY if its BSON type is strictly "string".
 * Returns null for missing, null, whitespace-only, or malformed non-string types
 * without stringifying non-string values.
 */
export function safeTrimmedStringExpr(fieldPath: string): Document {
  return {
    $let: {
      vars: {
        trimmed: {
          $cond: [
            { $eq: [{ $type: fieldPath }, "string"] },
            { $trim: { input: fieldPath } },
            "",
          ],
        },
      },
      in: {
        $cond: [{ $gt: [{ $strLenCP: "$$trimmed" }, 0] }, "$$trimmed", null],
      },
    },
  };
}

/**
 * Shared enquiry-level stages used by stats, leads table, filters, and CSV export:
 * 1. Match enquiries within [startUtc, endUtc)
 * 2. Join utm_campaigns strictly by BOTH enquiryId and userId ($limit: 1, preserving direct enquiries)
 * 3. Join canonical users record ($limit: 1) for fallback contact info and firstRegistrationAt
 * 4. Normalize string fields with strict BSON type checks before $trim
 * 5. Apply enquiry-level filters (courseId, city, utm_*, search)
 */
export function buildMatchedEnquiriesPipeline(
  filters: Omit<SharedPipelineFilters, "attribution">
): Document[] {
  const baseMatch: Document = {
    createdAt: {
      $gte: filters.startUtc,
      $lt: filters.endUtc,
    },
    userId: { $type: "objectId" },
  };

  const stages: Document[] = [
    { $match: baseMatch },
    // Project only required enquiry fields (never pull idempotencyKey or requestFingerprint)
    {
      $project: {
        _id: 1,
        userId: 1,
        courseId: 1,
        nameSnapshot: 1,
        emailSnapshot: 1,
        phoneSnapshot: 1,
        city: 1,
        message: 1,
        route: 1,
        createdAt: 1,
      },
    },
    // Join campaign strictly on enquiryId + userId (1:0..1, never multiplies rows, preserves direct)
    {
      $lookup: {
        from: COLLECTIONS.UTM_CAMPAIGNS,
        let: { enqId: "$_id", uId: "$userId" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [{ $eq: ["$enquiryId", "$$enqId"] }, { $eq: ["$userId", "$$uId"] }],
              },
            },
          },
          { $limit: 1 },
          {
            $project: {
              _id: 0,
              utm_source: 1,
              utm_medium: 1,
              utm_campaign: 1,
              utm_content: 1,
              utm_term: 1,
            },
          },
        ],
        as: "campaignDocs",
      },
    },
    // Join canonical user for firstRegistrationAt & missing-snapshot fallbacks
    {
      $lookup: {
        from: COLLECTIONS.USERS,
        let: { uId: "$userId" },
        pipeline: [
          { $match: { $expr: { $eq: ["$_id", "$$uId"] } } },
          { $limit: 1 },
          {
            $project: {
              _id: 0,
              name: 1,
              email: 1,
              phone: 1,
              city: 1,
              createdAt: 1,
            },
          },
        ],
        as: "userDocs",
      },
    },
    {
      $addFields: {
        campaignDoc: { $arrayElemAt: ["$campaignDocs", 0] },
        userDoc: { $arrayElemAt: ["$userDocs", 0] },
      },
    },
    {
      $addFields: {
        effectiveName: {
          $ifNull: [safeTrimmedStringExpr("$nameSnapshot"), safeTrimmedStringExpr("$userDoc.name")],
        },
        effectiveEmail: {
          $ifNull: [
            safeTrimmedStringExpr("$emailSnapshot"),
            safeTrimmedStringExpr("$userDoc.email"),
          ],
        },
        effectivePhone: {
          $ifNull: [
            safeTrimmedStringExpr("$phoneSnapshot"),
            safeTrimmedStringExpr("$userDoc.phone"),
          ],
        },
        effectiveCity: {
          $ifNull: [safeTrimmedStringExpr("$city"), safeTrimmedStringExpr("$userDoc.city")],
        },
        courseIdNorm: safeTrimmedStringExpr("$courseId"),
        messageNorm: safeTrimmedStringExpr("$message"),
        routeNorm: safeTrimmedStringExpr("$route"),
        firstRegistrationAt: {
          $cond: [
            { $eq: [{ $type: "$userDoc.createdAt" }, "date"] },
            "$userDoc.createdAt",
            "$createdAt",
          ],
        },
        utmSourceNorm: safeTrimmedStringExpr("$campaignDoc.utm_source"),
        utmMediumNorm: safeTrimmedStringExpr("$campaignDoc.utm_medium"),
        utmCampaignNorm: safeTrimmedStringExpr("$campaignDoc.utm_campaign"),
        utmContentNorm: safeTrimmedStringExpr("$campaignDoc.utm_content"),
        utmTermNorm: safeTrimmedStringExpr("$campaignDoc.utm_term"),
      },
    },
    {
      $addFields: {
        hasAttribution: {
          $or: [
            { $ne: ["$utmSourceNorm", null] },
            { $ne: ["$utmMediumNorm", null] },
            { $ne: ["$utmCampaignNorm", null] },
            { $ne: ["$utmContentNorm", null] },
            { $ne: ["$utmTermNorm", null] },
          ],
        },
        phoneDigits: {
          $cond: [
            { $eq: [{ $type: "$effectivePhone" }, "string"] },
            {
              $reduce: {
                input: { $regexFindAll: { input: "$effectivePhone", regex: "[0-9]" } },
                initialValue: "",
                in: { $concat: ["$$value", "$$this.match"] },
              },
            },
            "",
          ],
        },
      },
    },
    {
      $project: {
        campaignDocs: 0,
        userDocs: 0,
        campaignDoc: 0,
        userDoc: 0,
      },
    },
  ];

  // Enquiry-level filter conditions
  const postFilter: Document = {};

  if (filters.city) {
    postFilter.effectiveCity = filters.city;
  }
  if (filters.utm_source) {
    postFilter.utmSourceNorm = filters.utm_source;
  }
  if (filters.utm_campaign) {
    postFilter.utmCampaignNorm = filters.utm_campaign;
  }
  if (filters.utm_medium) {
    postFilter.utmMediumNorm = filters.utm_medium;
  }
  if (filters.courseId) {
    postFilter.courseIdNorm = filters.courseId;
  }

  if (filters.search) {
    const escaped = escapeRegexLiteral(filters.search);
    const searchOr: Document[] = [
      { effectiveName: { $regex: escaped, $options: "i" } },
      { effectiveEmail: { $regex: escaped, $options: "i" } },
      { effectivePhone: { $regex: escaped, $options: "i" } },
      { effectiveCity: { $regex: escaped, $options: "i" } },
    ];

    const digitsOnly = filters.search.replace(/\D/g, "");
    if (digitsOnly.length >= 3) {
      searchOr.push({ phoneDigits: { $regex: escapeRegexLiteral(digitsOnly) } });
    }

    postFilter.$or = searchOr;
  }

  if (Object.keys(postFilter).length > 0) {
    stages.push({ $match: postFilter });
  }

  return stages;
}

/**
 * Groups filtered enquiries into one row per unique userId,
 * preserving latest matching enquiry details, exact count, and user-level attribution flag.
 * Uses zero unbounded arrays.
 */
export function buildGroupedUsersStages(attribution: AttributionFilter): Document[] {
  const stages: Document[] = [
    // Deterministic sort so $first always picks the latest matching enquiry
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $group: {
        _id: "$userId",
        matchingEnquiryCount: { $sum: 1 },
        hasAnyAttributedEnquiry: {
          $max: { $cond: ["$hasAttribution", 1, 0] },
        },
        lastEnquiryAt: { $first: "$createdAt" },
        firstRegistrationAt: { $first: "$firstRegistrationAt" },
        latestName: { $first: "$effectiveName" },
        latestEmail: { $first: "$effectiveEmail" },
        latestPhone: { $first: "$effectivePhone" },
        latestCity: { $first: "$effectiveCity" },
        latestCourseId: { $first: "$courseIdNorm" },
        latestMessage: { $first: "$messageNorm" },
        latestRoute: { $first: "$routeNorm" },
        latestEnquiryIsAttributed: { $first: "$hasAttribution" },
        latestUtmSource: { $first: "$utmSourceNorm" },
        latestUtmMedium: { $first: "$utmMediumNorm" },
        latestUtmCampaign: { $first: "$utmCampaignNorm" },
        latestUtmContent: { $first: "$utmContentNorm" },
        latestUtmTerm: { $first: "$utmTermNorm" },
      },
    },
  ];

  if (attribution === "attributed") {
    stages.push({ $match: { hasAnyAttributedEnquiry: 1 } });
  } else if (attribution === "direct") {
    stages.push({ $match: { hasAnyAttributedEnquiry: 0 } });
  }

  return stages;
}

/**
 * Builds the single-query stats pipeline (no unbounded $push arrays).
 * Top Source counts ALL matching enquiries across the filtered user set:
 * - attribution "all" or "attributed": any enquiry with non-empty utmSourceNorm necessarily
 *   belongs to an attributed user, so counting non-null utmSourceNorm on matched enquiries
 *   is exact without array materialization.
 * - attribution "direct": filtered users have zero attributed enquiries, so topSource is empty.
 */
export function buildStatsPipeline(filters: SharedPipelineFilters): Document[] {
  const base = buildMatchedEnquiriesPipeline(filters);

  const userSummaryBranch: Document[] = [
    {
      $group: {
        _id: "$userId",
        matchingEnquiryCount: { $sum: 1 },
        hasAnyAttributed: { $max: { $cond: ["$hasAttribution", 1, 0] } },
      },
    },
    ...(filters.attribution === "attributed"
      ? [{ $match: { hasAnyAttributed: 1 } }]
      : filters.attribution === "direct"
        ? [{ $match: { hasAnyAttributed: 0 } }]
        : []),
    {
      $group: {
        _id: null,
        uniqueLeads: { $sum: 1 },
        totalEnquiries: { $sum: "$matchingEnquiryCount" },
        attributedLeads: { $sum: "$hasAnyAttributed" },
        directLeads: { $sum: { $subtract: [1, "$hasAnyAttributed"] } },
      },
    },
  ];

  const facetStages: Document = {
    summary: userSummaryBranch,
  };

  if (filters.attribution !== "direct") {
    facetStages.topSource = [
      { $match: { utmSourceNorm: { $ne: null } } },
      {
        $group: {
          _id: "$utmSourceNorm",
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 1 },
    ];
  }

  return [...base, { $facet: facetStages }];
}

export function buildPaginatedLeadsPipeline(
  filters: SharedPipelineFilters,
  options: { sort: LeadSortOrder; skip: number; limit: number }
): Document[] {
  const sortDirection = options.sort === "oldest" ? 1 : -1;
  const sortStage: Document = {
    $sort: {
      lastEnquiryAt: sortDirection,
      _id: sortDirection,
    },
  };

  return [
    ...buildMatchedEnquiriesPipeline(filters),
    ...buildGroupedUsersStages(filters.attribution),
    {
      $facet: {
        total: [{ $count: "count" }],
        items: [sortStage, { $skip: options.skip }, { $limit: options.limit }],
      },
    },
  ];
}

export function buildFilterOptionsPipeline(startUtc: Date, endUtc: Date): Document[] {
  const maxOptions = QUERY_LIMITS.FILTER_OPTIONS_MAX;
  const distinctFacet = (field: string): Document[] => [
    { $match: { [field]: { $ne: null } } },
    { $group: { _id: `$${field}` } },
    { $sort: { _id: 1 } },
    { $limit: maxOptions },
  ];

  return [
    ...buildMatchedEnquiriesPipeline({ startUtc, endUtc }),
    {
      $facet: {
        cities: distinctFacet("effectiveCity"),
        utmSources: distinctFacet("utmSourceNorm"),
        utmCampaigns: distinctFacet("utmCampaignNorm"),
        utmMediums: distinctFacet("utmMediumNorm"),
        courses: distinctFacet("courseIdNorm"),
      },
    },
  ];
}
