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
const INVERT = new Set(['expenses', 'overdue_receivables', 'open_payables', 'backorder_ratio', 'outflow_30d', 'late_orders', 'below_reorder']);
/** Money balances move in an absolute amount, percent metrics in points; everything else in percent. */
const ABSOLUTE = new Set(['cash_balance']);
/** Bar colour per row; every other row keeps the brand tone. */
/** Rows that carry the red "Late" chip while their value is above zero. */
const LATE_CHIP = new Set(['late_orders', 'overdue_receivables']);
/** Sales rows the board does not show under the top-product headline (revenue is already its caption). */
const SALES_HIDDEN = new Set(['won_value', 'won_deals', 'avg_deal']);
const BAR_TONE: Record<string, 'success' | 'danger'> = { inflow_30d: 'success', outflow_30d: 'danger' };
/** Module tone of the other bars (board: finance green, sales #1A85E0, pipeline #D6409F, projects #9547D6). */
const CARD_TONE: Record<string, 'finance' | 'sales' | 'crm' | 'projects'> = { profit: 'finance', sales: 'sales', pipeline: 'crm', delivery: 'projects' };

/** One overview question card: board header, headline block (label over value, delta), then the supporting rows. */
export const QuestionCard: React.FC<QuestionCardProps> = ({ card, subtitle, compareLabel, currency, formatters, formatDate, link, onNavigate }) => {
    // Sales leads with the top product as a text headline (board); every other card leads with its first metric.
    const textHeadline = card.code === 'sales' ? card.metrics.find((x) => x.key === 'top_product' && x.display_value) : undefined;
    const headline = textHeadline ?? card.metrics[0];
    if (!headline) return null;
    const rest = card.metrics.filter((x) => x !== headline && !(textHeadline && SALES_HIDDEN.has(x.key)));
    const pointsOrAbs = headline.unit === 'percent' || ABSOLUTE.has(headline.key);
    const abs = headline.delta_abs ?? null;
    const delta = !pointsOrAbs && headline.change_pct !== null ? Math.round(headline.change_pct * 10) / 10 : undefined;
    const deltaAbs = pointsOrAbs && abs !== null ? abs : undefined;
    const hasDelta = delta !== undefined || deltaAbs !== undefined;
    const rowLabel = (m: OverviewMetric) => (m.caption ? `${m.label} on ${formatDate(m.caption)}` : m.label);
    return (
        <Card
            title={card.title}
            description={subtitle}
            headerDivider={false}
            name={`overview-${card.code}`}
            footer={link ? <Link href={link.to} onNavigate={onNavigate}>{`${link.label} →`}</Link> : undefined}
            data-testid={`overview-card-${card.code}`}
        >
            <Stack gap="default">
                <KpiCard
                    name={`${card.code} headline`}
                    label={headline.label}
                    value={headline.value}
                    format={textHeadline ? () => textHeadline.display_value! : (n) => formatMetric({ unit: headline.unit, value: n }, formatters)}
                    prefix={headline.unit === 'currency' && !textHeadline ? currency : undefined}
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
                {textHeadline && <Text tone="muted" size="sm" as="p" data-testid="overview-headline-revenue">{`${formatters.compactCurrency(textHeadline.value)} revenue`}</Text>}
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
                                            {m.display_value ? `${m.display_value} · ${formatMetric(m, formatters)}` : formatMetric(m, formatters)}{' '}
                                            {LATE_CHIP.has(m.key) && m.value > 0 && <Badge tone="danger" size="sm">Late</Badge>}{' '}
                                            {d && <Badge tone={d.tone} size="sm" aria-label={`${d.aria}${compareLabel ? ` ${compareLabel}` : ''}`}><span aria-hidden="true">{d.text}</span></Badge>}
                                        </>
                                    ),
                                }]}
                            />
                            {m.target && (
                                <Text tone="muted" size="sm" as="p" data-testid="overview-target">{`${formatters.number(Math.round(m.target.progress_pct))}% of ${formatters.compactCurrency(m.target.value)} target`}</Text>
                            )}
                            {typeof m.share === 'number' && Number.isFinite(m.share) && (
                                <Progress size="thin" tone={BAR_TONE[m.key] ?? CARD_TONE[card.code]} value={Math.round(Math.min(Math.max(m.share, 0), 1) * 100)} label={`${m.label} share`} />
                            )}
                        </Stack>
                    );
                })}
                {(card.breakdown ?? []).map((s) => (
                    <Stack key={s.key} gap="tight" data-testid={`overview-stage-${s.key}`}>
                        <SummaryRows rows={[{ key: s.key, label: card.code === 'pipeline' ? `${s.label} · ${formatters.number(s.count)} deals` : s.label, value: formatters.compactCurrency(s.value), tone: 'muted' }]} />
                        <Progress size="thin" tone={CARD_TONE[card.code]} value={Math.round(Math.min(Math.max(s.share, 0), 1) * 100)} label={`${s.label} share`} />
                    </Stack>
                ))}
            </Stack>
        </Card>
    );
};
