import React from 'react';
import { Badge, Card, Link, Progress, Sparkline, Stack, SummaryRows } from '@so360/design-system';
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
    const points = [...(card.series ?? [])].sort((a, b) => a.t.localeCompare(b.t)).map((p) => p.v);
    const money = (m: { unit: string }) => (m.unit === 'currency' ? `${currency} ` : '');
    return (
        <Card
            title={card.title}
            name={`overview-${card.code}`}
            footer={link ? <Link href={link.to} onNavigate={onNavigate}>{`${link.label} →`}</Link> : undefined}
            data-testid={`overview-card-${card.code}`}
        >
            <Stack gap="inside">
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
                ]}
            />
            {points.length >= 2 && (
                <Sparkline
                    fluid
                    width={112}
                    height={40}
                    strokeWidth={1.6}
                    data={points}
                    label={`${headline.label} trend`}
                    data-testid={`overview-spark-${card.code}`}
                    className="h-nb-spark-lg"
                />
            )}
            {rest.map((m) => (
                <Stack key={m.key} gap="tight" data-testid={`overview-row-${m.key}`}>
                    <SummaryRows
                        rows={[{ key: m.key, label: m.label, emphasis: 'strong', value: (<>{formatMetric(m, formatters)} {delta(m.key, m.change_pct)}</>) }]}
                    />
                    {typeof m.share === 'number' && Number.isFinite(m.share) && (
                        <Progress size="thin" value={Math.round(Math.min(Math.max(m.share, 0), 1) * 100)} label={`${m.label} share`} />
                    )}
                </Stack>
            ))}
            </Stack>
        </Card>
    );
};
