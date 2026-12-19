import "server-only";
import { Db, ObjectId } from "mongodb";
import { COLLECTIONS, resolveCourseLabel } from "@/server/config/constants";
import {
  buildFilterOptionsPipeline,
  buildPaginatedLeadsPipeline,
  buildStatsPipeline,
  safeTrimmedStringExpr,
  SharedPipelineFilters,
} from "@/server/utils/aggregation";
import type {
  CourseOption,
  DateRangeMeta,
  EnquiryHistoryItem,
  FilterOptionsData,
  HistoryScope,
  LeadDetailData,
  LeadRow,
  LeadsListData,
  LeadSortOrder,
  DashboardStatsData,
  UtmDetails,
} from "@/lib/types";

interface RawGroupedLeadDoc {
  _id: ObjectId;
  matchingEnquiryCount: number;
  hasAnyAttributedEnquiry: number;
  lastEnquiryAt: Date | null;
  firstRegistrationAt: Date | null;
  latestName: string | null;
  latestEmail: string | null;
  latestPhone: string | null;
  latestCity: string | null;
  latestCourseId: string | null;
  latestMessage: string | null;
  latestRoute: string | null;
  latestEnquiryIsAttributed: boolean;
  latestUtmSource: string | null;
  latestUtmMedium: string | null;
  latestUtmCampaign: string | null;
  latestUtmContent: string | null;
  latestUtmTerm: string | null;
}

function toIsoOrNull(val: unknown): string | null {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString();
  }
  return null;
}

