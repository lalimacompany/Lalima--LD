import "server-only";
import { getReadOnlyDb } from "@/server/config/db";
import { QUERY_LIMITS } from "@/server/config/constants";
import { LeadsRepository } from "@/server/repositories/leads.repository";
import { resolveDateRange } from "@/server/utils/dateRange";
import { buildExportFilename, buildLeadsCsv } from "@/server/utils/csv";
import type {
  ValidatedExportInput,
  ValidatedFiltersOptionsInput,
  ValidatedLeadDetailInput,
  ValidatedLeadsInput,
  ValidatedStatsInput,
} from "@/server/validators/dashboard.validator";
import type {
  DashboardStatsData,
  FilterOptionsData,
  LeadDetailData,
  LeadsListData,
} from "@/lib/types";

export class DashboardService {
  private async getRepository(): Promise<LeadsRepository> {
    const { db } = await getReadOnlyDb();
    return new LeadsRepository(db);
  }

  async getStats(input: ValidatedStatsInput, now?: Date): Promise<DashboardStatsData> {
    const resolvedRange = resolveDateRange(
      { period: input.period, startDate: input.startDate, endDate: input.endDate },
      now
    );
    const repo = await this.getRepository();
    return repo.getStats(
      {
        startUtc: resolvedRange.startUtc,
        endUtc: resolvedRange.endUtc,
        search: input.search,
        city: input.city,
        utm_source: input.utm_source,
        utm_campaign: input.utm_campaign,
        utm_medium: input.utm_medium,
        attribution: input.attribution,
        courseId: input.courseId,
      },
      resolvedRange.meta
    );
  }

  async getLeads(input: ValidatedLeadsInput, now?: Date): Promise<LeadsListData> {
    const resolvedRange = resolveDateRange(
      { period: input.period, startDate: input.startDate, endDate: input.endDate },
      now
    );
    const repo = await this.getRepository();
    return repo.getPaginatedLeads(
      {
        startUtc: resolvedRange.startUtc,
        endUtc: resolvedRange.endUtc,
        search: input.search,
        city: input.city,
        utm_source: input.utm_source,
        utm_campaign: input.utm_campaign,
        utm_medium: input.utm_medium,
        attribution: input.attribution,
        courseId: input.courseId,
      },
      resolvedRange.meta,
      {
        sort: input.sort,
        page: input.page,
        limit: input.limit,
      }
    );
  }

  async getFilterOptions(
    input: ValidatedFiltersOptionsInput,
    now?: Date
  ): Promise<FilterOptionsData> {
    const resolvedRange = resolveDateRange(
      { period: input.period, startDate: input.startDate, endDate: input.endDate },
      now
    );
    const repo = await this.getRepository();
    return repo.getFilterOptions(resolvedRange.startUtc, resolvedRange.endUtc, resolvedRange.meta);
  }

  async getLeadDetail(
    userIdHex: string,
    input: ValidatedLeadDetailInput,
    now?: Date
  ): Promise<LeadDetailData | null> {
    const resolvedRange = resolveDateRange(
      { period: input.period, startDate: input.startDate, endDate: input.endDate },
      now
    );
    const repo = await this.getRepository();
    return repo.getLeadDetail(userIdHex, resolvedRange, {
      historyScope: input.historyScope,
      page: input.page,
      limit: input.limit,
    });
  }

  async exportLeadsCsv(
    input: ValidatedExportInput,
    now?: Date
  ): Promise<{
    csv: string;
    filename: string;
    exportedCount: number;
    totalMatching: number;
    truncated: boolean;
  }> {
    const resolvedRange = resolveDateRange(
      { period: input.period, startDate: input.startDate, endDate: input.endDate },
      now
    );
    const repo = await this.getRepository();
    const { items, totalMatching, truncated } = await repo.getExportLeads(
      {
        startUtc: resolvedRange.startUtc,
        endUtc: resolvedRange.endUtc,
        search: input.search,
        city: input.city,
        utm_source: input.utm_source,
        utm_campaign: input.utm_campaign,
        utm_medium: input.utm_medium,
        attribution: input.attribution,
        courseId: input.courseId,
      },
      {
        sort: input.sort,
        maxRows: QUERY_LIMITS.EXPORT_MAX_ROWS,
      }
    );

    const csv = buildLeadsCsv(items);
    const filename = buildExportFilename(resolvedRange.meta);

    return {
      csv,
      filename,
      exportedCount: items.length,
      totalMatching,
      truncated,
    };
  }
}

export const dashboardService = new DashboardService();
