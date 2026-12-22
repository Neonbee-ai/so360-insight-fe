import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import {
    Badge, Button, Cluster, DataTable, EmptyState, ListPageTemplate, Pagination, SegmentedControl, Text, TwoLineCell,
    type DataTableColumn, type FilterValues,
} from '@so360/design-system';
import { useFormatters } from '@so360/formatters';
import { useFeatureFlags, useModules, useShell, useShellBridge } from '@so360/shell-context';
import { insightApi } from '../services/insightApi';
import type { Alert, SegmentSummary } from '../types/insight';
import { BRIEF_SEGMENTS, SEVERITY_LABEL, SEVERITY_TONE, SIGNAL_MODULES, moduleLabel, primaryAction, raisedText, segmentLabel } from '../utils/overviewV2';
import { useResolveAlert } from '../components/overview/useResolveAlert';

const PAGE_SIZE = 25;
type SeverityTab = 'all' | 'critical' | 'warning' | 'info';
type StatusFilter = 'unresolved' | 'resolved' | 'all';

/** /insight/signals: every alert the caller may open, with severity tabs, status/segment/module filters and a required-note Resolve. */
export const SignalsPage: React.FC = () => {
    const navigate = useNavigate();
    const shell = useShellBridge();
    const { businessSettings } = useShell() as any;
    const { isModuleEnabled } = useModules();
    const { isFeatureEnabled } = useFeatureFlags();
    const fmt = useFormatters({
        currency: businessSettings?.base_currency,
        locale: businessSettings?.document_language,
        timezone: businessSettings?.timezone,
    });
    const flagsLoaded = shell?.effectiveFlagsLoaded;
    const canView = Boolean(flagsLoaded && (isFeatureEnabled('submodule:insight:signals') ?? true));
    const canResolve = Boolean(flagsLoaded && (isFeatureEnabled('action:insight:signals:resolve') ?? true));

    const [severity, setSeverity] = useState<SeverityTab>('all');
    const [status, setStatus] = useState<StatusFilter>('unresolved');
    const [filters, setFilters] = useState<FilterValues>({});
    const [segmentList, setSegmentList] = useState<SegmentSummary[]>([]);
    const [page, setPage] = useState(1);
    const [rows, setRows] = useState<Alert[]>([]);
    const [total, setTotal] = useState(0);
    const [counts, setCounts] = useState({ critical: 0, warning: 0, info: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const segment = (filters.segment as string) || '';
    const moduleCode = (filters.module as string) || '';

    const load = useCallback(async () => {
        if (!canView) return;
        setLoading(true);
        setError(null);
        try {
            const res = await insightApi.getAlerts({
                severity: severity === 'all' ? undefined : severity,
                status,
                segment: segment || undefined,
                module_code: moduleCode || undefined,
                page,
                limit: PAGE_SIZE,
            });
            setRows(res.data);
            setTotal(res.total);
            if (res.counts) setCounts(res.counts);
        } catch (err: any) {
            setError(err?.response?.data?.message || err?.message || 'Failed to load signals');
        } finally {
            setLoading(false);
        }
    }, [canView, severity, status, segment, moduleCode, page]);

    useEffect(() => { void load(); }, [load]);

    // Only the segments the org can see (a segment whose modules are all off is not offered).
    useEffect(() => {
        if (!canView) return;
        insightApi.getSegments().then(setSegmentList).catch(() => setSegmentList([]));
    }, [canView]);

    const { requestResolve, dialog } = useResolveAlert(() => load());

    const columns: DataTableColumn<Alert>[] = useMemo(() => [
        {
            key: 'severity',
            header: 'Severity',
            render: (a) => <Badge variant="muted" tone={SEVERITY_TONE[a.severity] ?? 'neutral'} size="sm">{SEVERITY_LABEL[a.severity] ?? a.severity}</Badge>,
        },
        {
            key: 'signal',
            header: 'Signal',
            render: (a) => (
                <TwoLineCell
                    wrap
                    emphasis="medium"
                    primary={a.title}
                    secondary={a.resolved_at
                        ? `Resolved by ${a.resolved_by_person?.name ?? 'Someone'}${a.resolution_note ? `: ${a.resolution_note}` : ''}`
                        : a.description}
                />
            ),
        },
        { key: 'module', header: 'Module', hideBelow: 'medium', render: (a) => moduleLabel(a.module_code) },
        { key: 'segment', header: 'Segment', hideBelow: 'medium', render: (a) => segmentLabel(a.segment) },
        { key: 'raised', header: 'Raised', hideBelow: 'medium', render: (a) => <Text tone="muted" size="sm" numeric>{raisedText(a.created_at, { timezone: businessSettings?.timezone, locale: businessSettings?.document_language, formatDate: fmt.formatDate })}</Text> },
        {
            key: 'action',
            header: 'Action',
            align: 'right',
            render: (a) => {
                const main = a.resolved_at ? null : primaryAction(a);
                const open = a.resolved_at ? null : (a.recommended_actions ?? []).find((x) => x.type === 'navigate' && x.path && x.path !== main?.path);
                return (
                    <Cluster gap="tight" justify="end">
                        {main && <Button size="sm" variant="primary" aria-label={`${main.label}: ${a.title}`} onClick={() => navigate(main.path)}>{main.label}</Button>}
                        {open && <Button size="sm" variant="secondary" aria-label={`${open.label}: ${a.title}`} onClick={() => navigate(open.path)}>{open.label}</Button>}
                        {!a.resolved_at && canResolve && <Button size="sm" variant="secondary" aria-label={`Resolve: ${a.title}`} onClick={() => requestResolve(a.id, a.title)}>Resolve</Button>}
                    </Cluster>
                );
            },
        },
    ], [fmt, navigate, businessSettings, canResolve, requestResolve]);

    if (flagsLoaded && !canView) {
        return (
            <ListPageTemplate trail={[]} title="Signals">
                <EmptyState
                    icon={AlertCircle}
                    title="Signals"
                    description="Signals, the alerts raised by rules across your modules, are available on a higher plan. Ask an admin to upgrade to unlock Signals."
                />
            </ListPageTemplate>
        );
    }

    const all = counts.critical + counts.warning + counts.info;
    const isEmpty = !loading && !error && rows.length === 0;

    return (
        <>
        <ListPageTemplate
            trail={[]}
            headerSecondaryActions={[<Button key="back" size="sm" variant="secondary" onClick={() => navigate('/insight')}>← Executive summary</Button>]}
            title="Signals"
            description="Alerts raised by rules across your modules. Each one has a recommended action; resolve it with a note when it is handled."
            loading={loading}
            loadingColumns={6}
            search={false}
            views={
                <>
                <SegmentedControl
                    name="signal-severity"
                    aria-label="Severity"
                    value={severity}
                    onChange={(v) => { setSeverity(v as SeverityTab); setPage(1); }}
                    options={[
                        { value: 'all', label: 'All', count: all },
                        { value: 'critical', label: 'Critical', count: counts.critical },
                        { value: 'warning', label: 'Warning', count: counts.warning },
                        { value: 'info', label: 'Info', count: counts.info },
                    ]}
                />
                <SegmentedControl
                    name="signal-status"
                    aria-label="Status"
                    value={status}
                    onChange={(v) => { setStatus(v as StatusFilter); setPage(1); }}
                    options={[
                        { value: 'unresolved', label: 'Unresolved' },
                        { value: 'resolved', label: 'Resolved' },
                        { value: 'all', label: 'All' },
                    ]}
                />
                </>
            }
            filterConfig={{
                quickFilters: true,
                values: filters,
                onChange: (v) => { setFilters(v); setPage(1); },
                onClear: () => { setFilters({}); setStatus('unresolved'); setPage(1); },
                fields: [
                    {
                        key: 'segment', label: 'Segment', type: 'select', quick: true,
                        options: BRIEF_SEGMENTS
                            .filter((b) => segmentList.length === 0 || segmentList.some((s) => s.segment_code === b.id && s.visible !== false))
                            .map((b) => ({ value: b.id, label: b.label })),
                    },
                    {
                        key: 'module', label: 'Module', type: 'select', quick: true,
                        options: SIGNAL_MODULES.filter((m) => isModuleEnabled(m)).map((m) => ({ value: `module:${m}`, label: moduleLabel(m) })),
                    },
                ],
            }}
            isEmpty={isEmpty}
            empty={
                <EmptyState
                    icon={AlertCircle}
                    title="No signals"
                    description={status === 'unresolved' ? 'Nothing needs attention right now.' : 'No signals match the current filters.'}
                />
            }
            pagination={total > PAGE_SIZE ? (
                <Pagination currentPage={page} totalPages={Math.ceil(total / PAGE_SIZE)} totalItems={total} pageSize={PAGE_SIZE} onPageChange={setPage} />
            ) : undefined}
            footer="Only signals from modules you can open are listed. Resolved signals stay for 90 days with who resolved them and the note."
        >
            {error ? (
                <EmptyState icon={AlertCircle} title="Failed to load signals" description={error} action={{ label: 'Retry', onClick: () => void load() }} />
            ) : (
                <DataTable
                    columns={columns}
                    rows={rows}
                    rowKey={(a) => a.id}
                />
            )}
        </ListPageTemplate>
        {dialog}
        </>
    );
};
