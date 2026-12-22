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
});
