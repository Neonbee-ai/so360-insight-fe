import React from 'react';
import { Button, Card, Cluster, DotLabel, Link, Stack, SummaryRows, Text } from '@so360/design-system';
import type { Alert } from '../../types/insight';
import { SEVERITY_LABEL, SEVERITY_TONE, moduleLabel, primaryAction } from '../../utils/overviewV2';

export interface ActionAlertsPanelProps {
    alerts: Alert[];
    /** Total unresolved signals of the segment (the "All signals (n)" count). */
    total: number;
    canResolve: boolean;
    /** Raised time: "06:00" today, a short date otherwise. */
    formatRaised: (iso: string) => string;
    onNavigate: (to: string) => void;
    onResolve: (alert: Alert) => void;
}

/** "Action alerts" aside of the executive summary: top unresolved signals of the active segment. */
export const ActionAlertsPanel: React.FC<ActionAlertsPanelProps> = ({ alerts, total, canResolve, formatRaised, onNavigate, onResolve }) => (
    <Stack gap="tight" data-testid="action-alerts">
        <Cluster gap="tight" justify="between">
            <DotLabel tone="warning" data-testid="action-alerts-title">Action alerts</DotLabel>
            <Link href="/insight/signals" onNavigate={onNavigate}>{`All signals (${total}) →`}</Link>
        </Cluster>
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
                                label: <DotLabel size="md" tone={SEVERITY_TONE[a.severity] ?? 'neutral'}>{SEVERITY_LABEL[a.severity] ?? a.severity}</DotLabel>,
                                value: `${moduleLabel(a.module_code)} · ${formatRaised(a.created_at)}`,
                                tone: 'muted',
                            }]}
                        />
                        <Text as="p" wrap="normal">{a.title}</Text>
                        <Cluster gap="tight" justify="between">
                            <Cluster gap="tight">
                                {main && <Button size="sm" variant="primary" aria-label={`${main.label}: ${a.title}`} onClick={() => onNavigate(main.path)}>{main.label}</Button>}
                                {more && <Button size="sm" variant="secondary" aria-label={`${more.label}: ${a.title}`} onClick={() => onNavigate(more.path)}>{more.label}</Button>}
                            </Cluster>
                            {canResolve && <Button size="sm" variant="ghost" aria-label={`Resolve: ${a.title}`} onClick={() => onResolve(a)}>Resolve</Button>}
                        </Cluster>
                    </Stack>
                </Card>
            );
        })}
    </Stack>
);
