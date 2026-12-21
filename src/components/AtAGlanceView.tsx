import React, { useEffect, useState, useMemo } from 'react';
import { TrendingUp, TrendingDown, Minus, AlertCircle } from 'lucide-react';
import { getInsightIcon } from '../constants/iconMap';
import { AlertCard } from './AlertCard';
import { NeuraSummaryCard } from './NeuraSummaryCard';
import { toast, Card, Grid, Stack, EmptyState, KpiCard } from '@so360/design-system';
import { insightApi } from '../services/insightApi';
import { manufacturingApi, buildManufacturingHeaders } from '../services/manufacturingApi';
import type { SegmentSummary, Alert, AiSummarySections } from '../types/insight';
import { useModules, useFeatureFlags, useShellBridge, useShell } from '@so360/shell-context';
import { Factory } from 'lucide-react';

// Compact Manufacturing card for At-a-Glance — fetches summary directly from
// manufacturing-be (insight-be doesn't yet aggregate manufacturing metrics).
const ManufacturingAtAGlanceCard: React.FC<{ onClick: () => void }> = ({ onClick }) => {
    const { currentOrg, accessToken } = useShell();
    const [data, setData] = useState<any>(null);
    useEffect(() => {
        if (!currentOrg?.id) return;
        const headers = buildManufacturingHeaders(currentOrg.tenant_id || '', currentOrg.id, accessToken);
        manufacturingApi.getSummary(headers)
            .then(setData)
            // Detail is logged by manufacturingApi; the card just stays in its
            // neutral placeholder state and recovers on the next mount/poll.
            .catch(() => setData(null));
    }, [currentOrg?.id, currentOrg?.tenant_id, accessToken]);
    return (
        <KpiCard
            name="manufacturing"
            label="Manufacturing"
            onClick={onClick}
            className="h-full"
            icon={Factory}
            value={data ? data.mo_in_progress + data.mo_planned : '—'}
            hint={
                data ? (
                    <span className="flex items-center justify-between gap-2">
                        <span>open MOs · {data.wo_open} WOs open</span>
                        {data.scrap_pct > 3 && (
                            <span className="text-warning">scrap {data.scrap_pct.toFixed(1)}%</span>
                        )}
                    </span>
                ) : (
                    <span className="text-fg-subtle">Connecting…</span>
                )
            }
        />
    );
};

// All possible AI summary cards with their required modules
// Card appears only if at least one required module is enabled
const ALL_SUMMARY_CARD_CONFIGS = [
    { code: 'finance',   title: 'Financial Overview',  icon: 'DollarSign', color: 'blue'   as const, requiredModules: ['accounting'] },
    { code: 'revenue',   title: 'Revenue Overview',    icon: 'TrendingUp', color: 'green'  as const, requiredModules: ['crm', 'accounting', 'dailystore', 'inbox'] },
    { code: 'execution', title: 'Execution Overview',  icon: 'Briefcase',  color: 'purple' as const, requiredModules: ['projects', 'flow', 'procurement', 'dailystore'] },
    { code: 'delivery',  title: 'Delivery Overview',   icon: 'Package',    color: 'orange' as const, requiredModules: ['inventory', 'procurement', 'dailystore', 'fulfillment'] },
    { code: 'workforce', title: 'Workforce Overview',  icon: 'Users2',     color: 'blue'   as const, requiredModules: ['people', 'timesheet'] },
];

interface AtAGlanceViewProps {
    segments: SegmentSummary[];
    onSegmentClick: (segmentCode: string) => void;
}

interface NeuraSummary {
    type: string;
    segmentCode: string;
    title: string;
    icon: string;
    color: 'blue' | 'green' | 'purple' | 'orange';
    summary: string | null;
    sections: AiSummarySections | null;
    generatedAt: string | null;
    cached: boolean;
    degraded?: boolean;
    loading: boolean;
    regenerating: boolean;
    error: string | null;
}

