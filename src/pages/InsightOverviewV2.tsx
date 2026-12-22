import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    DashboardPageTemplate, DateRangePicker, EmptyState, Grid, SegmentedControl, toast, formatCompareRange,
    type DateRange, type DateRangePreset,
} from '@so360/design-system';
import { useFormatters } from '@so360/formatters';
import { useFeatureFlags, useModules, useShell, useShellBridge } from '@so360/shell-context';
import { insightApi } from '../services/insightApi';
import type { OverviewCardsResponse, OverviewPeriod, SegmentSummary } from '../types/insight';
import {
    PERIOD_LABEL, compareFromApi, compareToApi, periodFromRange, raisedText, visibleReports,
} from '../utils/overviewV2';
import { ExecutiveSummary } from '../components/overview/ExecutiveSummary';
import { QuestionCard } from '../components/overview/QuestionCard';
import { ReportsCard } from '../components/overview/ReportsCard';
import { useResolveAlert } from '../components/overview/useResolveAlert';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toDate = (t: Date): string => iso(t);

/** Period-to-date presets: each one maps back to the API's month | quarter | year. */
export const PERIOD_PRESETS: DateRangePreset[] = [
    { label: 'This month', getRange: (t) => ({ start: iso(new Date(t.getFullYear(), t.getMonth(), 1)), end: toDate(t) }) },
    { label: 'This quarter', getRange: (t) => ({ start: iso(new Date(t.getFullYear(), Math.floor(t.getMonth() / 3) * 3, 1)), end: toDate(t) }) },
    { label: 'This year', getRange: (t) => ({ start: iso(new Date(t.getFullYear(), 0, 1)), end: toDate(t) }) },
];

/** Drill-down link under each question card. Only routes that exist: no cash-forecast or pipeline report page yet, so those cards carry no link. */
export const CARD_LINKS: Record<string, { label: string; to: string }> = {
    profit: { label: 'Profit and loss', to: '/accounting/statements' },
    sales: { label: 'Sales report', to: '/crm/reports/sales' },
    delivery: { label: 'Fulfilment report', to: '/fulfillment/analytics' },
};

/** Board subtitle under each card title; period-based cards follow the selected period. */
const cardSubtitle = (key: string, period: string): string =>
    key === 'cash' ? 'Bank balance and the next 30 days' : key === 'pipeline' ? 'Open deals, weighted by stage' : period;

const CARD_ORDER = ['profit', 'cash', 'sales', 'pipeline', 'delivery'] as const;

