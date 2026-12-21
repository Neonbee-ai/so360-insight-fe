import React from 'react';
import { Badge, Card, Link, SummaryRows } from '@so360/design-system';
import type { OverviewCard } from '../../types/insight';
import { deltaText, deltaTone, formatMetric, type MetricFormatters } from '../../utils/overviewV2';

export interface QuestionCardProps {
    card: OverviewCard;
    /** "Month to date" etc. */
    periodLabel: string;
    /** "vs 1-19 Nov" caption; empty when comparison is off. */
    compareLabel?: string;
    currency: string;
    formatters: MetricFormatters;
    /** Drill-down link ("Profit and loss", "Cash flow forecast"). */
    link?: { label: string; to: string };
    onNavigate: (to: string) => void;
}

/** One overview question card (Profit, Cash, Sales, Pipeline, Delivery): headline number first, then the supporting metrics. */
export const QuestionCard: React.FC<QuestionCardProps> = ({ card, periodLabel, compareLabel, currency, formatters, link, onNavigate }) => {
    const [headline, ...rest] = card.metrics;
    if (!headline) return null;
    const delta = (key: string, pct: number | null) => {
        const text = deltaText(pct);
        return text ? <Badge tone={deltaTone(key, pct)} size="sm">{text}</Badge> : null;
    };
    const money = (m: { unit: string }) => (m.unit === 'currency' ? `${currency} ` : '');
    return (
        <Card
            title={card.title}
            name={`overview-${card.code}`}
            footer={link ? <Link href={link.to} onNavigate={onNavigate}>{`${link.label} →`}</Link> : undefined}
            data-testid={`overview-card-${card.code}`}
        >
            <SummaryRows
                rows={[
                    { key: 'period', label: periodLabel, value: card.question, tone: 'muted' },
                    {
                        key: headline.key,
                        label: headline.label,
                        emphasis: 'total',
                        value: (
                            <>
                                {money(headline)}{formatMetric(headline, formatters)}{' '}
                                {delta(headline.key, headline.change_pct)}
                                {compareLabel && headline.change_pct !== null ? ` ${compareLabel}` : ''}
                            </>
                        ),
                    },
                    ...rest.map((m) => ({
                        key: m.key,
                        label: m.label,
                        emphasis: 'strong' as const,
                        value: (<>{formatMetric(m, formatters)} {delta(m.key, m.change_pct)}</>),
                    })),
                ]}
            />
        </Card>
    );
};
