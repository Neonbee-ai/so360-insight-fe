import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BriefCard, EmptyState } from '@so360/design-system';
import { insightApi } from '../../services/insightApi';
import type { Alert, SegmentSummary, StructuredAiSummary } from '../../types/insight';
import { buildBriefSegments, summaryFooter } from '../../utils/overviewV2';
import { ActionAlertsPanel } from './ActionAlertsPanel';

export interface ExecutiveSummaryProps {
    segments: SegmentSummary[];
    canRefresh: boolean;
    canResolve: boolean;
    /** submodule:insight:ai_summary: without it the card says so instead of showing empty tabs. */
    canViewSummary: boolean;
    /** submodule:insight:signals: without it the Action alerts aside is not rendered (no dead "All signals (0)" link). */
    canViewSignals: boolean;
    /** Time of day ("06:00") in the org timezone. */
    formatTime: (iso: string) => string;
    /** Short date in the org format and timezone ("19 Dec"), for the footer's "from data to". */
    formatDay: (iso: string) => string;
    /** Raised time of an alert: time today, short date otherwise. */
    formatRaised: (iso: string) => string;
    onNavigate: (to: string) => void;
    onResolve: (alert: Alert) => void;
    /** Bumped by the page after a signal is resolved so the aside reloads. */
    reloadKey: number;
}

/** Row 1 of the overview: segment tabs (visible segments only), position + up to 2 issues, and the segment's top action alerts. */
export const ExecutiveSummary: React.FC<ExecutiveSummaryProps> = ({ segments, canRefresh, canResolve, canViewSummary, canViewSignals, formatTime, formatDay, formatRaised, onNavigate, onResolve, reloadKey }) => {
    const [summaries, setSummaries] = useState<Record<string, StructuredAiSummary | undefined>>({});
    const [active, setActive] = useState<string | undefined>(undefined);
    const [refreshing, setRefreshing] = useState(false);
    const [announce, setAnnounce] = useState('');
    const [status, setStatus] = useState<Record<string, 'loading' | 'error'>>({});
    const [alerts, setAlerts] = useState<{ rows: Alert[]; total: number }>({ rows: [], total: 0 });

    const visibleCodes = useMemo(() => segments.filter((s) => s.visible !== false).map((s) => s.segment_code).join(','), [segments]);

    useEffect(() => {
        if (!canViewSummary) return;
        let cancelled = false;
        visibleCodes.split(',').filter(Boolean).forEach((code) => {
            setStatus((prev) => ({ ...prev, [code]: 'loading' }));
            insightApi.getStructuredSummary(code)
                .then((data) => {
                    if (cancelled) return;
                    setSummaries((prev) => ({ ...prev, [code]: data }));
                    setStatus((prev) => { const { [code]: _done, ...left } = prev; return left; });
                })
                .catch(() => { if (!cancelled) setStatus((prev) => ({ ...prev, [code]: 'error' })); });
        });
        return () => { cancelled = true; };
    }, [visibleCodes, canViewSummary]);

    const briefSegments = useMemo(() => buildBriefSegments(segments, summaries), [segments, summaries]);
    const current = briefSegments.find((s) => s.id === active)?.id ?? briefSegments[0]?.id;

    useEffect(() => {
        if (!current || !canViewSignals) return;
        let cancelled = false;
        insightApi.getAlerts({ segment: current, status: 'unresolved', limit: 2 })
            .then((r) => { if (!cancelled) setAlerts({ rows: r.data, total: r.total }); })
            .catch(() => { if (!cancelled) setAlerts({ rows: [], total: 0 }); });
        return () => { cancelled = true; };
    }, [current, reloadKey, canViewSignals]);

    const refresh = useCallback(async () => {
        if (!current) return;
        setRefreshing(true);
        try {
            const data = await insightApi.regenerateAiSummary(current);
            setSummaries((prev) => ({ ...prev, [current]: data }));
            setStatus((prev) => { const { [current]: _done, ...left } = prev; return left; });
            setAnnounce('Summary updated');
        } catch {
            /* the API client already toasted the failure */
        } finally {
            setRefreshing(false);
        }
    }, [current]);

    if (!canViewSummary) {
        return <EmptyState title="Executive summary" description="Neura's written summary is available on a higher plan. Ask an admin to upgrade to unlock it." />;
    }
    if (briefSegments.length === 0) return null;
    const sum = current ? summaries[current] : undefined;
    const generatedAt = sum ? summaryFooter(sum, formatTime, formatDay) : undefined;
    const state = current ? status[current] : undefined;
    const stateText = sum?.generating
        ? 'Neura is writing this summary…'
        : state === 'error' && !sum ? "Couldn't load the summary. Use Refresh now to try again."
        : state === 'loading' && !sum ? 'Loading the summary…' : undefined;

    return (
        <>
        <span className="sr-only" role="status" aria-live="polite" data-testid="summary-announce">{announce}</span>
        <BriefCard
            title="Executive summary"
            description="Neura reads each segment's data and writes where you stand, the top issues and one fix for each. Segments follow your enabled modules."
            segments={briefSegments.map((s) => ({
                ...s,
                position: s.id === current && stateText && !s.position ? stateText : s.position,
                issues: s.issues.map((i) => ({
                    id: i.id,
                    issue: i.issue,
                    solution: i.solution,
                    action: i.action ? { label: i.action.label, onClick: () => onNavigate(i.action!.href) } : undefined,
                })),
            }))}
            segment={current}
            onSegmentChange={setActive}
            aside={canViewSignals ? (
                <ActionAlertsPanel
                    alerts={alerts.rows}
                    total={alerts.total}
                    canResolve={canResolve}
                    formatRaised={formatRaised}
                    onNavigate={onNavigate}
                    onResolve={onResolve}
                />
            ) : undefined}
            generatedAt={generatedAt}
            onRefresh={canRefresh ? refresh : undefined}
            refreshing={refreshing}
        />
        </>
    );
};
