export type DatePeriod = "today" | "last_7_days" | "custom";

export type AttributionFilter = "all" | "attributed" | "direct";

export type LeadSortOrder = "latest" | "oldest";

export type HistoryScope = "matching" | "all";

export interface DashboardFilterParams {
  period: DatePeriod;
  startDate?: string;
  endDate?: string;
  search?: string;
  city?: string;
  utm_source?: string;
  utm_campaign?: string;
  utm_medium?: string;
  attribution?: AttributionFilter;
  courseId?: string;
}

export interface LeadsQueryParams extends DashboardFilterParams {
  sort: LeadSortOrder;
  page: number;
  limit: 10 | 25 | 50 | 100;
}

export interface LeadDetailQueryParams {
  period: DatePeriod;
  startDate?: string;
  endDate?: string;
  historyScope: HistoryScope;
  page: number;
  limit: number;
}

export interface DateRangeMeta {
  period: DatePeriod;
  startLocalDate: string;
  endLocalDate: string;
  startIso: string;
  endIso: string;
  timezone: string;
}

export interface TopSourceStat {
  source: string;
  count: number;
}

export interface DashboardStatsData {
  uniqueLeads: number;
  totalEnquiries: number;
  attributedLeads: number;
  directLeads: number;
  topSource: TopSourceStat | null;
  range: DateRangeMeta;
}

export interface UtmDetails {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
}

export interface LeadRow {
  /** Opaque internal lookup token for /api/dashboard/leads/[id]; never shown as user-facing ID */
  id: string;
  serialNumber: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  courseId: string | null;
  courseLabel: string | null;
  matchingEnquiryCount: number;
  /** True if the latest matching enquiry itself has UTM attribution */
  latestEnquiryIsAttributed: boolean;
  /** True if ANY matching enquiry for this lead has UTM attribution */
  hasAnyAttributedEnquiry: boolean;
  latestUtm: UtmDetails | null;
  lastEnquiryAt: string | null;
  firstRegistrationAt: string | null;
  latestMessage: string | null;
  latestRoute: string | null;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  startRow: number;
  endRow: number;
}

export interface LeadsListData {
  items: LeadRow[];
  pagination: PaginationMeta;
  range: DateRangeMeta;
}

export interface EnquiryHistoryItem {
  id: string;
  createdAt: string | null;
  nameSnapshot: string | null;
  emailSnapshot: string | null;
  phoneSnapshot: string | null;
  city: string | null;
  courseId: string | null;
  courseLabel: string | null;
  message: string | null;
  route: string | null;
  isAttributed: boolean;
  utm: UtmDetails | null;
}

export interface LeadProfile {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  firstRegistrationAt: string | null;
  latestMatchingEnquiryAt: string | null;
  latestCourseId: string | null;
  latestCourseLabel: string | null;
  latestMessage: string | null;
  latestRoute: string | null;
  matchingEnquiryCount: number;
  totalAllTimeEnquiries: number;
  hasAnyAttributedEnquiry: boolean;
}

export interface LeadDetailData {
  lead: LeadProfile;
  enquiries: EnquiryHistoryItem[];
  pagination: PaginationMeta;
  historyScope: HistoryScope;
  range: DateRangeMeta;
}

export interface CourseOption {
  id: string;
  label: string;
}

export interface FilterOptionsData {
  cities: string[];
  utmSources: string[];
  utmCampaigns: string[];
  utmMediums: string[];
  courses: CourseOption[];
  range: DateRangeMeta;
}

export interface ApiSuccessEnvelope<T> {
  ok: true;
  data: T;
}

export interface ApiErrorEnvelope {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

export type ApiResponseEnvelope<T> = ApiSuccessEnvelope<T> | ApiErrorEnvelope;
