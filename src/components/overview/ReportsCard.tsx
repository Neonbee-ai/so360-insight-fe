import React from 'react';
import { Card, Grid, Link, SummaryRows } from '@so360/design-system';
import type { ReportLink } from '../../utils/overviewV2';

export interface ReportsCardProps {
    reports: ReportLink[];
    onNavigate: (to: string) => void;
}

/** Reports shortcut card: one link per module report the caller can open. Renders nothing when none are allowed. */
export const ReportsCard: React.FC<ReportsCardProps> = ({ reports, onNavigate }) => {
    if (reports.length === 0) return null;
    return (
        <Card title="Reports" name="overview-reports" data-testid="overview-reports">
            <Grid columns="auto" gap="md">
                {reports.map((r) => (
                    <Grid.Item key={r.id} span={3}>
                        <SummaryRows
                            rows={[{ key: r.id, label: <Link href={r.to} onNavigate={onNavigate}>{r.label}</Link>, value: r.area, tone: 'muted' }]}
                        />
                    </Grid.Item>
                ))}
            </Grid>
        </Card>
    );
};
