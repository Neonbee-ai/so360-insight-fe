import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import {
    Badge, Button, Cluster, DataTable, EmptyState, ListPageTemplate, Pagination, SegmentedControl, toast,
    type DataTableColumn, type FilterValues,
} from '@so360/design-system';
import { useFormatters } from '@so360/formatters';
import { useFeatureFlags, useModules, useShell, useShellBridge } from '@so360/shell-context';
import { insightApi } from '../services/insightApi';
import type { Alert } from '../types/insight';
import { BRIEF_SEGMENTS, SEVERITY_LABEL, SEVERITY_TONE, moduleLabel, primaryAction, segmentLabel } from '../utils/overviewV2';
import { ResolveSignalModal } from '../components/overview/ResolveSignalModal';

const PAGE_SIZE = 25;
type SeverityTab = 'all' | 'critical' | 'warning' | 'info';
type StatusFilter = 'unresolved' | 'resolved' | 'all';

/** Modules that raise signals (module_code -> shell module id). */
const SIGNAL_MODULES = ['accounting', 'crm', 'projects', 'inventory', 'procurement', 'fulfillment', 'timesheet', 'people', 'flow', 'dailystore'];

/** /insight/signals: every alert the caller may open, with severity tabs, status/segment/module filters and a required-note Resolve. */
export const SignalsPage: React.FC = () => {
    const navigate = useNavigate();
    const shell = useShellBridge();
    const { businessSettings } = useShell() as any;
    const { isModuleEnabled } = useModules();
    const { isFeatureEnabled } = useFeatureFlags();
    const fmt = useFormatters({
        currency: businessSettings?.base_currency || 'USD',
        locale: businessSettings?.document_language || 'en-US',
        timezone: businessSettings?.timezone || 'UTC',
    });
    const flagsLoaded = shell?.effectiveFlagsLoaded;
    const canView = Boolean(flagsLoaded && (isFeatureEnabled('submodule:insight:signals') ?? true));
    const canResolve = Boolean(flagsLoaded && (isFeatureEnabled('action:insight:signals:resolve') ?? true));

    const [severity, setSeverity] = useState<SeverityTab>('all');
    const [filters, setFilters] = useState<FilterValues>({ status: 'unresolved' });
    const [page, setPage] = useState(1);
    const [rows, setRows] = useState<Alert[]>([]);
    const [total, setTotal] = useState(0);
    const [counts, setCounts] = useState({ critical: 0, warning: 0, info: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [resolving, setResolving] = useState<Alert | null>(null);
    const [resolveBusy, setResolveBusy] = useState(false);

    const status = (filters.status as StatusFilter) || 'unresolved';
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

    const confirmResolve = async (note: string) => {
        if (!resolving) return;
        setResolveBusy(true);
        try {
            await insightApi.resolveAlert(resolving.id, note);
            toast.success('Signal resolved');
            setResolving(null);
            await load();
        } catch {
            /* the API client already toasted the failure */
        } finally {
            setResolveBusy(false);
        }
    };

    const columns: DataTableColumn<Alert>[] = useMemo(() => [
        {
            key: 'severity',
            header: 'Severity',
            render: (a) => <Badge tone={SEVERITY_TONE[a.severity] ?? 'neutral'} size="sm">{SEVERITY_LABEL[a.severity] ?? a.severity}</Badge>,
        },
        {
            key: 'signal',
            header: 'Signal',
            render: (a) => (
                <>
                    <span className="block font-medium text-fg">{a.title}</span>
                    <span className="block text-nb-caption text-fg-muted">
                        {a.resolved_at
                            ? `Resolved by ${a.resolved_by_person?.name ?? 'a teammate'}${a.resolution_note ? `: ${a.resolution_note}` : ''}`
                            : a.description}
                    </span>
                </>
            ),
        },
        { key: 'module', header: 'Module', hideBelow: 'medium', render: (a) => moduleLabel(a.module_code) },
        { key: 'segment', header: 'Segment', hideBelow: 'medium', render: (a) => segmentLabel(a.segment) },
        { key: 'raised', header: 'Raised', hideBelow: 'medium', render: (a) => fmt.formatDateTime(a.created_at) },
        {
            key: 'action',
            header: 'Action',
            align: 'right',
            render: (a) => {
                const main = a.resolved_at ? null : primaryAction(a);
                const open = a.resolved_at ? null : (a.recommended_actions ?? []).find((x) => x.type === 'navigate' && x.path && x.path !== main?.path);
                return (
                    <Cluster gap="tight" justify="end">
                        {main && <Button size="sm" variant="primary" onClick={() => navigate(main.path)}>{main.label}</Button>}
                        {open && <Button size="sm" variant="secondary" onClick={() => navigate(open.path)}>{open.label}</Button>}
                    </Cluster>
                );
            },
        },
    ], [fmt, navigate]);

    if (flagsLoaded && !canView) {
        return (
            <ListPageTemplate trail={[]} title="Signals">
                <EmptyState
                    icon={AlertCircle}
                    title="Signals"
                    description="Signals, the alerts raised by rules across your modules, are available on Growth plans and above. Upgrade to Growth to unlock Signals."
                />
            </ListPageTemplate>
        );
    }

    const all = counts.critical + counts.warning + counts.info;
    const isEmpty = !loading && !error && rows.length === 0;

    return (
        <>
        <ListPageTemplate
            trail={[{ label: 'Executive summary', to: '/insight' }]}
            title="Signals"
            description="Alerts raised by rules across your modules. Each one has a recommended action; resolve it with a note when it is handled."
            loading={loading}
            loadingColumns={6}
            search={false}
            views={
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
            }
            filterConfig={{
                quickFilters: true,
                values: filters,
                onChange: (v) => { setFilters(v); setPage(1); },
                onClear: () => { setFilters({ status: 'unresolved' }); setPage(1); },
                fields: [
                    {
                        key: 'status', label: 'Status', type: 'select', quick: true,
                        options: [{ value: 'unresolved', label: 'Unresolved' }, { value: 'resolved', label: 'Resolved' }, { value: 'all', label: 'All' }],
                    },
                    { key: 'segment', label: 'Segment', type: 'select', quick: true, options: BRIEF_SEGMENTS.map((s) => ({ value: s.id, label: s.label })) },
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
                    rowActions={(a) => (a.resolved_at || !canResolve ? [] : [{ label: 'Resolve', onSelect: () => setResolving(a) }])}
                />
            )}
        </ListPageTemplate>
        <ResolveSignalModal
            open={resolving !== null}
            signalTitle={resolving?.title}
            busy={resolveBusy}
            onClose={() => setResolving(null)}
            onConfirm={confirmResolve}
        />
        </>
    );
};
