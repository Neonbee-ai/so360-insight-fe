import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BriefCard } from '@so360/design-system';
import { insightApi } from '../../services/insightApi';
import type { Alert, SegmentSummary, StructuredAiSummary } from '../../types/insight';
import { buildBriefSegments } from '../../utils/overviewV2';
import { ActionAlertsPanel } from './ActionAlertsPanel';

export interface ExecutiveSummaryProps {
    segments: SegmentSummary[];
    canRefresh: boolean;
    canResolve: boolean;
    formatDateTime: (iso: string) => string;
    onNavigate: (to: string) => void;
    onResolve: (alert: Alert) => void;
    /** Bumped by the page after a signal is resolved so the aside reloads. */
    reloadKey: number;
}

/** Row 1 of the overview: segment tabs (visible segments only), position + up to 2 issues, and the segment's top action alerts. */
export const ExecutiveSummary: React.FC<ExecutiveSummaryProps> = ({ segments, canRefresh, canResolve, formatDateTime, onNavigate, onResolve, reloadKey }) => {
    const [summaries, setSummaries] = useState<Record<string, StructuredAiSummary | undefined>>({});
    const [active, setActive] = useState<string | undefined>(undefined);
    const [refreshing, setRefreshing] = useState(false);
    const [alerts, setAlerts] = useState<{ rows: Alert[]; total: number }>({ rows: [], total: 0 });

    const visibleCodes = useMemo(() => segments.filter((s) => s.visible !== false).map((s) => s.segment_code).join(','), [segments]);

    useEffect(() => {
        let cancelled = false;
        visibleCodes.split(',').filter(Boolean).forEach((code) => {
            insightApi.getStructuredSummary(code)
                .then((data) => { if (!cancelled) setSummaries((prev) => ({ ...prev, [code]: data })); })
                .catch(() => undefined);
        });
        return () => { cancelled = true; };
    }, [visibleCodes]);

    const briefSegments = useMemo(() => buildBriefSegments(segments, summaries), [segments, summaries]);
    const current = briefSegments.find((s) => s.id === active)?.id ?? briefSegments[0]?.id;

    useEffect(() => {
        if (!current) return;
        let cancelled = false;
        insightApi.getAlerts({ segment: current, status: 'unresolved', limit: 2 })
            .then((r) => { if (!cancelled) setAlerts({ rows: r.data, total: r.total }); })
            .catch(() => { if (!cancelled) setAlerts({ rows: [], total: 0 }); });
        return () => { cancelled = true; };
    }, [current, reloadKey]);

    const refresh = useCallback(async () => {
        if (!current) return;
        setRefreshing(true);
        try {
            const data = await insightApi.regenerateAiSummary(current);
            setSummaries((prev) => ({ ...prev, [current]: data }));
        } catch {
            /* the API client already toasted the failure */
        } finally {
            setRefreshing(false);
        }
    }, [current]);

    if (briefSegments.length === 0) return null;
    const sum = current ? summaries[current] : undefined;
    const generatedAt = sum?.generated_at
        ? `Generated ${formatDateTime(sum.generated_at)}${sum.next_refresh_at ? ` · next refresh ${formatDateTime(sum.next_refresh_at)}` : ''}`
        : undefined;

    return (
        <BriefCard
            title="Executive summary"
            description="Neura reads each segment's data and writes where you stand, the top issues and one fix for each. Segments follow your enabled modules."
            segments={briefSegments.map((s) => ({
                ...s,
                issues: s.issues.map((i) => ({
                    id: i.id,
                    issue: i.issue,
                    solution: i.solution,
                    action: i.action ? { label: i.action.label, onClick: () => onNavigate(i.action!.href) } : undefined,
                })),
            }))}
            segment={current}
            onSegmentChange={setActive}
            aside={
                <ActionAlertsPanel
                    alerts={alerts.rows}
                    total={alerts.total}
                    canResolve={canResolve}
                    formatRaised={formatDateTime}
                    onNavigate={onNavigate}
                    onResolve={onResolve}
                />
            }
            generatedAt={generatedAt}
            onRefresh={canRefresh ? refresh : undefined}
            refreshing={refreshing}
        />
    );
};
