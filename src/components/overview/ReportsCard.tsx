import React from 'react';
import { Card, Link, SummaryRows } from '@so360/design-system';
import type { ReportLink } from '../../utils/overviewV2';

export interface ReportsCardProps {
    reports: ReportLink[];
    onNavigate: (to: string) => void;
}

/** Reports shortcut card: a single-column list, one row per module report the caller can open. Renders nothing when none are allowed. */
export const ReportsCard: React.FC<ReportsCardProps> = ({ reports, onNavigate }) => {
    if (reports.length === 0) return null;
    return (
        <Card title="Reports" headerDivider={false} name="overview-reports" data-testid="overview-reports">
            <SummaryRows
                rows={reports.map((r) => ({
                    key: r.id,
                    label: <Link variant="muted" href={r.to} onNavigate={onNavigate}>{r.label}</Link>,
                    value: r.area,
                    tone: 'muted' as const,
                }))}
            />
        </Card>
    );
};
