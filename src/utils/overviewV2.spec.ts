import { describe, it, expect } from 'vitest';
import {
    buildBriefSegments, compareFromApi, compareToApi, deltaText, deltaTone, formatMetric, moduleLabel,
    cardSubtitle, metricDelta, periodFromRange, primaryAction, raisedText, summaryFooter, visibleReports, SIGNAL_MODULES,
} from './overviewV2';

describe('deltaTone / deltaText', () => {
    it('Given revenue rises / When the delta is toned / Then it is success', () => {
        expect(deltaTone('revenue', 6.1)).toBe('success');
    });
    it('Given overdue receivables rise / When the delta is toned / Then it is danger (a rise is bad news)', () => {
        expect(deltaTone('overdue_receivables', 12)).toBe('danger');
    });
    it('Given expenses fall / When the delta is toned / Then it is success', () => {
        expect(deltaTone('expenses', -4)).toBe('success');
    });
    it('Given no comparison / When toned and worded / Then neutral and no text', () => {
        expect(deltaTone('revenue', null)).toBe('neutral');
        expect(deltaText(null)).toBeNull();
    });
    it('Given +6.14 and -1.2 and 0 / When worded / Then arrows with one decimal, or "flat"', () => {
        expect(deltaText(6.14)).toBe('▲ 6.1%');
        expect(deltaText(-1.2)).toBe('▼ 1.2%');
        expect(deltaText(0)).toBe('flat');
    });
});

describe('formatMetric', () => {
    const f = { compactCurrency: (n: number) => `C${n}`, number: (n: number) => `N${n}` };
    it('Given each unit / When formatted / Then currency is compact, percent uses the org number format at one decimal, count is a number', () => {
        expect(formatMetric({ unit: 'currency', value: 86400 }, f)).toBe('C86400');
        expect(formatMetric({ unit: 'percent', value: 91.24 }, f)).toBe('N91.2%');
        expect(formatMetric({ unit: 'count', value: 6 }, f)).toBe('N6');
    });
});

describe('compare mapping', () => {
    it('Given DS compare modes / When mapped to the API / Then previous_period -> prev_period and target -> none', () => {
        expect(compareToApi('previous_period')).toBe('prev_period');
        expect(compareToApi('last_year')).toBe('last_year');
        expect(compareToApi('target')).toBe('none');
        expect(compareFromApi('prev_period')).toBe('previous_period');
    });
});

describe('periodFromRange', () => {
    it('Given ranges starting on a period boundary ending today / When mapped / Then month, quarter, year', () => {
        expect(periodFromRange('2026-12-01', '2026-12-19')).toBe('month');
        expect(periodFromRange('2026-10-01', '2026-12-19')).toBe('quarter');
        expect(periodFromRange('2026-01-01', '2026-12-19')).toBe('year');
    });
    it('Given an arbitrary start / When mapped / Then null (ignored)', () => {
        expect(periodFromRange('2026-11-15', '2026-12-19')).toBeNull();
    });
});

describe('buildBriefSegments', () => {
    const segs = [
        { segment_code: 'finance', visible: true },
        { segment_code: 'revenue', visible: false },
        { segment_code: 'workforce' },
    ];
    it('Given the server hides Revenue / When tabs are built / Then Revenue is absent and an unknown flag counts as visible', () => {
        const tabs = buildBriefSegments(segs, {});
        expect(tabs.map((t) => t.id)).toEqual(['finance', 'workforce']);
    });
    it('Given 3 issues returned / When built / Then at most 2 are kept and the count is the issue count', () => {
        const issue = (n: number) => ({ text: `i${n}`, solution: `s${n}`, action: n === 1 ? { label: 'Go', href: '/crm' } : null });
        const [fin] = buildBriefSegments(segs, { finance: { current_position: 'pos', issues: [issue(1), issue(2), issue(3)] } });
        expect(fin.count).toBe(2);
        expect(fin.position).toBe('pos');
        expect(fin.issues[0].action).toEqual({ label: 'Go', href: '/crm' });
        expect(fin.issues[1].action).toBeUndefined();
    });
});

describe('primaryAction / moduleLabel', () => {
    it('Given a navigate and a trigger action / When the primary is chosen / Then the first navigate action', () => {
        const a = { recommended_actions: [{ label: 'Run', path: '/x', type: 'trigger' as const }, { label: 'Open invoice', path: '/accounting/invoices', type: 'navigate' as const }] };
        expect(primaryAction(a)).toEqual({ label: 'Open invoice', path: '/accounting/invoices' });
        expect(primaryAction({})).toBeNull();
    });
    it('Given module codes / When labelled / Then CRM keeps its caps', () => {
        expect(moduleLabel('module:crm')).toBe('CRM');
        expect(moduleLabel('module:accounting')).toBe('Accounting');
        expect(moduleLabel(undefined)).toBe('');
    });
});

