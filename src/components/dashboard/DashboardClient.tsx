"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import type {
  DashboardFilterParams,
  DashboardStatsData,
  DatePeriod,
  FilterOptionsData,
  HistoryScope,
  LeadDetailData,
  LeadsListData,
} from "@/lib/types";
import {
  DashboardApiError,
  downloadLeadsCsv,
  fetchDashboardFilterOptions,
  fetchDashboardLeads,
  fetchDashboardStats,
  fetchLeadDetail,
} from "@/lib/dashboard-api";
import { formatNumber } from "@/lib/formatters";
import DashboardHeader from "./DashboardHeader";
import DateRangeControls from "./DateRangeControls";
import SummaryCards from "./SummaryCards";
import LeadFilters, { FilterUiState } from "./LeadFilters";
import LeadsTable from "./LeadsTable";
import Pagination from "./Pagination";
import EmptyState from "./EmptyState";
import ErrorState from "./ErrorState";
import { LeadsTableSkeleton } from "./LoadingState";

const INITIAL_FILTERS: FilterUiState = {
  city: "",
  utm_source: "",
  utm_campaign: "",
  utm_medium: "",
  attribution: "all",
  courseId: "",
  sort: "latest",
};

interface ExportNotice {
  type: "success" | "warning" | "error";
  message: string;
}

