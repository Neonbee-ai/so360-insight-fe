import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { QuestionCard } from './QuestionCard';
import type { OverviewCard } from '../../types/insight';

const m = (key: string, value: number, extra: object = {}) => ({ key, label: key, value, unit: 'currency' as const, previous: null, change_pct: null, delta_abs: null, trend: null, ...extra });
const base = (over: Partial<OverviewCard> = {}): OverviewCard => ({ code: 'profit', title: 'Profit', question: 'Are we making money?', module_code: 'accounting', metrics: [m('net', 86400), m('revenue', 412300, { share: 0.69 }), m('costs', 43100)], ...over });
const f = { compactCurrency: (n: number) => `${n}`, number: (n: number) => `${n}` };
const render1 = (card: OverviewCard, extra: Partial<React.ComponentProps<typeof QuestionCard>> = {}) =>
    render(<QuestionCard card={card} subtitle="Month to date" currency="AED" formatters={f} formatDate={(d) => d} onNavigate={() => undefined} {...extra} />);

describe('QuestionCard (board pass, audit C17-C24, C39)', () => {
    it('Given a series / When rendered for Profit / Then the sparkline is drawn under the headline', () => {
        const series = Array.from({ length: 12 }, (_, i) => ({ t: new Date(Date.UTC(2026, 11, i + 1)).toISOString(), v: i }));
        render1(base({ series }));
        expect(screen.getByTestId('kpi-spark')).toBeInTheDocument();
    });
    it('Given the headline KpiCard / When rendered / Then it is bare (no card chrome) instead of overriding DS classes (IN-10)', () => {
        render1(base());
        expect(screen.getByTestId('overview-headline-profit')).toHaveAttribute('data-bare', 'true');
    });
    it('Given a series on a card that is not Profit / When rendered / Then there is no sparkline (board: Profit only)', () => {
        const series = Array.from({ length: 12 }, (_, i) => ({ t: new Date(Date.UTC(2026, 11, i + 1)).toISOString(), v: i }));
        render1(base({ code: 'sales', series }));
        expect(screen.queryByTestId('kpi-spark')).toBeNull();
    });
    it('Given an empty or missing series / When rendered / Then there is no sparkline', () => {
        const { unmount } = render1(base({ series: [] }));
        expect(screen.queryByTestId('kpi-spark')).toBeNull();
        unmount();
        render1(base());
        expect(screen.queryByTestId('kpi-spark')).toBeNull();
    });
    it('Given a metric with a share / When rendered / Then only that row shows its bar at that percentage', () => {
        render1(base());
        const bar = screen.getByRole('progressbar', { name: 'revenue share' });
        expect(bar).toHaveAttribute('aria-valuenow', '69');
        expect(screen.queryByRole('progressbar', { name: 'costs share' })).toBeNull();
    });
    it('Given the board header / When rendered / Then the subtitle sits under the title and the currency is a small prefix, not part of the value', () => {
        render1(base());
        expect(screen.getByText('Month to date')).toBeInTheDocument();
        expect(screen.getByTestId('kpi-prefix')).toHaveTextContent('AED');
    });
    it('Given a percent headline with delta_abs / When rendered / Then the change reads in points, not percent', () => {
        render1(base({ code: 'delivery', metrics: [m('on_time_rate', 93.5, { unit: 'percent', change_pct: -2.5, delta_abs: -2.3 })] }), { compareLabel: 'vs Nov' });
        expect(screen.getByTestId('kpi-delta-abs')).toHaveTextContent('2.3 pts');
        expect(screen.queryByTestId('kpi-delta-pct')).toBeNull();
    });
    it('Given a cash headline with delta_abs / When rendered / Then the change is an absolute amount', () => {
        render1(base({ code: 'cash', metrics: [m('cash_balance', 1280000, { delta_abs: 96400 })] }));
        expect(screen.getByTestId('kpi-delta-abs')).toHaveTextContent('96400');
    });
    it('Given a rise in a row where a rise is bad / When rendered / Then its chip has a spoken name with the direction and size', () => {
        render1(base({ metrics: [m('net', 1), m('expenses', 43100, { change_pct: 9 })] }), { compareLabel: 'vs Nov' });
        expect(screen.getByLabelText('up 9.0 percent vs Nov')).toBeInTheDocument();
    });
    it('Given cash in/out rows / When rendered / Then each bar has its own tone and an expected-balance row carries its date', () => {
        render1(base({ code: 'cash', metrics: [m('cash_balance', 1000), m('inflow_30d', 400, { share: 1 }), m('outflow_30d', 100, { share: 0.25 }), m('expected_balance', 1300, { label: 'Expected', caption: '2026-04-14' })] }));
        expect(screen.getByRole('progressbar', { name: 'inflow_30d share' })).toBeInTheDocument();
        expect(screen.getByText('Expected on 2026-04-14')).toBeInTheDocument();
    });
    it('Given a pipeline stage breakdown / When rendered / Then each stage shows its deal count and a share bar', () => {
        render1(base({ code: 'pipeline', metrics: [m('weighted_value', 2000)], breakdown: [{ key: 's1', label: 'Qualified', count: 14, value: 128000, share: 0.4 }] }));
        const row = screen.getByTestId('overview-stage-s1');
        expect(within(row).getByText('Qualified · 14 deals')).toBeInTheDocument();
        expect(within(row).getByRole('progressbar', { name: 'Qualified share' })).toHaveAttribute('aria-valuenow', '40');
    });
    it('Given a revenue row with a target / When rendered / Then the progress caption sits under it', () => {
        render1(base({ metrics: [m('net', 86400), m('revenue', 412300, { target: { value: 600000, progress_pct: 68.7 } })] }));
        expect(screen.getByTestId('overview-target')).toHaveTextContent('69% of 600000 target');
    });
    it('Given a gross margin row in points / When rendered / Then it reads as a percent with a points chip', () => {
        render1(base({ metrics: [m('net', 1), m('gross_margin', 31.4, { unit: 'percent', delta_abs: -1.2, change_pct: -3.7 })] }));
        const row = screen.getByTestId('overview-row-gross_margin');
        expect(within(row).getByText(/31\.4%/)).toBeInTheDocument();
        expect(within(row).getByText(/1\.2 pts/)).toBeInTheDocument();
    });
    it('Given a sales card with a top product / When rendered / Then the product name is the text headline with its revenue and the top customer is a row', () => {
        render1(base({
            code: 'sales',
            metrics: [m('won_value', 900), m('won_deals', 4, { unit: 'count' }), m('avg_deal', 225), m('top_product', 118600, { label: 'Top product', display_value: 'Aluminium profile 6063' }), m('top_customer', 29400, { label: 'Top customer', display_value: 'Al Noor Trading' })],
            breakdown: [{ key: 'p1', label: 'Aluminium profile 6063', count: 4, value: 118600, share: 0.6 }],
        }));
        expect(within(screen.getByTestId('overview-headline-sales')).getByText('Aluminium profile 6063')).toBeInTheDocument();
        expect(screen.getByTestId('overview-headline-revenue')).toHaveTextContent('118600 revenue');
        expect(within(screen.getByTestId('overview-row-top_customer')).getByText(/Al Noor Trading/)).toBeInTheDocument();
        expect(screen.queryByTestId('overview-row-won_value')).toBeNull();
        expect(screen.queryByTestId('overview-row-won_deals')).toBeNull();
        expect(screen.queryByTestId('overview-row-avg_deal')).toBeNull();
        const stage = screen.getByTestId('overview-stage-p1');
        expect(within(stage).getByText('Aluminium profile 6063')).toBeInTheDocument();
        expect(within(stage).queryByText(/deals/)).toBeNull();
    });
    it('Given late orders and items below reorder / When rendered / Then late orders carry a Late chip and both are count rows', () => {
        render1(base({ code: 'delivery', metrics: [m('on_time_rate', 95, { unit: 'percent' }), m('late_orders', 6, { unit: 'count', label: 'Orders late' }), m('below_reorder', 3, { unit: 'count', label: 'Items below reorder level' })] }));
        expect(within(screen.getByTestId('overview-row-late_orders')).getByText('Late')).toBeInTheDocument();
        expect(within(screen.getByTestId('overview-row-below_reorder')).queryByText('Late')).toBeNull();
    });
    it('Given sales, pipeline and delivery cards / When their bars render / Then each uses its module tone (audit C24)', () => {
        const { unmount } = render1(base({ code: 'sales', metrics: [m('revenue', 10), m('gross', 5, { share: 0.5 })] }));
        expect(screen.getByRole('progressbar', { name: 'gross share' })).toHaveAttribute('data-tone', 'sales');
        unmount();
        const p = render1(base({ code: 'pipeline', metrics: [m('weighted_value', 2000)], breakdown: [{ key: 's1', label: 'Qualified', count: 1, value: 10, share: 0.4 }] }));
        expect(screen.getByRole('progressbar', { name: 'Qualified share' })).toHaveAttribute('data-tone', 'crm');
        p.unmount();
        render1(base({ code: 'delivery', metrics: [m('on_time', 90, { unit: 'percent' }), m('late_orders', 2, { share: 0.2 })] }));
        expect(screen.getByRole('progressbar', { name: 'late_orders share' })).toHaveAttribute('data-tone', 'projects');
    });
    it('Given cash in/out bars / When rendered / Then they keep success and danger tones over the card tone', () => {
        render1(base({ code: 'cash', metrics: [m('cash_balance', 1000), m('inflow_30d', 400, { share: 1 }), m('outflow_30d', 100, { share: 0.25 })] }));
        expect(screen.getByRole('progressbar', { name: 'inflow_30d share' })).toHaveAttribute('data-tone', 'success');
        expect(screen.getByRole('progressbar', { name: 'outflow_30d share' })).toHaveAttribute('data-tone', 'danger');
    });
    it('Given overdue receivables above zero / When rendered / Then the row carries the Late chip; at zero it does not (audit C21)', () => {
        const { unmount } = render1(base({ code: 'cash', metrics: [m('cash_balance', 1000), m('overdue_receivables', 5200)] }));
        expect(within(screen.getByTestId('overview-row-overdue_receivables')).getByText('Late')).toBeInTheDocument();
        unmount();
        render1(base({ code: 'cash', metrics: [m('cash_balance', 1000), m('overdue_receivables', 0)] }));
        expect(within(screen.getByTestId('overview-row-overdue_receivables')).queryByText('Late')).toBeNull();
    });
});
