import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { QuestionCard } from './QuestionCard';
import type { OverviewCard } from '../../types/insight';

const m = (key: string, value: number, extra: object = {}) => ({ key, label: key, value, unit: 'currency' as const, previous: null, change_pct: null, trend: null, ...extra });
const base = (over: Partial<OverviewCard> = {}): OverviewCard => ({ code: 'profit', title: 'Profit', question: 'Are we making money?', module_code: 'accounting', metrics: [m('net', 86400), m('revenue', 412300, { share: 0.69 }), m('costs', 43100)], ...over });
const f = { compactCurrency: (n: number) => `${n}`, number: (n: number) => `${n}` };
const render1 = (card: OverviewCard) => render(<QuestionCard card={card} periodLabel="Month to date" currency="AED" formatters={f} onNavigate={() => undefined} />);

describe('QuestionCard (S8c board pass)', () => {
    it('Given a series of 12 points / When rendered / Then a sparkline is drawn under the headline', () => {
        const series = Array.from({ length: 12 }, (_, i) => ({ t: new Date(Date.UTC(2026, 11, i + 1)).toISOString(), v: i }));
        render1(base({ series }));
        expect(screen.getByTestId('overview-spark-profit')).toBeInTheDocument();
    });
    it('Given an empty or missing series / When rendered / Then there is no sparkline', () => {
        const { unmount } = render1(base({ series: [] }));
        expect(screen.queryByTestId('overview-spark-profit')).toBeNull();
        unmount();
        render1(base());
        expect(screen.queryByTestId('overview-spark-profit')).toBeNull();
    });
    it('Given a metric with a share / When rendered / Then only that row shows its bar at that percentage', () => {
        render1(base());
        const bar = screen.getByRole('progressbar', { name: 'revenue share' });
        expect(bar).toHaveAttribute('aria-valuenow', '69');
        expect(screen.queryByRole('progressbar', { name: 'costs share' })).toBeNull();
    });
});