function toTrimmedOrNull(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function buildUtmOrNull(doc: {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
}): UtmDetails | null {
  if (
    !doc.utm_source &&
    !doc.utm_medium &&
    !doc.utm_campaign &&
    !doc.utm_content &&
    !doc.utm_term
  ) {
    return null;
  }
  return doc;
}

function mapGroupedLeadRow(doc: RawGroupedLeadDoc, serialNumber: number): LeadRow {
  const latestUtm = doc.latestEnquiryIsAttributed
    ? buildUtmOrNull({
        utm_source: doc.latestUtmSource,
        utm_medium: doc.latestUtmMedium,
        utm_campaign: doc.latestUtmCampaign,
        utm_content: doc.latestUtmContent,
        utm_term: doc.latestUtmTerm,
      })
    : null;

  return {
    id: doc._id.toHexString(),
    serialNumber,
    name: doc.latestName,
    email: doc.latestEmail,
    phone: doc.latestPhone,
    city: doc.latestCity,
    courseId: doc.latestCourseId,
    courseLabel: resolveCourseLabel(doc.latestCourseId),
    matchingEnquiryCount: doc.matchingEnquiryCount,
    latestEnquiryIsAttributed: Boolean(doc.latestEnquiryIsAttributed),
    hasAnyAttributedEnquiry: doc.hasAnyAttributedEnquiry === 1,
    latestUtm,
    lastEnquiryAt: toIsoOrNull(doc.lastEnquiryAt),
    firstRegistrationAt: toIsoOrNull(doc.firstRegistrationAt),
    latestMessage: doc.latestMessage,
    latestRoute: doc.latestRoute,
  };
}

export class LeadsRepository {
  constructor(private readonly db: Db) {}

  async getStats(filters: SharedPipelineFilters, rangeMeta: DateRangeMeta): Promise<DashboardStatsData> {
    const pipeline = buildStatsPipeline(filters);
    const [result] = await this.db
      .collection(COLLECTIONS.ENQUIRIES)
      .aggregate<{
        summary: Array<{
          uniqueLeads: number;
          totalEnquiries: number;
          attributedLeads: number;
          directLeads: number;
        }>;
        topSource: Array<{ _id: string; count: number }>;
      }>(pipeline)
      .toArray();

    const summary = result?.summary?.[0];
    const top = result?.topSource?.[0];

    return {
      uniqueLeads: summary?.uniqueLeads ?? 0,
      totalEnquiries: summary?.totalEnquiries ?? 0,
      attributedLeads: summary?.attributedLeads ?? 0,
      directLeads: summary?.directLeads ?? 0,
      topSource: top ? { source: top._id, count: top.count } : null,
      range: rangeMeta,
    };
  }

  async getPaginatedLeads(
    filters: SharedPipelineFilters,
    rangeMeta: DateRangeMeta,
    options: { sort: LeadSortOrder; page: number; limit: number }
  ): Promise<LeadsListData> {
    const skip = (options.page - 1) * options.limit;
    const pipeline = buildPaginatedLeadsPipeline(filters, {
      sort: options.sort,
      skip,
      limit: options.limit,
    });

    const [result] = await this.db
      .collection(COLLECTIONS.ENQUIRIES)
      .aggregate<{
        total: Array<{ count: number }>;
        items: RawGroupedLeadDoc[];
      }>(pipeline)
      .toArray();

    const totalItems = result?.total?.[0]?.count ?? 0;
    const rawItems = result?.items ?? [];
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / options.limit);

    const items = rawItems.map((doc, idx) => mapGroupedLeadRow(doc, skip + idx + 1));
    const startRow = items.length === 0 ? 0 : skip + 1;
    const endRow = items.length === 0 ? 0 : skip + items.length;

    return {
      items,
      pagination: {
        page: options.page,
        limit: options.limit,
        totalItems,
        totalPages,
        startRow,
        endRow,
      },
      range: rangeMeta,
    };
  }

  async getExportLeads(
    filters: SharedPipelineFilters,
    options: { sort: LeadSortOrder; maxRows: number }
  ): Promise<{ items: LeadRow[]; totalMatching: number; truncated: boolean }> {
    const pipeline = buildPaginatedLeadsPipeline(filters, {
      sort: options.sort,
      skip: 0,
      limit: options.maxRows,
    });

    const [result] = await this.db
      .collection(COLLECTIONS.ENQUIRIES)
      .aggregate<{
        total: Array<{ count: number }>;
        items: RawGroupedLeadDoc[];
      }>(pipeline)
      .toArray();

    const totalMatching = result?.total?.[0]?.count ?? 0;
    const rawItems = result?.items ?? [];
    const items = rawItems.map((doc, idx) => mapGroupedLeadRow(doc, idx + 1));

    return {
      items,
      totalMatching,
      truncated: totalMatching > options.maxRows,
    };
  }

  async getFilterOptions(startUtc: Date, endUtc: Date, rangeMeta: DateRangeMeta): Promise<FilterOptionsData> {
    const pipeline = buildFilterOptionsPipeline(startUtc, endUtc);
    const [result] = await this.db
      .collection(COLLECTIONS.ENQUIRIES)
      .aggregate<{
        cities: Array<{ _id: string }>;
        utmSources: Array<{ _id: string }>;
        utmCampaigns: Array<{ _id: string }>;
        utmMediums: Array<{ _id: string }>;
        courses: Array<{ _id: string }>;
      }>(pipeline)
      .toArray();

    const courses: CourseOption[] = (result?.courses ?? []).map((entry) => ({
      id: entry._id,
      label: resolveCourseLabel(entry._id) ?? entry._id,
    }));

    return {
      cities: (result?.cities ?? []).map((e) => e._id),
      utmSources: (result?.utmSources ?? []).map((e) => e._id),
      utmCampaigns: (result?.utmCampaigns ?? []).map((e) => e._id),
      utmMediums: (result?.utmMediums ?? []).map((e) => e._id),
      courses,
      range: rangeMeta,
    };
  }

  async getLeadDetail(
    userIdHex: string,
    range: { startUtc: Date; endUtc: Date; meta: DateRangeMeta },
    options: { historyScope: HistoryScope; page: number; limit: number }
  ): Promise<LeadDetailData | null> {
    const userId = new ObjectId(userIdHex);

    const [userDoc, totalAllTimeEnquiries, matchingSummaryDocs] = await Promise.all([
      this.db.collection(COLLECTIONS.USERS).findOne(
        { _id: userId },
        {
          projection: {
            _id: 1,
            name: 1,
            email: 1,
            phone: 1,
            city: 1,
            createdAt: 1,
          },
        }
      ),
      this.db.collection(COLLECTIONS.ENQUIRIES).countDocuments({ userId }),
      this.db
        .collection(COLLECTIONS.ENQUIRIES)
        .aggregate<{
          matchingEnquiryCount: number;
          hasAnyAttributedEnquiry: number;
          latestCreatedAt: Date | null;
          latestName: string | null;
          latestEmail: string | null;
          latestPhone: string | null;
          latestCity: string | null;
          latestCourseId: string | null;
          latestMessage: string | null;
          latestRoute: string | null;
        }>([
          {
            $match: {
              userId,
              createdAt: { $gte: range.startUtc, $lt: range.endUtc },
            },
          },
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
          {
            $addFields: {
              campaignDoc: { $arrayElemAt: ["$campaignDocs", 0] },
            },
          },
          {
            $addFields: {
              hasAttribution: {
                $or: [
                  { $ne: [safeTrimmedStringExpr("$campaignDoc.utm_source"), null] },
                  { $ne: [safeTrimmedStringExpr("$campaignDoc.utm_medium"), null] },
                  { $ne: [safeTrimmedStringExpr("$campaignDoc.utm_campaign"), null] },
                  { $ne: [safeTrimmedStringExpr("$campaignDoc.utm_content"), null] },
                  { $ne: [safeTrimmedStringExpr("$campaignDoc.utm_term"), null] },
                ],
              },
            },
          },
          { $sort: { createdAt: -1, _id: -1 } },
          {
            $group: {
              _id: "$userId",
              matchingEnquiryCount: { $sum: 1 },
              hasAnyAttributedEnquiry: { $max: { $cond: ["$hasAttribution", 1, 0] } },
              latestCreatedAt: { $first: "$createdAt" },
              latestName: { $first: safeTrimmedStringExpr("$nameSnapshot") },
              latestEmail: { $first: safeTrimmedStringExpr("$emailSnapshot") },
              latestPhone: { $first: safeTrimmedStringExpr("$phoneSnapshot") },
              latestCity: { $first: safeTrimmedStringExpr("$city") },
              latestCourseId: { $first: safeTrimmedStringExpr("$courseId") },
              latestMessage: { $first: safeTrimmedStringExpr("$message") },
              latestRoute: { $first: safeTrimmedStringExpr("$route") },
            },
          },
        ])
        .toArray(),
    ]);

    if (!userDoc && totalAllTimeEnquiries === 0) {
      return null;
    }

    const scopeMatch =
      options.historyScope === "matching"
        ? { userId, createdAt: { $gte: range.startUtc, $lt: range.endUtc } }
        : { userId };

    const skip = (options.page - 1) * options.limit;

    const [historyResult] = await this.db
      .collection(COLLECTIONS.ENQUIRIES)
      .aggregate<{
        total: Array<{ count: number }>;
        items: Array<{
          _id: ObjectId;
          createdAt: Date | null;
          nameSnapshot: string | null;
          emailSnapshot: string | null;
          phoneSnapshot: string | null;
          city: string | null;
          courseId: string | null;
          message: string | null;
          route: string | null;
          utmSource: string | null;
          utmMedium: string | null;
          utmCampaign: string | null;
          utmContent: string | null;
          utmTerm: string | null;
        }>;
      }>([
        { $match: scopeMatch },
        {
          $facet: {
            total: [{ $count: "count" }],
            items: [
              { $sort: { createdAt: -1, _id: -1 } },
              { $skip: skip },
              { $limit: options.limit },
              {
                $project: {
                  _id: 1,
                  userId: 1,
                  createdAt: 1,
                  nameSnapshot: 1,
                  emailSnapshot: 1,
                  phoneSnapshot: 1,
                  city: 1,
                  courseId: 1,
                  message: 1,
                  route: 1,
                },
              },
              {
                $lookup: {
                  from: COLLECTIONS.UTM_CAMPAIGNS,
                  let: { enqId: "$_id", uId: "$userId" },
                  pipeline: [
                    {
                      $match: {
                        $expr: {
                          $and: [
                            { $eq: ["$enquiryId", "$$enqId"] },
                            { $eq: ["$userId", "$$uId"] },
                          ],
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
              {
                $addFields: {
                  campaignDoc: { $arrayElemAt: ["$campaignDocs", 0] },
                },
              },
              {
                $project: {
                  _id: 1,
                  createdAt: 1,
                  nameSnapshot: safeTrimmedStringExpr("$nameSnapshot"),
                  emailSnapshot: safeTrimmedStringExpr("$emailSnapshot"),
                  phoneSnapshot: safeTrimmedStringExpr("$phoneSnapshot"),
                  city: safeTrimmedStringExpr("$city"),
                  courseId: safeTrimmedStringExpr("$courseId"),
                  message: safeTrimmedStringExpr("$message"),
                  route: safeTrimmedStringExpr("$route"),
                  utmSource: safeTrimmedStringExpr("$campaignDoc.utm_source"),
                  utmMedium: safeTrimmedStringExpr("$campaignDoc.utm_medium"),
                  utmCampaign: safeTrimmedStringExpr("$campaignDoc.utm_campaign"),
                  utmContent: safeTrimmedStringExpr("$campaignDoc.utm_content"),
                  utmTerm: safeTrimmedStringExpr("$campaignDoc.utm_term"),
                },
              },
            ],
          },
        },
      ])
      .toArray();

    const matchingSummary = matchingSummaryDocs[0];
    const totalItems = historyResult?.total?.[0]?.count ?? 0;
    const rawItems = historyResult?.items ?? [];
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / options.limit);

    const enquiries: EnquiryHistoryItem[] = rawItems.map((item) => {
      const utm = buildUtmOrNull({
        utm_source: item.utmSource,
        utm_medium: item.utmMedium,
        utm_campaign: item.utmCampaign,
        utm_content: item.utmContent,
        utm_term: item.utmTerm,
      });

      return {
        id: item._id.toHexString(),
        createdAt: toIsoOrNull(item.createdAt),
        nameSnapshot: item.nameSnapshot,
        emailSnapshot: item.emailSnapshot,
        phoneSnapshot: item.phoneSnapshot,
        city: item.city,
        courseId: item.courseId,
        courseLabel: resolveCourseLabel(item.courseId),
        message: item.message,
        route: item.route,
        isAttributed: utm !== null,
        utm,
      };
    });

    const latestFallback = enquiries[0];

    return {
      lead: {
        id: userIdHex,
        name:
          matchingSummary?.latestName ??
          toTrimmedOrNull(userDoc?.name) ??
          latestFallback?.nameSnapshot ??
          null,
        email:
          matchingSummary?.latestEmail ??
          toTrimmedOrNull(userDoc?.email) ??
          latestFallback?.emailSnapshot ??
          null,
        phone:
          matchingSummary?.latestPhone ??
          toTrimmedOrNull(userDoc?.phone) ??
          latestFallback?.phoneSnapshot ??
          null,
        city:
          matchingSummary?.latestCity ??
          toTrimmedOrNull(userDoc?.city) ??
          latestFallback?.city ??
          null,
        firstRegistrationAt: toIsoOrNull(userDoc?.createdAt),
        latestMatchingEnquiryAt: toIsoOrNull(matchingSummary?.latestCreatedAt),
        latestCourseId: matchingSummary?.latestCourseId ?? latestFallback?.courseId ?? null,
        latestCourseLabel: resolveCourseLabel(
          matchingSummary?.latestCourseId ?? latestFallback?.courseId ?? null
        ),
        latestMessage: matchingSummary?.latestMessage ?? latestFallback?.message ?? null,
        latestRoute: matchingSummary?.latestRoute ?? latestFallback?.route ?? null,
        matchingEnquiryCount: matchingSummary?.matchingEnquiryCount ?? 0,
        totalAllTimeEnquiries,
        hasAnyAttributedEnquiry: matchingSummary?.hasAnyAttributedEnquiry === 1,
      },
      enquiries,
      pagination: {
        page: options.page,
        limit: options.limit,
        totalItems,
        totalPages,
        startRow: enquiries.length === 0 ? 0 : skip + 1,
        endRow: enquiries.length === 0 ? 0 : skip + enquiries.length,
      },
      historyScope: options.historyScope,
      range: range.meta,
    };
  }
}
