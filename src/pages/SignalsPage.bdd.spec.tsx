import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

let mockShell: any;
let flagOn: (k: string) => boolean;
const navigateSpy = vi.fn();

vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => navigateSpy }));
vi.mock('@so360/shell-context', () => ({
    useShellBridge: () => mockShell,
    useShell: () => ({ businessSettings: { base_currency: 'AED', document_language: 'en-US', timezone: 'UTC' } }),
    useModules: () => ({ isModuleEnabled: () => true }),
    useFeatureFlags: () => ({ isFeatureEnabled: (k: string) => flagOn(k) }),
}));
vi.mock('../services/insightApi', () => ({ insightApi: { getAlerts: vi.fn(), resolveAlert: vi.fn(), getSegments: vi.fn() } }));

import { SignalsPage } from './SignalsPage';
import { insightApi } from '../services/insightApi';

const api = insightApi as any;
const row = (over: any = {}) => ({
    id: 'a1', title: 'Invoice INV-2311 is 74 days overdue', description: 'Al Noor Trading', severity: 'critical',
    module_code: 'module:accounting', segment: 'finance', created_at: '2026-12-19T06:00:00Z',
    recommended_actions: [
        { label: 'Send reminder', path: '/accounting/invoices/2311', type: 'navigate' },
        { label: 'Open invoice', path: '/accounting/invoices/2311/view', type: 'navigate' },
    ],
    ...over,
});
const page = (data: any[], counts = { critical: 2, warning: 4, info: 2 }) => ({ data, total: data.length, page: 1, limit: 25, total_pages: 1, counts });
const renderPage = () => render(<MemoryRouter><SignalsPage /></MemoryRouter>);