export const AtAGlanceView: React.FC<AtAGlanceViewProps> = ({ segments, onSegmentClick }) => {
    const { isModuleEnabled } = useModules();
    const { isFeatureEnabled } = useFeatureFlags();
    const shell = useShellBridge();
    const flagsLoaded = shell?.effectiveFlagsLoaded;
    const canShowAiSummary = flagsLoaded && (isFeatureEnabled('action:insight:ai_summary') ?? true);
    const canRegenerate = flagsLoaded && (isFeatureEnabled('action:insight:ai_summary_regenerate') ?? true);
    const stripPrefix = (code: string) => code.replace('module:', '');
    const [criticalAlerts, setCriticalAlerts] = useState<Alert[]>([]);

    // Determine which summary cards to show based on enabled modules
    const visibleCardConfigs = useMemo(
        () => ALL_SUMMARY_CARD_CONFIGS.filter(card =>
            card.requiredModules.some(mod => isModuleEnabled(mod))
        ),
        [isModuleEnabled]
    );

    const [neuraSummaries, setNeuraSummaries] = useState<NeuraSummary[]>(() =>
        visibleCardConfigs.map(cfg => ({
            type: cfg.code,
            segmentCode: cfg.code,
            title: cfg.title,
            icon: cfg.icon,
            color: cfg.color,
            summary: null,
            sections: null,
            generatedAt: null,
            cached: false,
            loading: true,
            regenerating: false,
            error: null,
        }))
    );

    // Re-initialize summaries when visible cards change (module toggled)
    useEffect(() => {
        setNeuraSummaries(
            visibleCardConfigs.map(cfg => ({
                type: cfg.code,
                segmentCode: cfg.code,
                title: cfg.title,
                icon: cfg.icon,
                color: cfg.color,
                summary: null,
                sections: null,
                generatedAt: null,
                cached: false,
                loading: true,
                regenerating: false,
                error: null,
            }))
        );
    }, [visibleCardConfigs.map(c => c.code).join(',')]);

    useEffect(() => {
        fetchAtAGlanceData();
        if (canShowAiSummary) {
            fetchNeuraSummaries();
        }
    }, [canShowAiSummary]);

    // Only the critical-alerts strip is loaded here; the KPI wall and correlations panels were removed (PLAN 5.1).
    const fetchAtAGlanceData = async () => {
        try {
            const alertsResponse = await insightApi.getAlerts({ severity: 'critical,warning', unresolved_only: true, limit: 10 });
            setCriticalAlerts(alertsResponse.data.filter((s: any) => isModuleEnabled(stripPrefix(s.module_code || ''))));
        } catch (err) {
            console.error('Failed to fetch critical alerts:', err);
        }
    };

    const fetchNeuraSummaries = () => {
        // Fetch each visible summary independently for progressive loading
        visibleCardConfigs.forEach((cfg, index) => {
            fetchSingleNeuraSummary(cfg.code, index);
        });
    };

    const fetchSingleNeuraSummary = async (segmentCode: string, index: number) => {
        try {
            // Fetch from Insight BE via insightApi client (correct baseURL for all environments)
            const data = await insightApi.getAiSummary(segmentCode);

            setNeuraSummaries((prev) => {
                const updated = [...prev];
                updated[index] = {
                    ...updated[index],
                    summary: data.summary || null,
                    sections: data.sections || null,
                    generatedAt: data.generated_at || null,
                    cached: data.cached ?? false,
                    degraded: data.degraded ?? false,
                    loading: false,
                    error: null,
                };
                return updated;
            });
            if (data.generating) {
                insightApi.pollAiSummary(segmentCode, (d) => {
                    setNeuraSummaries((prev) => {
                        const updated = [...prev];
                        updated[index] = {
                            ...updated[index],
                            summary: d.summary || null,
                            sections: d.sections || null,
                            generatedAt: d.generated_at || null,
                            cached: d.cached ?? false,
                            degraded: d.degraded ?? false,
                            loading: false,
                            error: null,
                        };
                        return updated;
                    });
                });
            }
        } catch (err) {
            console.error(`Failed to fetch AI summary (${segmentCode}):`, err);
            setNeuraSummaries((prev) => {
                const updated = [...prev];
                updated[index] = {
                    ...updated[index],
                    summary: null,
                    sections: null,
                    generatedAt: null,
                    cached: false,
                    loading: false,
                    error: err instanceof Error ? err.message : 'Failed to load AI insights',
                };
                return updated;
            });
        }
    };

    const retryNeuraSummary = (index: number) => {
        setNeuraSummaries((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], loading: true, error: null };
            return updated;
        });
        fetchSingleNeuraSummary(neuraSummaries[index].segmentCode, index);
    };

    const regenerateNeuraSummary = async (index: number) => {
        const segmentCode = neuraSummaries[index].segmentCode;

        // Mark as regenerating (spinner on button, keep old summary visible)
        setNeuraSummaries((prev) => {
            const updated = [...prev];
            updated[index] = { ...updated[index], regenerating: true, error: null };
            return updated;
        });

        try {
            const data = await insightApi.regenerateAiSummary(segmentCode);

            setNeuraSummaries((prev) => {
                const updated = [...prev];
                updated[index] = {
                    ...updated[index],
                    summary: data.summary || null,
                    sections: data.sections || null,
                    generatedAt: data.generated_at || null,
                    cached: false,
                    degraded: data.degraded ?? false,
                    regenerating: false,
                    error: null,
                };
                return updated;
            });
        } catch (err) {
            console.error(`Failed to regenerate AI summary (${segmentCode}):`, err);
            setNeuraSummaries((prev) => {
                const updated = [...prev];
                updated[index] = {
                    ...updated[index],
                    regenerating: false,
                    error: err instanceof Error ? err.message : 'Regeneration failed',
                };
                return updated;
            });
        }
    };

    const getTrendIcon = (trend: 'up' | 'down' | 'stable') => {
        switch (trend) {
            case 'up':
                return <TrendingUp className="w-4 h-4 text-success" />;
            case 'down':
                return <TrendingDown className="w-4 h-4 text-danger" />;
            default:
                return <Minus className="w-4 h-4 text-fg-muted" />;
        }
    };

    const handleResolveAlert = async (alertId: string) => {
        try {
            await insightApi.resolveAlert(alertId, 'Resolved from the at-a-glance view');
            toast.success('Alert resolved');
            setCriticalAlerts((prev) => prev.filter((s) => s.id !== alertId));
        } catch (err) {
            console.error('Failed to resolve alert:', err);
        }
    };

    // No page-level busy state: segment cards render from props, KPIs/alerts fill in when
    // their (secondary) requests settle.
    return (
        <Stack gap="region">
            {/* Section 1: AI Executive Summary — hidden until flags resolve */}
            {flagsLoaded !== false && (canShowAiSummary ? (
                <Card title="AI Executive Summary">
                    <Grid>
                        {neuraSummaries.map((summary, index) => {
                            const cfg = visibleCardConfigs[index];
                            const segmentAlerts = cfg
                                ? criticalAlerts.filter(s =>
                                    cfg.requiredModules.some(mod =>
                                        (s.module_code || '').replace('module:', '') === mod
                                    )
                                  ).slice(0, 3)
                                : [];
                            return (
                                <Grid.Item key={summary.type} span={6}>
                                    <NeuraSummaryCard
                                        title={summary.title}
                                        icon={summary.icon}
                                        color={summary.color}
                                        summary={summary.summary}
                                        sections={summary.sections}
                                        signals={segmentAlerts}
                                        generatedAt={summary.generatedAt}
                                        cached={summary.cached}
                                        degraded={summary.degraded}
                                        loading={summary.loading}
                                        regenerating={summary.regenerating}
                                        error={summary.error}
                                        onRetry={() => retryNeuraSummary(index)}
                                        onRegenerate={canRegenerate ? () => regenerateNeuraSummary(index) : undefined}
                                    />
                                </Grid.Item>
                            );
                        })}
                    </Grid>
                </Card>
            ) : (
                <EmptyState
                    title="AI Executive Summary"
                    description="AI-powered executive summaries are available on Growth plans and above. Upgrade to Growth to unlock AI Summaries"
                />
            ))}

            {/* Section 2: Segment Summary Cards */}
            <Card title="Business segments">
                <Grid>
                    {segments.filter(s => s.visible !== false).map((segment) => (
                        <Grid.Item key={segment.segment_code} span={4}>
                            <KpiCard
                                name={segment.segment_code}
                                label={segment.segment_name}
                                icon={getInsightIcon(segment.icon_name) ?? undefined}
                                onClick={() => onSegmentClick(segment.segment_code)}
                                className="h-full"
                                value={segment.primary_kpi && segment.primary_kpi.value !== null ? segment.primary_kpi.value.toFixed(1) : '—'}
                                hint={
                                    <span className="flex items-center justify-between gap-2">
                                        <span>
                                            {segment.primary_kpi?.unit && <span className="mr-2">{segment.primary_kpi.unit}</span>}
                                            {segment.kpi_count} KPIs
                                            {segment.signal_count > 0 && (
                                                <span className="ml-2 text-warning">{segment.signal_count} alerts</span>
                                            )}
                                        </span>
                                        {getTrendIcon(segment.trend)}
                                    </span>
                                }
                            />
                        </Grid.Item>
                    ))}
                    {/* Manufacturing — composed locally; not yet served by insight-be */}
                    <Grid.Item span={4}>
                        <ManufacturingAtAGlanceCard onClick={() => onSegmentClick('manufacturing')} />
                    </Grid.Item>
                </Grid>
            </Card>

            {/* Section 4: Critical Alerts */}
            {criticalAlerts.length > 0 ? (
                <Card title={`Critical Alerts (${criticalAlerts.length})`}>
                    <Stack gap="tight">
                        {criticalAlerts.map((alert) => (
                            <AlertCard key={alert.id} alert={alert} onResolve={handleResolveAlert} />
                        ))}
                    </Stack>
                </Card>
            ) : (
                <EmptyState icon={AlertCircle} title="No critical alerts at this time" />
            )}
        </Stack>
    );
};
