import type {
  ApiResponseEnvelope,
  DashboardFilterParams,
  DashboardStatsData,
  FilterOptionsData,
  LeadDetailData,
  LeadDetailQueryParams,
  LeadsListData,
  LeadsQueryParams,
  LeadSortOrder,
} from "@/lib/types";

export class DashboardApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly isTimeout = false
  ) {
    super(message);
    this.name = "DashboardApiError";
  }
}

const DEFAULT_TIMEOUT_MS = 20000;

function compactPayload<T extends object>(input: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    if (typeof value === "string" && value.trim().length === 0) continue;
    out[key] = value;
  }
  return out;
}

async function postJson<T>(
  url: string,
  payload: object,
  signal?: AbortSignal,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      throw new DOMException("Aborted", "AbortError");
    }
    signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(compactPayload(payload)),
      signal: controller.signal,
      cache: "no-store",
    });

    let parsed: ApiResponseEnvelope<T> | null = null;
    try {
      parsed = (await response.json()) as ApiResponseEnvelope<T>;
    } catch {
      parsed = null;
    }

    if (!response.ok || !parsed || !parsed.ok) {
      const code = parsed && !parsed.ok ? parsed.error.code : "HTTP_ERROR";
      const message =
        parsed && !parsed.ok
          ? parsed.error.message
          : "Unable to load dashboard data. Please try again.";
      throw new DashboardApiError(message, response.status, code);
    }

    return parsed.data;
  } catch (err) {
    if (timedOut) {
      throw new DashboardApiError(
        "The request timed out. Please check your connection and try again.",
        408,
        "NETWORK_TIMEOUT",
        true
      );
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    if (err instanceof DashboardApiError) {
      throw err;
    }
    throw new DashboardApiError(
      "Network error while reaching the server. Please try again.",
      0,
      "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timer);
    if (signal) {
      signal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export function fetchDashboardStats(
  filters: DashboardFilterParams,
  signal?: AbortSignal
): Promise<DashboardStatsData> {
  return postJson<DashboardStatsData>("/api/dashboard/stats", filters, signal);
}

export function fetchDashboardLeads(
  params: LeadsQueryParams,
  signal?: AbortSignal
): Promise<LeadsListData> {
  return postJson<LeadsListData>("/api/dashboard/leads", params, signal);
}

export function fetchDashboardFilterOptions(
  params: Pick<DashboardFilterParams, "period" | "startDate" | "endDate">,
  signal?: AbortSignal
): Promise<FilterOptionsData> {
  return postJson<FilterOptionsData>("/api/dashboard/filters", params, signal);
}

export function fetchLeadDetail(
  leadId: string,
  params: LeadDetailQueryParams,
  signal?: AbortSignal
): Promise<LeadDetailData> {
  return postJson<LeadDetailData>(
    `/api/dashboard/leads/${encodeURIComponent(leadId)}`,
    params,
    signal
  );
}

export interface CsvExportResult {
  blob: Blob;
  filename: string;
  exportedCount: number;
  totalMatching: number;
  truncated: boolean;
  limit: number;
}

export async function downloadLeadsCsv(
  params: DashboardFilterParams & { sort: LeadSortOrder },
  signal?: AbortSignal,
  timeoutMs = 25000
): Promise<CsvExportResult> {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      throw new DOMException("Aborted", "AbortError");
    }
    signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const response = await fetch("/api/dashboard/export", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/csv, application/json",
      },
      body: JSON.stringify(compactPayload(params)),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      let message = "Unable to export CSV right now. Please try again.";
      let code = "EXPORT_FAILED";
      try {
        const parsed = (await response.json()) as ApiResponseEnvelope<never>;
        if (parsed && !parsed.ok) {
          message = parsed.error.message;
          code = parsed.error.code;
        }
      } catch {
        // Ignore JSON parse failure on non-JSON error
      }
      throw new DashboardApiError(message, response.status, code);
    }

    const blob = await response.blob();
    const disposition = response.headers.get("Content-Disposition") ?? "";
    const filenameMatch = /filename="([^"]+)"/i.exec(disposition);
    const filename = filenameMatch?.[1] ?? "lalima-leads.csv";

    return {
      blob,
      filename,
      exportedCount: Number(response.headers.get("X-Export-Row-Count") ?? 0),
      totalMatching: Number(response.headers.get("X-Export-Total-Matching") ?? 0),
      truncated: response.headers.get("X-Export-Truncated") === "true",
      limit: Number(response.headers.get("X-Export-Limit") ?? 1000),
    };
  } catch (err) {
    if (timedOut) {
      throw new DashboardApiError(
        "Export timed out. Try narrowing your filters and try again.",
        408,
        "NETWORK_TIMEOUT",
        true
      );
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    if (err instanceof DashboardApiError) {
      throw err;
    }
    throw new DashboardApiError(
      "Network error while exporting CSV. Please try again.",
      0,
      "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timer);
    if (signal) {
      signal.removeEventListener("abort", onExternalAbort);
    }
  }
}