describe('visibleReports', () => {
    it('Given only accounting enabled and reports.view granted / When reports are listed / Then only accounting reports whose permission is held remain (vat needs compliance.read)', () => {
        const got = visibleReports((m) => m === 'accounting', (p) => p === 'reports.view');
        expect(got.map((r) => r.id)).toEqual(['pnl', 'balance']);
    });
    it('Given nothing allowed / When listed / Then empty', () => {
        expect(visibleReports(() => false, () => true)).toEqual([]);
    });
});

describe('metricDelta (audit C19, C39)', () => {
    const f = { compactCurrency: (n: number) => `${n / 1000}k`, number: (n: number) => `${n}` };
    const base = { key: 'x', unit: 'currency' as const, change_pct: null, delta_abs: null };
    it('Given a percent metric / When worded / Then it moves in points with a spoken name', () => {
        expect(metricDelta({ ...base, key: 'on_time_rate', unit: 'percent', change_pct: -2.5, delta_abs: -2.34 }, f)).toEqual({ text: '▼ 2.3 pts', tone: 'danger', aria: 'down 2.3 pts' });
    });
    it('Given the cash balance / When worded / Then it is an absolute amount', () => {
        expect(metricDelta({ ...base, key: 'cash_balance', delta_abs: 96400 }, f)).toMatchObject({ text: '▲ 96.4k', tone: 'success' });
    });
    it('Given a currency metric / When worded / Then it is a percent, flipped in tone when a rise is bad', () => {
        expect(metricDelta({ ...base, key: 'expenses', change_pct: 9 }, f)).toEqual({ text: '▲ 9.0%', tone: 'danger', aria: 'up 9.0 percent' });
    });
    it('Given no comparison / When worded / Then nothing', () => {
        expect(metricDelta(base, f)).toBeNull();
    });
});

describe('raisedText (audit C31)', () => {
    const o = { timezone: 'UTC', locale: 'en-GB', formatDate: (v: string) => `D(${v.slice(0, 10)})`, now: new Date('2026-12-19T17:00:00Z') };
    it('Given a time today / When worded / Then it is the time only', () => {
        expect(raisedText('2026-12-19T06:00:00Z', o)).toBe('06:00');
    });
    it('Given an older time / When worded / Then it is the org short date', () => {
        expect(raisedText('2026-12-18T06:00:00Z', o)).toBe('D(2026-12-18)');
    });
    it('Given a bad value / When worded / Then empty', () => {
        expect(raisedText('nope', o)).toBe('');
    });
});

describe('labels, modules and footer (audit C8, C34, C26)', () => {
    it('Given fulfillment and dailystore / When labelled / Then the board spelling is used', () => {
        expect(moduleLabel('module:fulfillment')).toBe('Fulfilment');
        expect(moduleLabel('dailystore')).toBe('Daily Store');
    });
    it('Given the Signals module filter / When built / Then modules that raise alerts (inbox, support, documents, sign, forms, manufacturing) are offered', () => {
        expect(SIGNAL_MODULES).toEqual(expect.arrayContaining(['inbox', 'support', 'documents', 'sign', 'forms', 'manufacturing']));
    });
    it('Given generated and next-refresh times / When worded / Then it reads "Generated 06:00 · refreshes every 6 hours"', () => {
        expect(summaryFooter({ generated_at: '2026-12-19T06:00:00Z', next_refresh_at: '2026-12-19T12:00:00Z' }, () => '06:00')).toBe('Generated 06:00 · refreshes every 6 hours');
        expect(summaryFooter({}, () => 'x')).toBeUndefined();
    });
    it('Given a day formatter / When worded / Then it reads "Generated 06:00 from data to 19 Dec · refreshes every 6 hours" (audit C26)', () => {
        expect(summaryFooter({ generated_at: '2026-12-19T06:00:00Z', next_refresh_at: '2026-12-19T12:00:00Z' }, () => '06:00', () => '19 Dec')).toBe('Generated 06:00 from data to 19 Dec · refreshes every 6 hours');
    });
    it('Given the sales card / When its subtitle is built / Then it reads "By revenue, month to date"; other cards keep their board wording (audit C22)', () => {
        expect(cardSubtitle('sales', 'Month to date')).toBe('By revenue, month to date');
        expect(cardSubtitle('cash', 'Month to date')).toBe('Bank balance and the next 30 days');
        expect(cardSubtitle('pipeline', 'Year to date')).toBe('Open deals, weighted by stage');
        expect(cardSubtitle('profit', 'Quarter to date')).toBe('Quarter to date');
    });
    it('Given unverified report routes / When listed / Then they are hidden', () => {
        const got = visibleReports(() => true, () => true);
        expect(got.every((r) => r.verified)).toBe(true);
        expect(got.map((r) => r.id)).not.toContain('aged');
    });
});
