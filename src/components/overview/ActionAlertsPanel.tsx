import React from 'react';
import { Badge, Button, Card, Cluster, Link, Stack, SummaryRows } from '@so360/design-system';
import type { Alert } from '../../types/insight';
import { SEVERITY_LABEL, SEVERITY_TONE, moduleLabel, primaryAction } from '../../utils/overviewV2';

export interface ActionAlertsPanelProps {
    alerts: Alert[];
    /** Total unresolved signals of the segment (the "All signals (n)" count). */
    total: number;
    canResolve: boolean;
    /** Raised time already formatted in the org timezone. */
    formatRaised: (iso: string) => string;
    onNavigate: (to: string) => void;
    onResolve: (alert: Alert) => void;
}

/** "Action alerts" aside of the executive summary: top unresolved signals of the active segment. */
export const ActionAlertsPanel: React.FC<ActionAlertsPanelProps> = ({ alerts, total, canResolve, formatRaised, onNavigate, onResolve }) => (
    <Stack gap="tight" data-testid="action-alerts">
        <SummaryRows
            rows={[{ key: 'h', label: 'Action alerts', emphasis: 'strong', value: <Link href="/insight/signals" onNavigate={onNavigate}>{`All signals (${total}) →`}</Link> }]}
        />
        {alerts.map((a) => {
            const main = primaryAction(a);
            const more = (a.recommended_actions ?? []).filter((x) => x.type === 'navigate' && x.path && x.path !== main?.path)[0];
            return (
                <Card key={a.id} padding="sm" name={`alert-${a.id}`} data-testid="action-alert">
                    <Stack gap="tight">
                        <SummaryRows
                            size="sm"
                            rows={[{
                                key: 'meta',
                                label: <Badge tone={SEVERITY_TONE[a.severity] ?? 'neutral'} size="sm">{SEVERITY_LABEL[a.severity] ?? a.severity}</Badge>,
                                value: `${moduleLabel(a.module_code)} · ${formatRaised(a.created_at)}`,
                                tone: 'muted',
                            }]}
                        />
                        <span className="text-nb-body text-fg">{a.title}</span>
                        <Cluster gap="tight">
                            {main && <Button size="sm" variant="primary" onClick={() => onNavigate(main.path)}>{main.label}</Button>}
                            {more && <Button size="sm" variant="secondary" onClick={() => onNavigate(more.path)}>{more.label}</Button>}
                            {canResolve && <Button size="sm" variant="ghost" onClick={() => onResolve(a)}>Resolve</Button>}
                        </Cluster>
                    </Stack>
                </Card>
            );
        })}
    </Stack>
);
