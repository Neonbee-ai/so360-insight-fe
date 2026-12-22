export enum AlertSeverity {
    INFO = 'info',
    WARNING = 'warning',
    CRITICAL = 'critical',
}

export interface KPI {
    kpi_code: string;
    kpi_name: string;
    /** null = unavailable (source failed / no target); a genuine zero is 0. */
    value: number | null;
    status?: 'ok' | 'unavailable';
    unavailable_reason?: string;
    /** When the backend computed this value (per-card freshness). */
    computed_at?: string | null;
    unit: string;
    trend: 'up' | 'down' | 'stable';
    trend_percentage?: number;
    category: string;
    module_code: string;
    kpi_type?: 'performance' | 'counter';
    sparkline_data?: Array<{
        date: string;
        value: number;
    }>;
    target_value?: number;
    target_variance_percentage?: number | null;
}

export interface KpiTarget {
    id: string;
    tenant_id: string;
    org_id: string;
    kpi_code: string;
    target_value: number;
    created_at: string;
    updated_at: string;
}

export interface RecommendedAction {
    label: string;
    path: string;
    type: 'navigate' | 'trigger';
    description?: string;
}

export interface Alert {
    id: string;
    tenant_id: string;
    org_id: string;
    title: string;
    description: string;
    severity: AlertSeverity;
    module_code: string;
    entity_type?: string;
    entity_id?: string;
    metadata?: any;
    created_at: string;
    resolved_at?: string;
    resolved_by?: string;
    resolution_note?: string;
    recommended_actions?: RecommendedAction[];
    /** Home v2 server fields (insight-be alerts): segment of the raising module, status chip, who resolved it. */
    segment?: string | null;
    status_chip?: { key: 'resolved' | 'late' | 'blocked' | 'attention'; label: string };
    resolved_by_person?: { id: string; name: string | null } | null;
}

export interface AlertsSummary {
    total: number;
    critical: number;
    warning: number;
    info: number;
}

export interface Dashboard {
    kpis: KPI[];
    signals_summary: AlertsSummary;
    computed_at: string;
}

export interface ModuleInsights {
    module_code: string;
    kpis: KPI[];
    active_signals: Alert[];
    computed_at: string;
}

export interface AlertsResponse {
    data: Alert[];
    total: number;
    page: number;
    limit: number;
    total_pages: number;
    /** Unresolved alerts by severity inside the same module/segment scope (no severity/status filter). */
    counts?: { critical: number; warning: number; info: number };
}

// ===== SEGMENT SYSTEM TYPES =====

export interface SegmentSummary {
    segment_code: string;
    segment_name: string;
    description: string;
    icon_name: string;
    color_scheme: {
        primary: string;
        secondary: string;
    };
    primary_kpi: KPI | null;
    kpi_count: number;
    signal_count: number;
    trend: 'up' | 'down' | 'stable';
    /** Server-computed: a module of the segment is enabled and the caller may open it. Absent on older servers (treat as visible). */
    visible?: boolean;
}

export interface SegmentDetail {
    segment_code: string;
    segment_name: string;
    description: string;
    icon_name: string;
    color_scheme: {
        primary: string;
        secondary: string;
    };
    kpis: KPI[];
    signals: Alert[];
    trends: TrendData[];
}

export interface TrendData {
    kpi_code: string;
    kpi_name: string;
    data: Array<{
        date: string;
        value: number;
    }>;
}

export interface AiSummarySections {
    currentPosition: string;
    issue: string;
    solution: string;
}

// ===== My pipeline (GET /v1/insight/my-pipeline) =====
export interface MyPipelineDeal {
    id: string;
    name: string;
    amount: number;
    stage: string;
    probability: number | null;
    weighted_amount: number;
    expected_close_date: string | null;
    overdue: boolean;
}

export interface MyPipelineForecastBucket {
    month: string; // YYYY-MM or 'unscheduled'
    amount: number;
    weighted_amount: number;
    deals: number;
}

export interface MyPipeline {
    owner_user_id: string;
    open_deals: number;
    total_pipeline: number;
    weighted_forecast: number;
    /** Open deals whose stage has no probability (not in weighted_forecast). */
    unweighted_deals?: number;
    unweighted_amount?: number;
    won_this_month: number;
    deals: MyPipelineDeal[];
    forecast: MyPipelineForecastBucket[];
}


// ===== OVERVIEW V2 (GET /v1/insight/overview/cards, structured ai-summary) =====

export type OverviewPeriod = 'month' | 'quarter' | 'year';
export type OverviewCompare = 'none' | 'prev_period' | 'last_year';
export type OverviewCardKey = 'profit' | 'cash' | 'sales' | 'pipeline' | 'delivery';

export interface OverviewMetric {
    key: string;
    label: string;
    value: number;
    unit: 'currency' | 'count' | 'percent';
    previous: number | null;
    change_pct: number | null;
    /** value - previous, same unit as value (points for percent metrics); null without a comparison. */
    delta_abs?: number | null;
    /** Context line under the row (e.g. the ISO date an expected balance is for). */
    caption?: string;
    trend: 'up' | 'down' | 'stable' | null;
    /** Share of the card total, 0..1 (per-row bar). Filled for profit, cash and pipeline rows; missing = no bar. */
    share?: number | null;
    /** Text headline for rows whose value is a name (top product, top customer); `value` is then that row's revenue. */
    display_value?: string;
    /** Active target and progress toward it in percent (may exceed 100); revenue on the month period only. */
    target?: { value: number; progress_pct: number };
}

export interface OverviewCard {
    code: OverviewCardKey;
    title: string;
    question: string;
    module_code: string;
    /** First metric is the headline number. */
    metrics: OverviewMetric[];
    /** Trend of the headline, at most 12 points, `t` = UTC ISO. `[]` or missing = no sparkline (cash and pipeline are point-in-time). */
    series?: { t: string; v: number }[];
    /** Pipeline: open deals per stage. Sales: top 3 products by invoiced revenue (count = invoice lines). Share of the total. */
    breakdown?: { key: string; label: string; count: number; value: number; share: number }[];
}

export interface OverviewDateRange {
    from: string;
    to: string;
}

export interface OverviewCardsResponse {
    period: { name: OverviewPeriod; range: OverviewDateRange };
    compare: { mode: OverviewCompare; range: OverviewDateRange | null };
    as_of: string;
    cards: Partial<Record<OverviewCardKey, OverviewCard>>;
}

export interface BriefIssueDto {
    text: string;
    solution: string;
    action: { label: string; href: string } | null;
}

export interface StructuredAiSummary {
    current_position: string;
    issues: BriefIssueDto[];
    generated_at?: string;
    next_refresh_at?: string;
    generating?: boolean;
}
