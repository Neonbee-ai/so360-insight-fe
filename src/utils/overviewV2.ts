import type { Alert, BriefIssueDto, OverviewCompare, OverviewMetric, OverviewPeriod, SegmentSummary, StructuredAiSummary } from '../types/insight';

export type DeltaTone = 'success' | 'danger' | 'neutral';

export const OVERVIEW_V2_FLAG = 'submodule:insight:overview_v2';

/** Segments the executive summary can show, in board order. */
export const BRIEF_SEGMENTS: { id: string; label: string }[] = [
    { id: 'finance', label: 'Finance' },
    { id: 'revenue', label: 'Revenue' },
    { id: 'execution', label: 'Execution' },
    { id: 'delivery', label: 'Delivery' },
    { id: 'workforce', label: 'Workforce' },
];

export const PERIOD_LABEL: Record<OverviewPeriod, string> = {
    month: 'Month to date',
    quarter: 'Quarter to date',
    year: 'Year to date',
};

/** Board subtitle under each card title; period-based cards follow the selected period. */
export const cardSubtitle = (key: string, period: string): string =>
    key === 'cash' ? 'Bank balance and the next 30 days'
    : key === 'pipeline' ? 'Open deals, weighted by stage'
    : key === 'sales' ? `By revenue, ${period.charAt(0).toLowerCase()}${period.slice(1)}`
    : period;

/** For these metrics a rise is bad news (costs, money owed), so the delta tone is flipped. */
const RISE_IS_BAD = new Set(['expenses', 'overdue_receivables', 'open_payables', 'backorder_ratio']);

export function deltaTone(metricKey: string, changePct: number | null): DeltaTone {
    if (changePct === null || changePct === 0) return 'neutral';
    const rising = changePct > 0;
    return rising !== RISE_IS_BAD.has(metricKey) ? 'success' : 'danger';
}

/** Metrics whose change reads best as an absolute amount instead of a percentage (money balances). */
const ABSOLUTE_DELTA = new Set(['cash_balance']);

/** Delta wording for one metric: percent metrics move in points, balances in money, everything else in percent. */
export function metricDelta(
    m: Pick<OverviewMetric, 'key' | 'unit' | 'change_pct' | 'delta_abs'>,
    f: { compactCurrency: (n: number) => string; number: (n: number) => string },
): { text: string; tone: DeltaTone; aria: string } | null {
    const abs = m.delta_abs ?? null;
    if (m.unit === 'percent' && abs !== null) {
        if (abs === 0) return { text: 'flat', tone: 'neutral', aria: 'unchanged' };
        const text = `${f.number(Math.round(Math.abs(abs) * 10) / 10)} pts`;
        return { text: `${abs > 0 ? '▲' : '▼'} ${text}`, tone: deltaTone(m.key, abs), aria: `${abs > 0 ? 'up' : 'down'} ${text}` };
    }
    if (ABSOLUTE_DELTA.has(m.key) && abs !== null && abs !== 0) {
        const text = f.compactCurrency(Math.abs(abs));
        return { text: `${abs > 0 ? '▲' : '▼'} ${text}`, tone: deltaTone(m.key, abs), aria: `${abs > 0 ? 'up' : 'down'} ${text}` };
    }
    const text = deltaText(m.change_pct);
    if (!text || m.change_pct === null) return null;
    if (m.change_pct === 0) return { text, tone: 'neutral', aria: 'unchanged' };
    return { text, tone: deltaTone(m.key, m.change_pct), aria: `${m.change_pct > 0 ? 'up' : 'down'} ${Math.abs(m.change_pct).toFixed(1)} percent` };
}

export function deltaText(changePct: number | null): string | null {
    if (changePct === null) return null;
    if (changePct === 0) return 'flat';
    return `${changePct > 0 ? '▲' : '▼'} ${Math.abs(changePct).toFixed(1)}%`;
}

export interface MetricFormatters {
    compactCurrency: (n: number) => string;
    number: (n: number) => string;
}

