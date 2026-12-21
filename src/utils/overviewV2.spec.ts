import { describe, it, expect } from 'vitest';
import {
    buildBriefSegments, compareFromApi, compareToApi, deltaText, deltaTone, formatMetric, moduleLabel,
    periodFromRange, primaryAction, visibleReports,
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
    it('Given only accounting enabled and reports.view granted / When reports are listed / Then only accounting reports with permission remain', () => {
        const got = visibleReports((m) => m === 'accounting', (p) => p === 'reports.view');
        expect(got.map((r) => r.id)).toEqual(['pnl', 'balance', 'vat']);
    });
    it('Given nothing allowed / When listed / Then empty', () => {
        expect(visibleReports(() => false, () => true)).toEqual([]);
    });
});