export default function DashboardClient() {
  // Date period state (defaults to Today in Asia/Kolkata)
  const [period, setPeriod] = useState<DatePeriod>("today");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  // Search & filters state
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState<FilterUiState>(INITIAL_FILTERS);

  // Pagination state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<10 | 25 | 50 | 100>(25);

  // Core data state
  const [stats, setStats] = useState<DashboardStatsData | null>(null);
  const [leadsData, setLeadsData] = useState<LeadsListData | null>(null);
  const [filterOptions, setFilterOptions] = useState<FilterOptionsData | null>(null);

  // Loading & error state (derived from settled query keys to avoid synchronous setState in effects)
  const [settledDataKey, setSettledDataKey] = useState<string | null>(null);
  const [settledOptionsKey, setSettledOptionsKey] = useState<string | null>(null);
  const [dataError, setDataError] = useState<{ message: string; code?: string } | null>(null);
  const [isStale, setIsStale] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  // Expandable lead detail state (single expanded row at a time)
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null);
  const [leadDetail, setLeadDetail] = useState<LeadDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<{ message: string; code?: string } | null>(null);
  const [historyScope, setHistoryScope] = useState<HistoryScope>("matching");
  const [historyPage, setHistoryPage] = useState(1);

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<ExportNotice | null>(null);

  // Manual refresh trigger & concurrency/race-condition refs
  const [refreshNonce, setRefreshNonce] = useState(0);
  const isFetchingRef = useRef(false);
  const hasLoadedDataRef = useRef(false);
  const dataRequestIdRef = useRef(0);
  const optionsRequestIdRef = useRef(0);
  const detailRequestIdRef = useRef(0);
  const detailAbortRef = useRef<AbortController | null>(null);

  // Debounce search input (350ms) and reset page to 1 when search materially changes
  useEffect(() => {
    const timer = setTimeout(() => {
      const normalized = searchInput.trim();
      setDebouncedSearch((prev) => {
        if (prev !== normalized) {
          setPage(1);
          setExpandedLeadId(null);
        }
        return normalized;
      });
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput]);

  // Build shared active filter params
  const activeFilterParams = useMemo<DashboardFilterParams>(() => {
    const base: DashboardFilterParams = {
      period,
      attribution: filters.attribution,
    };
    if (period === "custom") {
      base.startDate = customStartDate;
      base.endDate = customEndDate;
    }
    if (debouncedSearch) base.search = debouncedSearch;
    if (filters.city) base.city = filters.city;
    if (filters.utm_source) base.utm_source = filters.utm_source;
    if (filters.utm_campaign) base.utm_campaign = filters.utm_campaign;
    if (filters.utm_medium) base.utm_medium = filters.utm_medium;
    if (filters.courseId) base.courseId = filters.courseId;
    return base;
  }, [period, customStartDate, customEndDate, debouncedSearch, filters]);

  const isCustomIncomplete = period === "custom" && (!customStartDate || !customEndDate);

  const optionsQueryKey = useMemo(
    () =>
      isCustomIncomplete
        ? null
        : JSON.stringify({ period, customStartDate, customEndDate, refreshNonce }),
    [isCustomIncomplete, period, customStartDate, customEndDate, refreshNonce]
  );

  const dataQueryKey = useMemo(
    () =>
      isCustomIncomplete
        ? null
        : JSON.stringify({
            activeFilterParams,
            sort: filters.sort,
            page,
            limit,
            refreshNonce,
          }),
    [isCustomIncomplete, activeFilterParams, filters.sort, page, limit, refreshNonce]
  );

  const isLoadingOptions = optionsQueryKey !== null && settledOptionsKey !== optionsQueryKey;
  const isFetchingData = dataQueryKey !== null && settledDataKey !== dataQueryKey;
  const isInitialLoading = settledDataKey === null && dataQueryKey !== null;

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      filters.city ||
      filters.utm_source ||
      filters.utm_campaign ||
      filters.utm_medium ||
      filters.attribution !== "all" ||
      filters.courseId
  );

  // Fetch filter dropdown options whenever the active date period changes or user refreshes
  useEffect(() => {
    if (!optionsQueryKey) {
      return;
    }

    const controller = new AbortController();
    const requestId = ++optionsRequestIdRef.current;

    const payload =
      period === "custom"
        ? { period, startDate: customStartDate, endDate: customEndDate }
        : { period };

    fetchDashboardFilterOptions(payload, controller.signal)
      .then((options) => {
        if (optionsRequestIdRef.current !== requestId) return;
        setFilterOptions(options);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (optionsRequestIdRef.current !== requestId) return;
        // Main stats/leads query surfaces database/config errors prominently
      })
      .finally(() => {
        if (optionsRequestIdRef.current === requestId) {
          setSettledOptionsKey(optionsQueryKey);
        }
      });

    return () => controller.abort();
  }, [optionsQueryKey, period, customStartDate, customEndDate]);

  // Fetch summary stats + paginated leads in parallel with stale-response protection
  useEffect(() => {
    if (!dataQueryKey) {
      return;
    }

    const controller = new AbortController();
    const requestId = ++dataRequestIdRef.current;
    isFetchingRef.current = true;

    Promise.all([
      fetchDashboardStats(activeFilterParams, controller.signal),
      fetchDashboardLeads(
        {
          ...activeFilterParams,
          sort: filters.sort,
          page,
          limit,
        },
        controller.signal
      ),
    ])
      .then(([nextStats, nextLeads]) => {
        if (dataRequestIdRef.current !== requestId) return;

        // If user is on a page past the last available page after a refresh, clamp back safely
        if (nextLeads.pagination.totalPages > 0 && page > nextLeads.pagination.totalPages) {
          setPage(nextLeads.pagination.totalPages);
          return;
        }

        hasLoadedDataRef.current = true;
        setStats(nextStats);
        setLeadsData(nextLeads);
        setDataError(null);
        setIsStale(false);
        setLastUpdatedAt(new Date());
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (dataRequestIdRef.current !== requestId) return;

        const apiErr = err instanceof DashboardApiError ? err : null;
        setDataError({
          message: apiErr?.message ?? "Unable to load leads. Please try again.",
          code: apiErr?.code,
        });
        if (hasLoadedDataRef.current) {
          setIsStale(true);
        }
      })
      .finally(() => {
        if (dataRequestIdRef.current === requestId) {
          isFetchingRef.current = false;
          setSettledDataKey(dataQueryKey);
        }
      });

    return () => controller.abort();
  }, [dataQueryKey, activeFilterParams, filters.sort, page, limit]);

  // Fetch expanded lead details cleanly with cancellation of obsolete requests
  const loadLeadDetail = useCallback(
    (leadId: string, scope: HistoryScope, targetPage: number) => {
      if (period === "custom" && (!customStartDate || !customEndDate)) {
        return;
      }

      if (detailAbortRef.current) {
        detailAbortRef.current.abort();
      }

      const controller = new AbortController();
      detailAbortRef.current = controller;
      const requestId = ++detailRequestIdRef.current;

      setDetailLoading(true);
      setDetailError(null);

      fetchLeadDetail(
        leadId,
        {
          period,
          ...(period === "custom"
            ? { startDate: customStartDate, endDate: customEndDate }
            : {}),
          historyScope: scope,
          page: targetPage,
          limit: 20,
        },
        controller.signal
      )
        .then((detail) => {
          if (detailRequestIdRef.current !== requestId) return;
          setLeadDetail(detail);
          setDetailError(null);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          if (detailRequestIdRef.current !== requestId) return;
          const apiErr = err instanceof DashboardApiError ? err : null;
          setDetailError({
            message: apiErr?.message ?? "Unable to load lead details. Please try again.",
            code: apiErr?.code,
          });
        })
        .finally(() => {
          if (detailRequestIdRef.current === requestId) {
            setDetailLoading(false);
          }
        });
    },
    [period, customStartDate, customEndDate]
  );

  // Cancel detail request on unmount
  useEffect(() => {
    return () => {
      if (detailAbortRef.current) {
        detailAbortRef.current.abort();
      }
    };
  }, []);

  const collapseExpandedRow = useCallback(() => {
    if (detailAbortRef.current) {
      detailAbortRef.current.abort();
      detailAbortRef.current = null;
    }
    detailRequestIdRef.current++;
    setExpandedLeadId(null);
    setLeadDetail(null);
    setDetailError(null);
    setDetailLoading(false);
  }, []);

  const handleToggleExpand = useCallback(
    (leadId: string) => {
      if (expandedLeadId === leadId) {
        collapseExpandedRow();
        return;
      }
      setExpandedLeadId(leadId);
      setLeadDetail(null);
      setHistoryScope("matching");
      setHistoryPage(1);
      loadLeadDetail(leadId, "matching", 1);
    },
    [expandedLeadId, collapseExpandedRow, loadLeadDetail]
  );

  const handleChangeHistoryScope = useCallback(
    (nextScope: HistoryScope) => {
      if (!expandedLeadId) return;
      setHistoryScope(nextScope);
      setHistoryPage(1);
      loadLeadDetail(expandedLeadId, nextScope, 1);
    },
    [expandedLeadId, loadLeadDetail]
  );

  const handleChangeHistoryPage = useCallback(
    (nextPage: number) => {
      if (!expandedLeadId) return;
      setHistoryPage(nextPage);
      loadLeadDetail(expandedLeadId, historyScope, nextPage);
    },
    [expandedLeadId, historyScope, loadLeadDetail]
  );

  const handleRetryDetail = useCallback(() => {
    if (!expandedLeadId) return;
    loadLeadDetail(expandedLeadId, historyScope, historyPage);
  }, [expandedLeadId, historyScope, historyPage, loadLeadDetail]);

  const handleSelectPeriod = useCallback(
    (nextPeriod: "today" | "last_7_days") => {
      setPeriod(nextPeriod);
      setCustomStartDate("");
      setCustomEndDate("");
      setPage(1);
      setExportNotice(null);
      collapseExpandedRow();
    },
    [collapseExpandedRow]
  );

  const handleApplyCustomRange = useCallback(
    (start: string, end: string) => {
      setPeriod("custom");
      setCustomStartDate(start);
      setCustomEndDate(end);
      setPage(1);
      setExportNotice(null);
      collapseExpandedRow();
    },
    [collapseExpandedRow]
  );

  const handleResetCustomRange = useCallback(() => {
    setPeriod("today");
    setCustomStartDate("");
    setCustomEndDate("");
    setPage(1);
    setExportNotice(null);
    collapseExpandedRow();
  }, [collapseExpandedRow]);

  const handleUpdateFilter = useCallback(
    <K extends keyof FilterUiState>(key: K, value: FilterUiState[K]) => {
      setFilters((prev) => ({ ...prev, [key]: value }));
      setPage(1);
      setExportNotice(null);
      collapseExpandedRow();
    },
    [collapseExpandedRow]
  );

  const handleResetFilters = useCallback(() => {
    setSearchInput("");
    setDebouncedSearch("");
    setFilters(INITIAL_FILTERS);
    setPage(1);
    setExportNotice(null);
    collapseExpandedRow();
  }, [collapseExpandedRow]);

  const handleRefresh = useCallback(() => {
    if (isFetchingRef.current) return;
    setExportNotice(null);
    setRefreshNonce((n) => n + 1);
    if (expandedLeadId) {
      loadLeadDetail(expandedLeadId, historyScope, historyPage);
    }
  }, [expandedLeadId, historyScope, historyPage, loadLeadDetail]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setPage(nextPage);
      collapseExpandedRow();
    },
    [collapseExpandedRow]
  );

  const handleLimitChange = useCallback(
    (nextLimit: 10 | 25 | 50 | 100) => {
      setLimit(nextLimit);
      setPage(1);
      collapseExpandedRow();
    },
    [collapseExpandedRow]
  );

  const handleExportCsv = useCallback(async () => {
    if (isExporting) return;
    if (period === "custom" && (!customStartDate || !customEndDate)) return;

    setIsExporting(true);
    setExportNotice(null);

    try {
      const result = await downloadLeadsCsv({
        ...activeFilterParams,
        sort: filters.sort,
      });

      const blobUrl = URL.createObjectURL(result.blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = result.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);

      if (result.truncated) {
        setExportNotice({
          type: "warning",
          message: `Exported the first ${formatNumber(result.exportedCount)} of ${formatNumber(result.totalMatching)} matching unique leads (max ${formatNumber(result.limit)} rows per export). Narrow your filters or date range to export all records.`,
        });
      } else {
        setExportNotice({
          type: "success",
          message: `Exported ${formatNumber(result.exportedCount)} ${result.exportedCount === 1 ? "unique lead" : "unique leads"} to ${result.filename}.`,
        });
      }
    } catch (err: unknown) {
      const apiErr = err instanceof DashboardApiError ? err : null;
      setExportNotice({
        type: "error",
        message: apiErr?.message ?? "Unable to export CSV right now. Please try again.",
      });
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, period, customStartDate, customEndDate, activeFilterParams, filters.sort]);

  const periodLabel =
    period === "today"
      ? "Today (IST)"
      : period === "last_7_days"
        ? "Last 7 Days (IST)"
        : customStartDate && customEndDate
          ? `${customStartDate} to ${customEndDate} (IST)`
          : "the selected period";

  const hasLoadedData = stats !== null && leadsData !== null;

  return (
    <>
      <DashboardHeader
        lastUpdatedAt={lastUpdatedAt}
        isRefreshing={isFetchingData}
        isStale={isStale}
        isExporting={isExporting}
        disableExport={isInitialLoading || (dataError !== null && !hasLoadedData)}
        onRefresh={handleRefresh}
        onExport={handleExportCsv}
      />

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Export Status Banner */}
        {exportNotice ? (
          <div
            role={exportNotice.type === "error" ? "alert" : "status"}
            className={`rounded-xl border-2 px-4 py-3 flex items-start justify-between gap-3 text-sm ${
              exportNotice.type === "error"
                ? "bg-df-red-light border-df-red text-df-dark"
                : exportNotice.type === "warning"
                  ? "bg-df-yellow-light border-df-dark text-df-dark"
                  : "bg-df-green-light border-df-green text-df-dark"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {exportNotice.type === "success" ? (
                <CheckCircle2 className="h-5 w-5 text-df-green shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertTriangle
                  className={`h-5 w-5 shrink-0 mt-0.5 ${
                    exportNotice.type === "error" ? "text-df-red" : "text-df-yellow-dark"
                  }`}
                  aria-hidden="true"
                />
              )}
              <p className="font-medium leading-snug">{exportNotice.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setExportNotice(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded-md hover:bg-black/5 shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Date Period Controls */}
        <DateRangeControls
          period={period}
          appliedStartDate={customStartDate}
          appliedEndDate={customEndDate}
          resolvedRange={stats?.range ?? leadsData?.range ?? null}
          onSelectPeriod={handleSelectPeriod}
          onApplyCustomRange={handleApplyCustomRange}
          onResetCustomRange={handleResetCustomRange}
        />

        {/* Inline Stale/Refresh Error Banner when previous data is still visible */}
        {dataError && hasLoadedData ? (
          <ErrorState
            compact
            title="Refresh failed — displaying previous results"
            message={dataError.message}
            code={dataError.code}
            onRetry={handleRefresh}
          />
        ) : null}

        {/* Summary Cards */}
        {!(dataError && !hasLoadedData) ? (
          <SummaryCards stats={stats} isLoading={isInitialLoading || isFetchingData} />
        ) : null}

        {/* Search & Filters */}
        <LeadFilters
          searchInput={searchInput}
          onSearchInputChange={setSearchInput}
          filters={filters}
          options={filterOptions}
          optionsLoading={isLoadingOptions}
          onUpdateFilter={handleUpdateFilter}
          onResetFilters={handleResetFilters}
          hasActiveFilters={hasActiveFilters}
        />

        {/* Main Content: Loading | Fatal Error | Empty | Table + Pagination */}
        {isInitialLoading && !hasLoadedData ? (
          <LeadsTableSkeleton />
        ) : dataError && !hasLoadedData ? (
          <ErrorState
            message={dataError.message}
            code={dataError.code}
            onRetry={handleRefresh}
          />
        ) : leadsData && leadsData.items.length === 0 ? (
          <EmptyState
            hasActiveFilters={hasActiveFilters}
            periodLabel={periodLabel}
            onResetFilters={handleResetFilters}
          />
        ) : leadsData ? (
          <>
            <LeadsTable
              leads={leadsData.items}
              pagination={leadsData.pagination}
              expandedLeadId={expandedLeadId}
              leadDetail={leadDetail}
              detailLoading={detailLoading}
              detailError={detailError?.message ?? null}
              detailErrorCode={detailError?.code}
              historyScope={historyScope}
              onToggleExpand={handleToggleExpand}
              onRetryDetail={handleRetryDetail}
              onChangeHistoryScope={handleChangeHistoryScope}
              onChangeHistoryPage={handleChangeHistoryPage}
            />

            <Pagination
              pagination={leadsData.pagination}
              isLoading={isFetchingData}
              onPageChange={handlePageChange}
              onLimitChange={handleLimitChange}
            />
          </>
        ) : null}
      </main>
    </>
  );
}
