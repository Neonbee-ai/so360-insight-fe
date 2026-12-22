import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

let mockShell: any;
let enabledModules: string[];
let flagOn: (k: string) => boolean = () => true;
const navigateSpy = vi.fn();

vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => navigateSpy }));
vi.mock('@so360/shell-context', () => ({
    useShellBridge: () => mockShell,
    useShell: () => ({ currentOrg: { id: 'o1', name: 'Naiz Trading LLC' }, businessSettings: { base_currency: 'AED', document_language: 'en-US', timezone: 'UTC' } }),
    useModules: () => ({ isModuleEnabled: (m: string) => enabledModules.includes(m) }),
    useFeatureFlags: () => ({ isFeatureEnabled: (k: string) => flagOn(k) }),
}));
vi.mock('../services/insightApi', () => ({
    insightApi: {
        getOverviewCards: vi.fn(), getSegments: vi.fn(), getStructuredSummary: vi.fn(), getAlerts: vi.fn(),
        resolveAlert: vi.fn(), regenerateAiSummary: vi.fn(),
    },
}));

import { InsightOverviewV2 } from './InsightOverviewV2';
import { insightApi } from '../services/insightApi';

const api = insightApi as any;
const metric = (key: string, label: string, value: number, unit = 'currency', change_pct: number | null = null) =>
    ({ key, label, value, unit, previous: null, change_pct, trend: null });
const cardsResponse = (cards: any) => ({
    period: { name: 'month', range: { from: '2026-12-01', to: '2026-12-19' } },
    compare: { mode: 'prev_period', range: { from: '2026-11-01', to: '2026-11-19' } },
    as_of: '2026-12-19T17:10:00Z',
    cards,
});
const profit = { code: 'profit', title: 'Profit', question: 'Are we making money?', module_code: 'module:accounting', metrics: [metric('net_profit', 'Net profit', 86400, 'currency', 6.1), metric('expenses', 'Expenses', 43100, 'currency', 9)] };
const cash = { code: 'cash', title: 'Cash', question: 'Do we have the cash?', module_code: 'module:accounting', metrics: [metric('cash_balance', 'Cash in bank', 1280000)] };
const alert1 = { id: 'a1', title: 'Invoice INV-2311 is 74 days overdue', severity: 'critical', module_code: 'module:accounting', created_at: '2026-12-19T06:00:00Z', recommended_actions: [{ label: 'Send reminder', path: '/accounting/invoices/2311', type: 'navigate' }] };

const renderPage = () => render(<MemoryRouter><InsightOverviewV2 /></MemoryRouter>);

