export type AnalyticsGranularity = 'day' | 'week' | 'month';
export type AnalyticsEnvironment = 'production' | 'all';

export interface AnalyticsSeriesPoint {
  date: string;
  visitors: number;
  pageviews: number;
}

export interface AnalyticsBreakdownRow {
  key: string;
  label: string;
  visitors: number;
  pageviews: number;
  sharePercent: number;
}

export interface AnalyticsSummary {
  totalVisitors: number;
  uniqueVisitors: number;
  totalPageviews: number;
  avgPagesPerVisitor: number;
}

export interface AnalyticsApiResponse {
  ok: boolean;
  configured: boolean;
  missingVars?: string[];
  error?: string;
  hint?: string;
  query?: {
    since: string;
    until: string;
    granularity: AnalyticsGranularity;
    environment: AnalyticsEnvironment;
  };
  summary?: AnalyticsSummary;
  timeseries?: AnalyticsSeriesPoint[];
  topPages?: AnalyticsBreakdownRow[];
  referrers?: AnalyticsBreakdownRow[];
  countries?: AnalyticsBreakdownRow[];
  browsers?: AnalyticsBreakdownRow[];
  operatingSystems?: AnalyticsBreakdownRow[];
  devices?: AnalyticsBreakdownRow[];
}
