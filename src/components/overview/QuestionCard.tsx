import React from 'react';
import { Badge, Card, KpiCard, Link, Progress, Stack, SummaryRows, Text } from '@so360/design-system';
import type { OverviewCard, OverviewMetric } from '../../types/insight';
import { formatMetric, metricDelta, type MetricFormatters } from '../../utils/overviewV2';

export interface QuestionCardProps {
    card: OverviewCard;
    /** Board subtitle under the title ("Month to date", "Bank balance and the next 30 days"). */
    subtitle: string;
    /** "vs 1-19 Nov" caption; empty when comparison is off. */
    compareLabel?: string;
    currency: string;
    formatters: MetricFormatters;
    /** Org date format, used for the dated captions ("Expected on 18 Jan"). */
    formatDate: (iso: string) => string;
    /** Drill-down link ("Profit and loss"). */
    link?: { label: string; to: string };
    onNavigate: (to: string) => void;
}

/** A rise is bad news for these rows (costs, money owed). */
const INVERT = new Set(['expenses', 'overdue_receivables', 'open_payables', 'backorder_ratio', 'outflow_30d']);
/** Money balances move in an absolute amount, percent metrics in points; everything else in percent. */
const ABSOLUTE = new Set(['cash_balance']);
/** Bar colour per row; every other row keeps the brand tone. */
const BAR_TONE: Record<string, 'success' | 'danger'> = { inflow_30d: 'success', outflow_30d: 'danger' };

/** One overview question card: board header, headline block (label over value, delta), then the supporting rows. */
export const QuestionCard: React.FC<QuestionCardProps> = ({ card, subtitle, compareLabel, currency, formatters, formatDate, link, onNavigate }) => {
    const [headline, ...rest] = card.metrics;
    if (!headline) return null;
    const pointsOrAbs = headline.unit === 'percent' || ABSOLUTE.has(headline.key);
    const abs = headline.delta_abs ?? null;
    const delta = !pointsOrAbs && headline.change_pct !== null ? Math.round(headline.change_pct * 10) / 10 : undefined;
    const deltaAbs = pointsOrAbs && abs !== null ? abs : undefined;
    const hasDelta = delta !== undefined || deltaAbs !== undefined;
    const rowLabel = (m: OverviewMetric) => (m.caption ? `${m.label} on ${formatDate(m.caption)}` : m.label);
    return (
        <Card
            title={card.title}
            name={`overview-${card.code}`}
            footer={link ? <Link href={link.to} onNavigate={onNavigate}>{`${link.label} →`}</Link> : undefined}
            data-testid={`overview-card-${card.code}`}
        >
            <Stack gap="inside">
                <Text tone="muted" size="sm" as="p">{subtitle}</Text>
                <KpiCard
                    name={`${card.code} headline`}
                    label={headline.label}
                    value={headline.value}
                    format={(n) => formatMetric({ unit: headline.unit, value: n }, formatters)}
                    prefix={headline.unit === 'currency' ? currency : undefined}
                    delta={delta}
                    deltaAbs={deltaAbs}
                    formatDeltaAbs={headline.unit === 'percent' ? (n) => `${formatters.number(Math.round(Math.abs(n) * 10) / 10)} pts` : (n) => formatters.compactCurrency(Math.abs(n))}
                    invertDelta={INVERT.has(headline.key)}
                    deltaLabel={hasDelta ? compareLabel : undefined}
                    series={card.code === 'profit' ? card.series : undefined}
                    seriesLabel={`${headline.label} trend`}
                    valueSize="l"
                    className="border-0 p-0 rounded-none bg-transparent"
                    data-testid={`overview-headline-${card.code}`}
                />
                {rest.map((m) => {
                    const d = metricDelta(m, formatters);
                    return (
                        <Stack key={m.key} gap="tight" data-testid={`overview-row-${m.key}`}>
                            <SummaryRows
                                rows={[{
                                    key: m.key,
                                    label: rowLabel(m),
                                    emphasis: 'strong',
                                    value: (
                                        <>
                                            {formatMetric(m, formatters)}{' '}
                                            {d && <Badge tone={d.tone} size="sm" aria-label={`${d.aria}${compareLabel ? ` ${compareLabel}` : ''}`}><span aria-hidden="true">{d.text}</span></Badge>}
                                        </>
                                    ),
                                }]}
                            />
                            {typeof m.share === 'number' && Number.isFinite(m.share) && (
                                <Progress size="thin" tone={BAR_TONE[m.key]} value={Math.round(Math.min(Math.max(m.share, 0), 1) * 100)} label={`${m.label} share`} />
                            )}
                        </Stack>
                    );
                })}
                {(card.breakdown ?? []).map((s) => (
                    <Stack key={s.key} gap="tight" data-testid={`overview-stage-${s.key}`}>
                        <SummaryRows rows={[{ key: s.key, label: `${s.label} · ${formatters.number(s.count)} deals`, value: formatters.compactCurrency(s.value), tone: 'muted' }]} />
                        <Progress size="thin" value={Math.round(Math.min(Math.max(s.share, 0), 1) * 100)} label={`${s.label} share`} />
                    </Stack>
                ))}
            </Stack>
        </Card>
    );
};