/** /insight Overview v2 (flag submodule:insight:overview_v2): executive summary, five question cards, reports. */
export const InsightOverviewV2: React.FC = () => {
    const navigate = useNavigate();
    const shell = useShellBridge();
    const { currentOrg, businessSettings } = useShell() as any;
    const { isModuleEnabled } = useModules();
    const { isFeatureEnabled } = useFeatureFlags();
    const fmt = useFormatters({
        currency: businessSettings?.base_currency,
        locale: businessSettings?.document_language,
        timezone: businessSettings?.timezone,
    });

    const [period, setPeriod] = useState<OverviewPeriod>('month');
    const [compare, setCompare] = useState<'none' | 'previous_period' | 'last_year'>('previous_period');
    const [data, setData] = useState<OverviewCardsResponse | null>(null);
    const [segments, setSegments] = useState<SegmentSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const { requestResolve, dialog } = useResolveAlert(() => setReloadKey((k) => k + 1));

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [cards, segs] = await Promise.all([
                insightApi.getOverviewCards(period, compareToApi(compare)),
                insightApi.getSegments(),
            ]);
            setData(cards);
            setSegments(segs);
        } catch (err: any) {
            setError(err?.response?.data?.message || err?.message || 'Failed to load the overview');
        } finally {
            setLoading(false);
        }
    }, [period, compare]);

    useEffect(() => { void load(); }, [load]);

    const flagsLoaded = shell?.effectiveFlagsLoaded;
    const canRefresh = Boolean(flagsLoaded && (isFeatureEnabled('action:insight:ai_summary:regenerate') ?? true));
    const canViewSignals = Boolean(flagsLoaded && (isFeatureEnabled('submodule:insight:signals') ?? true));
    const canViewSummary = Boolean(flagsLoaded && (isFeatureEnabled('submodule:insight:ai_summary') ?? true));
    const canResolve = Boolean(flagsLoaded && (isFeatureEnabled('action:insight:signals:resolve') ?? true));
    const hasPermission = (code: string) => Boolean(shell?.hasPermission?.(code) ?? shell?.hasAnyPermission?.(code));
    const reports = useMemo(() => visibleReports(isModuleEnabled, hasPermission), [isModuleEnabled, shell]); // eslint-disable-line react-hooks/exhaustive-deps

    const range: DateRange = data ? { start: data.period.range.from, end: data.period.range.to } : { start: '', end: '' };
    const compareText = data?.compare.range ? `vs ${formatCompareRange({ start: data.compare.range.from, end: data.compare.range.to }, businessSettings?.document_language)}` : '';
    const formatters = { compactCurrency: (n: number) => fmt.formatCompactCurrency(n).replace(/^[^\d-]+/, ''), number: (n: number) => fmt.formatNumber(n) };

    const timeOf = (iso: string) => raisedText(iso, { timezone: businessSettings?.timezone, locale: businessSettings?.document_language, formatDate: fmt.formatDate, now: new Date(iso) });
    const raised = (iso: string) => raisedText(iso, { timezone: businessSettings?.timezone, locale: businessSettings?.document_language, formatDate: fmt.formatDate });

    const cards = data?.cards ?? {};
    const shownCards = CARD_ORDER.filter((k) => cards[k]);
    const visibleSegments = segments.filter((s) => s.visible !== false);
    const nothingToShow = !loading && !!data && shownCards.length === 0 && visibleSegments.length === 0 && reports.length === 0;
    const orgName = currentOrg?.name ?? '';
    const description = [orgName, data ? `as of ${timeOf(data.as_of)}` : ''].filter(Boolean).join(' · ');

    return (
        <>
            <DashboardPageTemplate
                trail={[]}
                title="Insight"
                description={description}
                loading={loading && !data}
                filters={
                    <>
                        <SegmentedControl
                            name="overview-period"
                            aria-label="Period"
                            value={period}
                            onChange={(v) => setPeriod(v as OverviewPeriod)}
                            options={[
                                { value: 'month', label: 'This month' },
                                { value: 'quarter', label: 'Quarter' },
                                { value: 'year', label: 'Year' },
                            ]}
                        />
                        <DateRangePicker
                            name="overview-range"
                            aria-label="Date range"
                            value={range}
                            presets={PERIOD_PRESETS}
                            onChange={(r) => {
                                const next = data ? periodFromRange(r.start, data.period.range.to) : null;
                                if (next) setPeriod(next);
                                else toast.info('Pick month, quarter or year to date');
                            }}
                            compare={{
                                locale: businessSettings?.document_language,
                                mode: compare,
                                options: [
                                    { value: 'previous_period', label: 'Previous period' },
                                    { value: 'last_year', label: 'Same days last year' },
                                    { value: 'none', label: 'No comparison' },
                                ],
                                onModeChange: (m) => setCompare(compareFromApi(compareToApi(m))),
                            }}
                        />
                    </>
                }
                bottom={
                    error ? (
                        <EmptyState title="Failed to load the overview" description={error} action={{ label: 'Retry', onClick: () => void load() }} />
                    ) : nothingToShow ? (
                        <EmptyState title="Nothing to analyse yet" description="Enable Accounting, CRM or Fulfilment to see your numbers here." />
                    ) : (
                        <Grid columns="auto" gap="md">
                            <Grid.Item span={12}>
                                <ExecutiveSummary
                                    segments={segments}
                                    canRefresh={canRefresh}
                                    canResolve={canResolve}
                                    canViewSummary={canViewSummary}
                                    canViewSignals={canViewSignals}
                                    formatTime={timeOf}
                                    formatRaised={raised}
                                    onNavigate={navigate}
                                    onResolve={(a) => requestResolve(a.id, a.title)}
                                    reloadKey={reloadKey}
                                />
                            </Grid.Item>
                            {shownCards.map((key) => {
                                const card = cards[key]!;
                                return (
                                    <Grid.Item key={key} span={4}>
                                        <QuestionCard
                                            card={card}
                                            subtitle={cardSubtitle(key, PERIOD_LABEL[period])}
                                            formatDate={fmt.formatDate}
                                            compareLabel={compareText}
                                            currency={fmt.currency}
                                            formatters={formatters}
                                            link={CARD_LINKS[key]}
                                            onNavigate={navigate}
                                        />
                                    </Grid.Item>
                                );
                            })}
                            <Grid.Item span={4}>
                                <ReportsCard reports={reports} onNavigate={navigate} />
                            </Grid.Item>
                        </Grid>
                    )
                }
            />
            {dialog}
        </>
    );
};
