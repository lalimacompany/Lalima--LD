"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import type {
  AttributionFilter,
  FilterOptionsData,
  LeadSortOrder,
} from "@/lib/types";

export interface FilterUiState {
  city: string;
  utm_source: string;
  utm_campaign: string;
  utm_medium: string;
  attribution: AttributionFilter;
  courseId: string;
  sort: LeadSortOrder;
}

interface LeadFiltersProps {
  searchInput: string;
  onSearchInputChange: (val: string) => void;
  filters: FilterUiState;
  options: FilterOptionsData | null;
  optionsLoading: boolean;
  onUpdateFilter: <K extends keyof FilterUiState>(key: K, value: FilterUiState[K]) => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
}

export default function LeadFilters({
  searchInput,
  onSearchInputChange,
  filters,
  options,
  optionsLoading,
  onUpdateFilter,
  onResetFilters,
  hasActiveFilters,
}: LeadFiltersProps) {
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const cities = options?.cities ?? [];
  const utmSources = options?.utmSources ?? [];
  const utmCampaigns = options?.utmCampaigns ?? [];
  const utmMediums = options?.utmMediums ?? [];
  const courses = options?.courses ?? [];
  const showCourseFilter = courses.length > 1;

  const secondaryCount =
    (filters.utm_medium ? 1 : 0) +
    (filters.attribution !== "all" ? 1 : 0) +
    (filters.courseId ? 1 : 0) +
    (filters.sort !== "latest" ? 1 : 0);

  const activeChips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  if (searchInput.trim()) {
    activeChips.push({
      key: "search",
      label: `Search: "${searchInput.trim()}"`,
      onRemove: () => onSearchInputChange(""),
    });
  }
  if (filters.city) {
    activeChips.push({
      key: "city",
      label: `City: ${filters.city}`,
      onRemove: () => onUpdateFilter("city", ""),
    });
  }
  if (filters.utm_source) {
    activeChips.push({
      key: "utm_source",
      label: `Source: ${filters.utm_source}`,
      onRemove: () => onUpdateFilter("utm_source", ""),
    });
  }
  if (filters.utm_campaign) {
    activeChips.push({
      key: "utm_campaign",
      label: `Campaign: ${filters.utm_campaign}`,
      onRemove: () => onUpdateFilter("utm_campaign", ""),
    });
  }
  if (filters.utm_medium) {
    activeChips.push({
      key: "utm_medium",
      label: `Medium: ${filters.utm_medium}`,
      onRemove: () => onUpdateFilter("utm_medium", ""),
    });
  }
  if (filters.attribution !== "all") {
    activeChips.push({
      key: "attribution",
      label: `Attribution: ${filters.attribution === "attributed" ? "Attributed" : "Direct / Unattributed"}`,
      onRemove: () => onUpdateFilter("attribution", "all"),
    });
  }
  if (filters.courseId) {
    const courseLabel =
      courses.find((c) => c.id === filters.courseId)?.label ?? filters.courseId;
    activeChips.push({
      key: "courseId",
      label: `Course: ${courseLabel}`,
      onRemove: () => onUpdateFilter("courseId", ""),
    });
  }

  return (
    <section
      aria-label="Search and filter leads"
      className="rounded-2xl bg-df-card border-2 border-df-dark p-4 shadow-brutal-sm space-y-3"
    >
      {/* Primary Row: Search + City + Source + Campaign + More Filters */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-end">
        {/* Search Input */}
        <div className="md:col-span-2 xl:col-span-4 flex flex-col gap-1">
          <label
            htmlFor="leads-search-input"
            className="font-display text-xs font-bold uppercase tracking-wider text-df-dark"
          >
            Search leads
          </label>
          <div className="relative">
            <Search
              className="h-4 w-4 text-df-gray absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="leads-search-input"
              type="search"
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
              placeholder="Name, email, phone, or city..."
              maxLength={120}
              className="w-full h-11 pl-10 pr-9 rounded-xl bg-white border-2 border-df-dark text-sm text-df-dark placeholder:text-df-gray/70"
            />
            {searchInput ? (
              <button
                type="button"
                onClick={() => onSearchInputChange("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-df-gray hover:text-df-dark hover:bg-neutral-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        {/* City Filter */}
        <div className="xl:col-span-2 flex flex-col gap-1">
          <label
            htmlFor="filter-city"
            className="font-display text-xs font-bold uppercase tracking-wider text-df-dark"
          >
            City
          </label>
          <select
            id="filter-city"
            value={filters.city}
            onChange={(e) => onUpdateFilter("city", e.target.value)}
            disabled={optionsLoading && cities.length === 0}
            className="w-full h-11 px-3 rounded-xl bg-white border-2 border-df-dark text-sm text-df-dark"
          >
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* UTM Source Filter */}
        <div className="xl:col-span-2 flex flex-col gap-1">
          <label
            htmlFor="filter-utm-source"
            className="font-display text-xs font-bold uppercase tracking-wider text-df-dark"
          >
            UTM Source
          </label>
          <select
            id="filter-utm-source"
            value={filters.utm_source}
            onChange={(e) => onUpdateFilter("utm_source", e.target.value)}
            disabled={optionsLoading && utmSources.length === 0}
            className="w-full h-11 px-3 rounded-xl bg-white border-2 border-df-dark text-sm text-df-dark"
          >
            <option value="">All sources</option>
            {utmSources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* UTM Campaign Filter */}
        <div className="xl:col-span-2 flex flex-col gap-1">
          <label
            htmlFor="filter-utm-campaign"
            className="font-display text-xs font-bold uppercase tracking-wider text-df-dark"
          >
            UTM Campaign
          </label>
          <select
            id="filter-utm-campaign"
            value={filters.utm_campaign}
            onChange={(e) => onUpdateFilter("utm_campaign", e.target.value)}
            disabled={optionsLoading && utmCampaigns.length === 0}
            className="w-full h-11 px-3 rounded-xl bg-white border-2 border-df-dark text-sm text-df-dark"
          >
            <option value="">All campaigns</option>
            {utmCampaigns.map((camp) => (
              <option key={camp} value={camp}>
                {camp}
              </option>
            ))}
          </select>
        </div>

        {/* More Filters & Reset Buttons */}
        <div className="md:col-span-2 xl:col-span-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMoreFilters((prev) => !prev)}
            aria-expanded={showMoreFilters}
            aria-controls="secondary-filters-panel"
            className={`flex-1 h-11 px-3.5 rounded-xl border-2 border-df-dark font-display text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              showMoreFilters || secondaryCount > 0
                ? "bg-df-blue-light text-df-dark"
                : "bg-df-bg text-df-dark hover:bg-neutral-200/70"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>More</span>
            {secondaryCount > 0 ? (
              <span className="inline-flex items-center justify-center h-5 min-w-5 px-1 rounded-full bg-df-blue text-white font-mono text-[11px]">
                {secondaryCount}
              </span>
            ) : null}
            {showMoreFilters ? (
              <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onResetFilters}
              title="Reset all filters"
              aria-label="Reset Filters"
              className="h-11 px-3 rounded-xl border-2 border-df-dark bg-white hover:bg-df-red-light text-df-dark font-display text-sm font-bold inline-flex items-center justify-center gap-1 transition-colors shrink-0"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only xl:sr-only">Reset</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Collapsible Secondary Filters Drawer */}
      {showMoreFilters ? (
        <div
          id="secondary-filters-panel"
          className="pt-3 border-t border-neutral-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          {/* UTM Medium */}
          <div className="flex flex-col gap-1">
            <label
              htmlFor="filter-utm-medium"
              className="font-display text-xs font-bold uppercase tracking-wider text-df-dark"
            >
              UTM Medium
            </label>
            <select
              id="filter-utm-medium"
              value={filters.utm_medium}
              onChange={(e) => onUpdateFilter("utm_medium", e.target.value)}
              disabled={optionsLoading && utmMediums.length === 0}
              className="w-full h-10 px-3 rounded-xl bg-white border-2 border-df-dark text-sm text-df-dark"
            >
              <option value="">All mediums</option>
              {utmMediums.map((med) => (
                <option key={med} value={med}>
                  {med}
                </option>
              ))}
            </select>
          </div>

          {/* Attribution Type */}
          <div className="flex flex-col gap-1">
            <label
              htmlFor="filter-attribution"
              className="font-display text-xs font-bold uppercase tracking-wider text-df-dark"
            >
              Attribution Type
            </label>
            <select
              id="filter-attribution"
              value={filters.attribution}
              onChange={(e) =>
                onUpdateFilter("attribution", e.target.value as AttributionFilter)
              }
              className="w-full h-10 px-3 rounded-xl bg-white border-2 border-df-dark text-sm text-df-dark"
            >
              <option value="all">All leads</option>
              <option value="attributed">Attributed leads</option>
              <option value="direct">Direct / Unattributed</option>
            </select>
          </div>

          {/* Sort Order */}
          <div className="flex flex-col gap-1">
            <label
              htmlFor="filter-sort"
              className="font-display text-xs font-bold uppercase tracking-wider text-df-dark"
            >
              Sort Order
            </label>
            <select
              id="filter-sort"
              value={filters.sort}
              onChange={(e) => onUpdateFilter("sort", e.target.value as LeadSortOrder)}
              className="w-full h-10 px-3 rounded-xl bg-white border-2 border-df-dark text-sm text-df-dark"
            >
              <option value="latest">Latest enquiry first</option>
              <option value="oldest">Oldest matching activity first</option>
            </select>
          </div>

          {/* Course Filter (only rendered when multiple genuine courses exist) */}
          {showCourseFilter ? (
            <div className="flex flex-col gap-1">
              <label
                htmlFor="filter-course"
                className="font-display text-xs font-bold uppercase tracking-wider text-df-dark"
              >
                Course
              </label>
              <select
                id="filter-course"
                value={filters.courseId}
                onChange={(e) => onUpdateFilter("courseId", e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-white border-2 border-df-dark text-sm text-df-dark"
              >
                <option value="">All courses</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Active Filter Chips */}
      {activeChips.length > 0 ? (
        <div
          className="pt-2 flex flex-wrap items-center gap-2"
          aria-label="Active filters"
        >
          <span className="text-xs font-display font-bold uppercase tracking-wider text-df-gray">
            Active:
          </span>
          {activeChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg bg-df-blue-light border border-df-blue/40 text-xs font-mono text-df-dark"
            >
              <span className="max-w-[220px] truncate">{chip.label}</span>
              <button
                type="button"
                onClick={chip.onRemove}
                aria-label={`Remove ${chip.label}`}
                className="p-0.5 rounded hover:bg-df-blue/20 text-df-dark"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={onResetFilters}
            className="text-xs font-display font-bold text-df-blue hover:underline ml-1"
          >
            Reset Filters
          </button>
        </div>
      ) : null}
    </section>
  );
}
