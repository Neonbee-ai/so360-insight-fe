import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

/**
 * Logistics landing tab (Pulse 2968c265).
 * A logistics org lands on the Delivery segment unless the user or the URL picked a tab;
 * when Delivery is hidden the landing falls back to At a Glance.
 */
const ALL_MODULES = ['crm', 'accounting', 'projects', 'inventory', 'procurement', 'fulfillment', 'people', 'timesheet'];
/** Segment visibility is server-side now (GET /segments `visible`); the FE no longer maps modules to segments. */
const segment = (code: string, visible: boolean) => ({ segment_code: code, visible });

let mockShell: any;
let enabledModules: string[];

const shellFor = (industryKey?: string) => ({
  effectiveFlagsLoaded: true,
  isFeatureEnabled: () => true,
  isAdmin: true,
  ...(industryKey !== undefined ? { industryKey } : {}),
});

vi.mock('@so360/shell-context', () => ({
  useShellBridge: () => mockShell,
  useModules: () => ({ isModuleEnabled: (m: string) => enabledModules.includes(m) }),
  useFeatureFlags: () => ({ isFeatureEnabled: () => true }),
}));

vi.mock('framer-motion', () => ({
  motion: { div: ({ children, ...props }: any) => <div {...props}>{children}</div> },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

vi.mock('../services/insightApi', () => ({
  insightApi: { getSegments: vi.fn(), refreshInsight: vi.fn() },
}));

vi.mock('../components/TabNavigation', () => ({
  TabNavigation: (props: any) => (
    <div data-testid="tab-nav" data-active={props.activeTab}>
      {props.tabs.map((t: any) => (
        <button key={t.id} data-testid={`tab-${t.id}`} onClick={() => props.onChange(t.id)}>{t.label}</button>
      ))}
    </div>
  ),
}));
vi.mock('../components/AtAGlanceView', () => ({ AtAGlanceView: () => <div data-testid="at-a-glance" /> }));
vi.mock('../components/SegmentTabContent', () => ({
  SegmentTabContent: (props: any) => <div data-testid="segment-tab">{props.segmentCode}</div>,
}));
vi.mock('../components/segments/ManufacturingSegment', () => ({ ManufacturingSegment: () => <div data-testid="manufacturing" /> }));
vi.mock('../components/DataFreshnessIndicator', () => ({ DataFreshnessIndicator: () => <div data-testid="freshness" /> }));

import { InsightDashboard } from './InsightDashboard';
import { insightApi } from '../services/insightApi';

const mockApi = insightApi as any;

const renderAt = (url = '/insight', props: { initialTab?: string } = {}) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <InsightDashboard {...props} />
    </MemoryRouter>,
  );

const activeTab = () => screen.getByTestId('tab-nav').getAttribute('data-active');

describe('InsightDashboard logistics landing (BDD)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockShell = shellFor('logistics');
    enabledModules = [...ALL_MODULES];
    mockApi.getSegments.mockResolvedValue([]);
  });

  describe('Given a logistics organization and no tab picked', () => {
    it('When the dashboard opens / Then the Delivery segment is shown instead of At a Glance', async () => {
      renderAt();
      await waitFor(() => expect(screen.getByTestId('segment-tab')).toHaveTextContent('delivery'));
      expect(screen.queryByTestId('at-a-glance')).not.toBeInTheDocument();
    });

    it('When the dashboard opens / Then the Delivery tab is the highlighted tab', async () => {
      renderAt();
      await waitFor(() => expect(screen.getByTestId('tab-nav')).toBeInTheDocument());
      expect(activeTab()).toBe('delivery');
    });

    it('When the server marks only Delivery visible / Then Delivery is still visible and is the landing tab', async () => {
      mockApi.getSegments.mockResolvedValue([segment('delivery', true), segment('revenue', false)]);
      renderAt();
      await waitFor(() => expect(screen.getByTestId('segment-tab')).toHaveTextContent('delivery'));
      expect(screen.getByTestId('tab-delivery')).toBeInTheDocument();
    });
  });

  describe('Given an organization that is not logistics', () => {
    it('When the industry is retail / Then the dashboard lands on At a Glance', async () => {
      mockShell = shellFor('retail');
      renderAt();
      await waitFor(() => expect(screen.getByTestId('at-a-glance')).toBeInTheDocument());
      expect(screen.queryByTestId('segment-tab')).not.toBeInTheDocument();
      expect(activeTab()).toBe('at-a-glance');
    });

    it('When no industry is known / Then the dashboard lands on At a Glance', async () => {
      mockShell = shellFor(undefined);
      renderAt();
      await waitFor(() => expect(screen.getByTestId('at-a-glance')).toBeInTheDocument());
    });

    it('When the shell bridge is unavailable / Then the dashboard lands on At a Glance without crashing', async () => {
      mockShell = null;
      renderAt();
      await waitFor(() => expect(screen.getByTestId('at-a-glance')).toBeInTheDocument());
    });
  });

  describe('Given a logistics organization whose Delivery tab is hidden', () => {
    it('When the server marks Delivery not visible / Then the dashboard falls back to At a Glance', async () => {
      mockApi.getSegments.mockResolvedValue([segment('delivery', false)]);
      renderAt();
      await waitFor(() => expect(screen.getByTestId('at-a-glance')).toBeInTheDocument());
      expect(screen.queryByTestId('tab-delivery')).not.toBeInTheDocument();
      expect(activeTab()).toBe('at-a-glance');
    });
  });

  describe('Given a logistics organization and a tab picked by the URL or route', () => {
    it('When the route supplies a segment tab / Then that tab wins over the landing tab', async () => {
      renderAt('/insight/revenue', { initialTab: 'revenue' });
      await waitFor(() => expect(screen.getByTestId('segment-tab')).toHaveTextContent('revenue'));
      expect(activeTab()).toBe('revenue');
    });

    it('When the route explicitly asks for At a Glance / Then At a Glance is shown, not Delivery', async () => {
      renderAt('/insight', { initialTab: 'at-a-glance' });
      await waitFor(() => expect(screen.getByTestId('at-a-glance')).toBeInTheDocument());
      expect(screen.queryByTestId('segment-tab')).not.toBeInTheDocument();
    });

    it('When the legacy ?tab=execution link is opened / Then Execution is shown, not Delivery', async () => {
      renderAt('/insight?tab=execution');
      await waitFor(() => expect(screen.getByTestId('segment-tab')).toHaveTextContent('execution'));
    });

    it('When the legacy ?tab=at-a-glance link is opened / Then At a Glance is shown, not Delivery', async () => {
      renderAt('/insight?tab=at-a-glance');
      await waitFor(() => expect(screen.getByTestId('at-a-glance')).toBeInTheDocument());
      expect(screen.queryByTestId('segment-tab')).not.toBeInTheDocument();
    });
  });

  describe('Given a logistics organization on the landing tab', () => {
    it('When the user picks At a Glance / Then At a Glance stays selected', async () => {
      const user = userEvent.setup();
      renderAt();
      await waitFor(() => expect(activeTab()).toBe('delivery'));

      await user.click(screen.getByTestId('tab-at-a-glance'));

      await waitFor(() => expect(screen.getByTestId('at-a-glance')).toBeInTheDocument());
      expect(activeTab()).toBe('at-a-glance');
    });

    it('When the user picks Revenue / Then Revenue is shown and the landing tab does not pull the user back', async () => {
      const user = userEvent.setup();
      renderAt();
      await waitFor(() => expect(activeTab()).toBe('delivery'));

      await user.click(screen.getByTestId('tab-revenue'));

      await waitFor(() => expect(screen.getByTestId('segment-tab')).toHaveTextContent('revenue'));
      expect(activeTab()).toBe('revenue');
    });
  });

  describe('Given the segments request fails', () => {
    it('When the dashboard loads for a logistics org / Then the error state with Retry is shown', async () => {
      mockApi.getSegments.mockRejectedValue(new Error('boom'));
      renderAt();
      await waitFor(() => expect(screen.getByText('Failed to Load Dashboard')).toBeInTheDocument());
      expect(screen.getByText('Retry')).toBeInTheDocument();
    });
  });
});