export function formatMetric(m: Pick<OverviewMetric, 'unit' | 'value'>, f: MetricFormatters): string {
    if (m.unit === 'currency') return f.compactCurrency(m.value);
    if (m.unit === 'percent') return `${f.number(Math.round(m.value * 10) / 10)}%`;
    return f.number(m.value);
}

/** DS DateRangePicker compare modes <-> insight-be `compare` query values. */
export function compareToApi(mode: 'none' | 'previous_period' | 'last_year' | 'target'): OverviewCompare {
    if (mode === 'previous_period') return 'prev_period';
    if (mode === 'last_year') return 'last_year';
    return 'none';
}

export function compareFromApi(mode: OverviewCompare): 'none' | 'previous_period' | 'last_year' {
    if (mode === 'prev_period') return 'previous_period';
    return mode;
}

/** A picked range that starts on a period boundary and ends today maps back to month / quarter / year to date. */
export function periodFromRange(startIso: string, today: string): OverviewPeriod | null {
    const m = /^(\d{4})-(\d{2})-01$/.exec(startIso);
    const t = /^(\d{4})-(\d{2})-\d{2}$/.exec(today);
    if (!m || !t || m[1] !== t[1]) return null;
    const startMonth = Number(m[2]);
    const curMonth = Number(t[2]);
    if (startMonth === 1) return 'year';
    if (startMonth === Math.floor((curMonth - 1) / 3) * 3 + 1 && startMonth !== curMonth) return 'quarter';
    if (startMonth === curMonth) return 'month';
    return null;
}

export interface BriefSegmentModel {
    id: string;
    label: string;
    count: number;
    position: string;
    issues: { id: string; issue: string; solution: string; action?: { label: string; href: string } }[];
}

/** Executive-summary segments: only visible ones, with the issue count shown on the tab. */
export function buildBriefSegments(
    segments: Pick<SegmentSummary, 'segment_code' | 'visible'>[],
    summaries: Record<string, StructuredAiSummary | undefined>,
): BriefSegmentModel[] {
    const visible = new Set(segments.filter((s) => s.visible !== false).map((s) => s.segment_code));
    return BRIEF_SEGMENTS.filter((s) => visible.has(s.id)).map((s) => {
        const sum = summaries[s.id];
        const issues = (sum?.issues ?? []).slice(0, 2).map((it: BriefIssueDto, i) => ({
            id: `${s.id}-${i}`,
            issue: it.text,
            solution: it.solution,
            action: it.action ?? undefined,
        }));
        return { id: s.id, label: s.label, count: issues.length, position: sum?.current_position ?? '', issues };
    });
}

/** The recommended `navigate` action of an alert (first one), used as the row's primary button. */
export function primaryAction(alert: Pick<Alert, 'recommended_actions'>): { label: string; path: string } | null {
    const a = (alert.recommended_actions ?? []).find((x) => x.type === 'navigate' && x.path);
    return a ? { label: a.label, path: a.path } : null;
}

export type SeverityTone = 'danger' | 'warning' | 'neutral';
export const SEVERITY_TONE: Record<string, SeverityTone> = { critical: 'danger', warning: 'warning', info: 'neutral' };
export const SEVERITY_LABEL: Record<string, string> = { critical: 'Critical', warning: 'Warning', info: 'Info' };

const MODULE_LABEL: Record<string, string> = {
    accounting: 'Accounting', crm: 'CRM', projects: 'Projects', inventory: 'Inventory', procurement: 'Procurement',
    fulfillment: 'Fulfilment', timesheet: 'Timesheet', people: 'People', flow: 'Flow', dailystore: 'Daily Store',
    inbox: 'Inbox', support: 'Support', documents: 'Documents', sign: 'Sign', forms: 'Forms', manufacturing: 'Manufacturing',
};

/** Modules that raise signals, in Signals filter order (the keys of insight-be MODULE_PRIMARY_SEGMENT). */
export const SIGNAL_MODULES = Object.keys(MODULE_LABEL);