describe('InsightOverviewV2 (BDD)', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        navigateSpy.mockReset();
        flagOn = () => true;
        enabledModules = ['accounting', 'crm'];
        mockShell = { effectiveFlagsLoaded: true, permissionsLoaded: true, hasPermission: () => true, hasAnyPermission: () => true };
        api.getOverviewCards.mockResolvedValue(cardsResponse({ profit, cash }));
        api.getSegments.mockResolvedValue([{ segment_code: 'finance', visible: true }, { segment_code: 'workforce', visible: false }]);
        api.getStructuredSummary.mockResolvedValue({
            current_position: 'Net profit is up 6.1%.',
            issues: [{ text: 'AED 184.5k is overdue.', solution: 'Send reminders.', action: { label: 'Send reminders', href: '/accounting/invoices' } }],
            generated_at: '2026-12-19T06:00:00Z', next_refresh_at: '2026-12-19T12:00:00Z',
        });
        api.getAlerts.mockResolvedValue({ data: [alert1], total: 8 });
    });

    describe('Given the overview cards respond with only Profit and Cash', () => {
        it('When the page loads / Then those two cards show their headline and the others are absent', async () => {
            renderPage();
            const profitCard = await screen.findByTestId('overview-card-profit');
            expect(within(profitCard).getByText('Net profit')).toBeInTheDocument();
            expect(within(profitCard).getByTestId('kpi-prefix')).toHaveTextContent('AED');
            expect(screen.getByTestId('overview-card-cash')).toBeInTheDocument();
            expect(screen.queryByTestId('overview-card-sales')).not.toBeInTheDocument();
            expect(screen.queryByTestId('overview-card-delivery')).not.toBeInTheDocument();
        });

        it('When a currency metric is compacted / Then it uses the org currency from business settings, not a bare number', async () => {
            renderPage();
            const cashCard = await screen.findByTestId('overview-card-cash');
            expect(within(cashCard).getByText(/AED\s*1\.3M/)).toBeInTheDocument();
        });

        it('When the delta of a cost metric rises / Then it reads as a rise with the comparison caption', async () => {
            renderPage();
            const profitCard = await screen.findByTestId('overview-card-profit');
            expect(within(profitCard).getByTestId('kpi-delta-pct')).toHaveTextContent('+6.1%');
            expect(within(profitCard).getByText('increase')).toBeInTheDocument();
            expect(within(profitCard).getByText(/vs 2026-11-01\.\.2026-11-19/)).toBeInTheDocument();
        });
    });

    describe('Given the period control', () => {
        it('When Quarter is chosen / Then the cards are requested for the quarter with the same comparison', async () => {
            renderPage();
            await screen.findByTestId('overview-card-profit');
            await userEvent.click(screen.getByRole('radio', { name: 'Quarter' }));
            await waitFor(() => expect(api.getOverviewCards).toHaveBeenLastCalledWith('quarter', 'prev_period'));
        });

        it('When "No comparison" is chosen in the range picker / Then compare=none is requested', async () => {
            renderPage();
            await screen.findByTestId('overview-card-profit');
            await userEvent.click(screen.getByRole('button', { name: 'No comparison' }));
            await waitFor(() => expect(api.getOverviewCards).toHaveBeenLastCalledWith('month', 'none'));
        });
    });

    describe('Given the executive summary', () => {
        it('When the server hides the Workforce segment / Then only Finance has a tab, with its issue count', async () => {
            renderPage();
            expect(await screen.findByRole('tab', { name: 'Finance 1' })).toBeInTheDocument();
            expect(screen.queryByRole('tab', { name: /Workforce/ })).not.toBeInTheDocument();
        });

        it('When an issue action is pressed / Then the app navigates to its in-app path', async () => {
            renderPage();
            const issue = await screen.findByTestId('brief-issue');
            await userEvent.click(within(issue).getByRole('button', { name: 'Send reminders' }));
            expect(navigateSpy).toHaveBeenCalledWith('/accounting/invoices');
        });

        it('When the segment has unresolved alerts / Then the aside lists them with the total and the Signals link', async () => {
            renderPage();
            expect(await screen.findByText('Invoice INV-2311 is 74 days overdue')).toBeInTheDocument();
            expect(api.getAlerts).toHaveBeenCalledWith({ segment: 'finance', status: 'unresolved', limit: 2 });
            await userEvent.click(screen.getByRole('link', { name: /All signals \(8\)/ }));
            expect(navigateSpy).toHaveBeenCalledWith('/insight/signals');
        });

        it('When the aside renders (IN-7, IN-15) / Then "Action alerts" is a warning DotLabel and the severity is a bare critical DotLabel, not a Badge', async () => {
            renderPage();
            await screen.findByText('Invoice INV-2311 is 74 days overdue');
            const title = screen.getByTestId('action-alerts-title');
            expect(title).toHaveAttribute('data-slot', 'dot-label');
            expect(title).toHaveAttribute('data-tone', 'warning');
            const sev = within(screen.getAllByTestId('action-alert')[0]).getByText('Critical');
            expect(sev).toHaveAttribute('data-slot', 'dot-label');
            expect(sev).toHaveAttribute('data-size', 'md');
            expect(sev).toHaveAttribute('data-tone', 'danger');
        });

        it('When Refresh now is pressed / Then the segment summary is regenerated', async () => {
            api.regenerateAiSummary.mockResolvedValue({ current_position: 'Fresh.', issues: [] });
            renderPage();
            await userEvent.click(await screen.findByRole('button', { name: 'Refresh now' }));
            await waitFor(() => expect(api.regenerateAiSummary).toHaveBeenCalledWith('finance'));
            expect(await screen.findByText('Fresh.')).toBeInTheDocument();
        });
    });

    describe('Given resolving an action alert', () => {
        it('When Resolve is pressed and a note is submitted / Then the alert is resolved with that note and the aside reloads', async () => {
            api.resolveAlert.mockResolvedValue({});
            renderPage();
            await userEvent.click(await screen.findByRole('button', { name: 'Resolve: Invoice INV-2311 is 74 days overdue' }));
            await userEvent.type(screen.getByLabelText('Resolution note'), 'Called the customer');
            await userEvent.click(screen.getByRole('button', { name: 'Resolve signal' }));
            await waitFor(() => expect(api.resolveAlert).toHaveBeenCalledWith('a1', 'Called the customer'));
            await waitFor(() => expect(api.getAlerts).toHaveBeenCalledTimes(2));
        });

        it('When the note is left blank / Then nothing is sent', async () => {
            renderPage();
            await userEvent.click(await screen.findByRole('button', { name: 'Resolve: Invoice INV-2311 is 74 days overdue' }));
            expect(screen.getByRole('button', { name: 'Resolve signal' })).toBeDisabled();
            await userEvent.click(screen.getByRole('button', { name: 'Resolve signal' }));
            expect(api.resolveAlert).not.toHaveBeenCalled();
        });
    });

    describe('Given the Reports card', () => {
        it('When only accounting is enabled / Then only accounting reports are linked', async () => {
            enabledModules = ['accounting'];
            renderPage();
            const reports = await screen.findByTestId('overview-reports');
            expect(within(reports).getByText('Profit and loss')).toBeInTheDocument();
            expect(within(reports).queryByText('Sales by customer')).not.toBeInTheDocument();
        });

        it('When no report is permitted / Then the card is not rendered', async () => {
            mockShell = { ...mockShell, hasPermission: () => false };
            renderPage();
            await screen.findByTestId('overview-card-profit');
            expect(screen.queryByTestId('overview-reports')).not.toBeInTheDocument();
        });
    });

    describe('Given the plan flags (audit C2, C3, C6)', () => {
        it('When submodule:insight:signals is off / Then the Action alerts aside is not rendered and alerts are not fetched', async () => {
            flagOn = (k) => k !== 'submodule:insight:signals';
            renderPage();
            await screen.findByRole('tab', { name: 'Finance 1' });
            expect(screen.queryByTestId('action-alerts')).not.toBeInTheDocument();
            expect(api.getAlerts).not.toHaveBeenCalled();
        });

        it('When submodule:insight:ai_summary is off / Then an upgrade empty state replaces the summary and nothing is fetched', async () => {
            flagOn = (k) => k !== 'submodule:insight:ai_summary';
            renderPage();
            expect(await screen.findByText(/available on a higher plan/)).toBeInTheDocument();
            expect(api.getStructuredSummary).not.toHaveBeenCalled();
        });

        it('When only the BE-spelled regenerate flag is off / Then Refresh now is withheld (FE key matches action:insight:ai_summary:regenerate)', async () => {
            flagOn = (k) => k !== 'action:insight:ai_summary:regenerate';
            renderPage();
            await screen.findByRole('tab', { name: 'Finance 1' });
            expect(screen.queryByRole('button', { name: 'Refresh now' })).not.toBeInTheDocument();
        });
    });

    describe('Given the layout and board copy (audit C16, C26, C34)', () => {
        it('When Profit is not returned / Then every remaining card, and Reports, still span 4 columns (no index-based hole)', async () => {
            api.getOverviewCards.mockResolvedValue(cardsResponse({ cash }));
            renderPage();
            const card = await screen.findByTestId('overview-card-cash');
            expect(card.closest('[class*="col-span-4"]')).not.toBeNull();
        });

        it('When the page loads / Then the header meta shows the time only ("as of 17:10")', async () => {
            renderPage();
            expect(await screen.findByText(/Naiz Trading LLC · as of 17:10/)).toBeInTheDocument();
        });

        it('When the summary is generated / Then the footer reads "Generated 06:00 from data to <day> · refreshes every 6 hours"', async () => {
            renderPage();
            expect(await screen.findByText(/Generated 06:00 from data to 2026-12-19T06:00:00Z · refreshes every 6 hours/)).toBeInTheDocument();
        });

        it('When the Cash card renders / Then it has no drill link (no cash-forecast route exists) and the Profit card links to Profit and loss', async () => {
            renderPage();
            const cashCard = await screen.findByTestId('overview-card-cash');
            expect(within(cashCard).queryByRole('link')).not.toBeInTheDocument();
            expect(within(screen.getByTestId('overview-card-profit')).getByRole('link', { name: /Profit and loss/ })).toBeInTheDocument();
        });
    });

    describe('Given summary states (audit C4)', () => {
        it('When the summary fetch fails / Then the position says it could not load instead of staying blank', async () => {
            api.getStructuredSummary.mockRejectedValue(new Error('boom'));
            renderPage();
            expect(await screen.findByText(/Couldn't load the summary/)).toBeInTheDocument();
        });

        it('When Neura is still generating / Then the position says so', async () => {
            api.getStructuredSummary.mockResolvedValue({ current_position: '', issues: [], generating: true });
            renderPage();
            expect(await screen.findByText('Neura is writing this summary…')).toBeInTheDocument();
        });

        it('When Refresh now succeeds / Then "Summary updated" is announced in a polite live region', async () => {
            api.regenerateAiSummary.mockResolvedValue({ current_position: 'Fresh.', issues: [] });
            renderPage();
            await userEvent.click(await screen.findByRole('button', { name: 'Refresh now' }));
            const live = () => document.querySelector('[data-slot="announce"]');
            await waitFor(() => expect(live()).toHaveTextContent('Summary updated'));
            expect(live()).toHaveAttribute('aria-live', 'polite');
        });
    });

    describe('Given nothing to show (audit C5)', () => {
        it('When no card, segment or report is available / Then an empty state explains what to enable', async () => {
            api.getOverviewCards.mockResolvedValue(cardsResponse({}));
            api.getSegments.mockResolvedValue([]);
            mockShell = { ...mockShell, hasPermission: () => false };
            renderPage();
            expect(await screen.findByText('Nothing to analyse yet')).toBeInTheDocument();
        });
    });

    describe('Given the overview request fails', () => {
        it('When the page loads / Then an error state with Retry is shown', async () => {
            api.getOverviewCards.mockRejectedValue(new Error('boom'));
            renderPage();
            expect(await screen.findByText('Failed to load the overview')).toBeInTheDocument();
            expect(screen.getByText('Retry')).toBeInTheDocument();
        });
    });
});