describe('SignalsPage (BDD)', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        navigateSpy.mockReset();
        flagOn = () => true;
        mockShell = { effectiveFlagsLoaded: true };
        api.getAlerts.mockResolvedValue(page([row()]));
        api.getSegments.mockResolvedValue([
            { segment_code: 'finance', visible: true }, { segment_code: 'revenue', visible: true },
            { segment_code: 'execution', visible: true }, { segment_code: 'delivery', visible: true }, { segment_code: 'workforce', visible: false },
        ]);
    });

    describe('Given the page opens', () => {
        it('When it loads / Then unresolved signals are requested and severity tabs carry the server counts', async () => {
            renderPage();
            expect(await screen.findByText('Invoice INV-2311 is 74 days overdue')).toBeInTheDocument();
            expect(api.getAlerts).toHaveBeenCalledWith(expect.objectContaining({ status: 'unresolved', page: 1, limit: 25 }));
            expect(screen.getByRole('radio', { name: 'All 8' })).toBeInTheDocument();
            expect(screen.getByRole('radio', { name: 'Critical 2' })).toBeInTheDocument();
            expect(screen.getByRole('radio', { name: 'Warning 4' })).toBeInTheDocument();
        });

        it('When it loads / Then the title is Signals, the footer states the 90-day retention, and the row shows module and segment', async () => {
            renderPage();
            expect(await screen.findByRole('heading', { name: 'Signals' })).toBeInTheDocument();
            expect(screen.getByText(/Resolved signals stay for 90 days/)).toBeInTheDocument();
            const rowEl = screen.getByText('Invoice INV-2311 is 74 days overdue').closest('[role="row"]') as HTMLElement;
            expect(within(rowEl).getByText('Accounting')).toBeInTheDocument();
            expect(within(rowEl).getByText('Finance')).toBeInTheDocument();
        });
    });

    describe('Given the signal title cell', () => {
        it('When a row renders / Then the title wraps at medium weight (board 550) instead of truncating', async () => {
            renderPage();
            const title = await screen.findByText('Invoice INV-2311 is 74 days overdue');
            const cell = title.closest('[data-slot="two-line-cell"]') as HTMLElement;
            expect(cell).toHaveAttribute('data-wrap', 'true');
            expect(cell).toHaveAttribute('data-emphasis', 'medium');
        });
    });

    describe('Given filters', () => {
        it('When Critical is chosen / Then the list is requested with severity=critical', async () => {
            renderPage();
            await screen.findByText('Invoice INV-2311 is 74 days overdue');
            await userEvent.click(screen.getByRole('radio', { name: 'Critical 2' }));
            await waitFor(() => expect(api.getAlerts).toHaveBeenLastCalledWith(expect.objectContaining({ severity: 'critical' })));
        });

        it('When the Segment filter is opened / Then segments the org cannot see (workforce) are not offered', async () => {
            renderPage();
            await screen.findByText('Invoice INV-2311 is 74 days overdue');
            await waitFor(() => expect(screen.getByLabelText('Segment')).toBeInTheDocument());
            expect(within(screen.getByLabelText('Segment')).queryByRole('option', { name: 'Workforce' })).not.toBeInTheDocument();
            expect(within(screen.getByLabelText('Segment')).getByRole('option', { name: 'Finance' })).toBeInTheDocument();
        });

        it('When the Module filter is opened / Then modules that raise alerts (Inbox, Fulfilment) are offered with board spelling', async () => {
            renderPage();
            await screen.findByText('Invoice INV-2311 is 74 days overdue');
            const mod = screen.getByLabelText('Module');
            expect(within(mod).getByRole('option', { name: 'Inbox' })).toBeInTheDocument();
            expect(within(mod).getByRole('option', { name: 'Fulfilment' })).toBeInTheDocument();
        });

        it('When the Segment filter and the Status filter change / Then segment and status are sent to the server', async () => {
            renderPage();
            await screen.findByText('Invoice INV-2311 is 74 days overdue');
            await userEvent.selectOptions(screen.getByLabelText('Segment'), 'delivery');
            await waitFor(() => expect(api.getAlerts).toHaveBeenLastCalledWith(expect.objectContaining({ segment: 'delivery' })));
            await userEvent.click(screen.getByRole('radio', { name: 'Resolved' }));
            await waitFor(() => expect(api.getAlerts).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'resolved', segment: 'delivery' })));
        });
    });

    describe('Given a row with recommended actions', () => {
        it('When the primary action is pressed / Then the app navigates to its path', async () => {
            renderPage();
            await userEvent.click(await screen.findByRole('button', { name: 'Send reminder: Invoice INV-2311 is 74 days overdue' }));
            expect(navigateSpy).toHaveBeenCalledWith('/accounting/invoices/2311');
            await userEvent.click(screen.getByRole('button', { name: 'Open invoice: Invoice INV-2311 is 74 days overdue' }));
            expect(navigateSpy).toHaveBeenCalledWith('/accounting/invoices/2311/view');
        });
    });

    describe('Given resolving a signal', () => {
        it('When Resolve is chosen and a note is submitted / Then it is resolved with the note and the list reloads', async () => {
            api.resolveAlert.mockResolvedValue({});
            renderPage();
            const rowEl = (await screen.findByText('Invoice INV-2311 is 74 days overdue')).closest('[role="row"]') as HTMLElement;
            await userEvent.click(within(rowEl).getByRole('button', { name: 'Resolve: Invoice INV-2311 is 74 days overdue' }));
            await userEvent.type(screen.getByLabelText('Resolution note'), 'Payment promised 24 Dec');
            await userEvent.click(screen.getByRole('button', { name: 'Resolve signal' }));
            await waitFor(() => expect(api.resolveAlert).toHaveBeenCalledWith('a1', 'Payment promised 24 Dec'));
            await waitFor(() => expect(api.getAlerts).toHaveBeenCalledTimes(2));
        });

        it('When the note is blank / Then nothing is sent', async () => {
            renderPage();
            const rowEl = (await screen.findByText('Invoice INV-2311 is 74 days overdue')).closest('[role="row"]') as HTMLElement;
            await userEvent.click(within(rowEl).getByRole('button', { name: 'Resolve: Invoice INV-2311 is 74 days overdue' }));
            await userEvent.click(screen.getByRole('button', { name: 'Resolve signal' }));
            expect(api.resolveAlert).not.toHaveBeenCalled();
        });

        it('When the caller lacks action:insight:signals:resolve / Then no Resolve action is offered', async () => {
            flagOn = (k) => k !== 'action:insight:signals:resolve';
            renderPage();
            await screen.findByText('Invoice INV-2311 is 74 days overdue');
            expect(screen.queryByRole('button', { name: /^Resolve:/ })).not.toBeInTheDocument();
        });

        it('When the row is shown / Then Resolve is an inline button in the Action cell, not in an overflow menu', async () => {
            renderPage();
            const rowEl = (await screen.findByText('Invoice INV-2311 is 74 days overdue')).closest('[role="row"]') as HTMLElement;
            expect(within(rowEl).getByRole('button', { name: /^Resolve:/ })).toBeInTheDocument();
            expect(within(rowEl).queryByRole('button', { name: /more|actions/i })).not.toBeInTheDocument();
        });
    });

    describe('Given the header (audit C33, C29, C31)', () => {
        it('When it loads / Then "← Executive summary" is a header button that goes back to /insight, not a breadcrumb', async () => {
            renderPage();
            await userEvent.click(await screen.findByRole('button', { name: '← Executive summary' }));
            expect(navigateSpy).toHaveBeenCalledWith('/insight');
        });

        it('When a signal is listed (IN-15) / Then its severity is a bare md DotLabel with the severity tone', async () => {
            renderPage();
            await screen.findByText('Invoice INV-2311 is 74 days overdue');
            const label = document.querySelector('[data-col="severity"] [data-slot="dot-label"]');
            expect(label).toHaveAttribute('data-size', 'md');
            expect(label).toHaveAttribute('data-tone', 'danger');
        });

        it('When a signal raised today is listed / Then Raised shows the time only', async () => {
            const now = new Date();
            api.getAlerts.mockResolvedValue(page([row({ created_at: now.toISOString() })]));
            renderPage();
            const rowEl = (await screen.findByText('Invoice INV-2311 is 74 days overdue')).closest('[role="row"]') as HTMLElement;
            expect(within(rowEl).getByText(/^\d{2}:\d{2}$/)).toBeInTheDocument();
        });
    });

    describe('Given a resolved signal', () => {
        it('When listed / Then it shows who resolved it and the note, with no actions', async () => {
            api.getAlerts.mockResolvedValue(page([row({ resolved_at: '2026-12-19T09:00:00Z', resolved_by_person: { id: 'u1', name: 'Anusree' }, resolution_note: 'Called Gulf Interiors' })]));
            renderPage();
            expect(await screen.findByText(/Resolved by Anusree: Called Gulf Interiors/)).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /^Send reminder/ })).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /^Resolve:/ })).not.toBeInTheDocument();
        });
    });

    describe('Given empty and error states', () => {
        it('When there are no unresolved signals / Then a calm empty state is shown', async () => {
            api.getAlerts.mockResolvedValue(page([], { critical: 0, warning: 0, info: 0 }));
            renderPage();
            expect(await screen.findByText('Nothing needs attention right now.')).toBeInTheDocument();
        });

        it('When the request fails / Then an error with Retry is shown', async () => {
            api.getAlerts.mockRejectedValue(new Error('boom'));
            renderPage();
            expect(await screen.findByText('Failed to load signals')).toBeInTheDocument();
        });

        it('When the signals feature is not in the plan / Then an upgrade empty state replaces the list and nothing is fetched', async () => {
            flagOn = (k) => k !== 'submodule:insight:signals';
            renderPage();
            expect(await screen.findByText(/available on a higher plan/)).toBeInTheDocument();
            expect(api.getAlerts).not.toHaveBeenCalled();
        });
    });
});