/** "module:accounting" -> "Accounting"; "module:fulfillment" -> "Fulfilment" (board spelling); unknown ids are capitalised. */
export function moduleLabel(code: string | null | undefined): string {
    const id = (code ?? '').replace('module:', '');
    if (!id) return '';
    return MODULE_LABEL[id] ?? id.charAt(0).toUpperCase() + id.slice(1).replace(/_/g, ' ');
}

/** "06:00" for a time today, "18 Dec" style (org date format) for older. */
export function raisedText(
    iso: string,
    opts: { now?: Date; timezone?: string; locale?: string; formatDate: (v: string) => string },
): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const tz = opts.timezone || undefined;
    const day = (x: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(x);
    if (day(d) === day(opts.now ?? new Date())) {
        return new Intl.DateTimeFormat(opts.locale || undefined, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz }).format(d);
    }
    return opts.formatDate(iso);
}

/**
 * "Generated 06:00 from data to 19 Dec · refreshes every 6 hours" from the summary's own timestamps. The brief reads live
 * data when it is written, so "data to" is the generation day; it is left out when no `day` formatter is given.
 */
export function summaryFooter(
    sum: Pick<StructuredAiSummary, 'generated_at' | 'next_refresh_at'>,
    time: (iso: string) => string,
    day?: (iso: string) => string,
): string | undefined {
    if (!sum.generated_at) return undefined;
    const hours = sum.next_refresh_at ? Math.round((new Date(sum.next_refresh_at).getTime() - new Date(sum.generated_at).getTime()) / 3_600_000) : 0;
    return `Generated ${time(sum.generated_at)}${day ? ` from data to ${day(sum.generated_at)}` : ''}${hours > 0 ? ` · refreshes every ${hours} hours` : ''}`;
}

export function segmentLabel(code: string | null | undefined): string {
    return BRIEF_SEGMENTS.find((s) => s.id === code)?.label ?? '';
}

// ---- Reports card (static map; routes marked verified=false still need a W6 check) --------------------------------

export interface ReportLink {
    id: string;
    label: string;
    area: string;
    moduleId: string;
    permission: string;
    to: string;
    verified: boolean;
}

export const REPORT_LINKS: ReportLink[] = [
    { id: 'pnl', label: 'Profit and loss', area: 'Finance', moduleId: 'accounting', permission: 'reports.view', to: '/accounting/statements', verified: true },
    { id: 'balance', label: 'Balance sheet', area: 'Finance', moduleId: 'accounting', permission: 'reports.view', to: '/accounting/statements', verified: true },
    { id: 'aged', label: 'Aged receivables', area: 'Finance', moduleId: 'accounting', permission: 'invoices.read', to: '/accounting/invoices', verified: false }, // no report route in acc-fe yet
    { id: 'vat', label: 'VAT summary', area: 'Finance', moduleId: 'accounting', permission: 'compliance.read', to: '/accounting/tax-management', verified: true },
    { id: 'sales', label: 'Sales by customer', area: 'Sales', moduleId: 'crm', permission: 'deals.read', to: '/crm/reports/sales', verified: true },
    { id: 'stock', label: 'Stock valuation', area: 'Inventory', moduleId: 'inventory', permission: 'stock.view', to: '/inventory', verified: false },
    { id: 'projects', label: 'Project profitability', area: 'Projects', moduleId: 'projects', permission: 'projects.read', to: '/projects', verified: false },
    { id: 'people', label: 'Headcount and payroll', area: 'People', moduleId: 'people', permission: 'payroll.read', to: '/people/payroll/reports', verified: true },
];

export function visibleReports(isModuleEnabled: (id: string) => boolean, hasPermission: (code: string) => boolean): ReportLink[] {
    // Unverified rows point at module landing pages, not reports: hidden until the real route exists.
    return REPORT_LINKS.filter((r) => r.verified && isModuleEnabled(r.moduleId) && hasPermission(r.permission));
}
