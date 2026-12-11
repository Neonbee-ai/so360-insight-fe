import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';

/**
 * Delivery segment for fulfillment-only tenants (Pulse 3e97c2c4, commit 1d8b876).
 * The Delivery segment is available when ANY of inventory, procurement, dailystore or fulfillment is enabled.
 */
let enabledModules: string[] = [];

vi.mock('@so360/shell-context', () => ({
  useShellBridge: () => ({ effectiveFlagsLoaded: true, isFeatureEnabled: () => true }),
  useModules: () => ({ isModuleEnabled: (m: string) => enabledModules.includes(m) }),
  useFeatureFlags: () => ({ isFeatureEnabled: () => true }),
  useShell: () => ({ currentOrg: { id: 'org-1', tenant_id: 'tenant-1', name: 'Org' }, accessToken: null }),
}));

vi.mock('../services/insightApi', () => ({
  insightApi: {
    getAlerts: vi.fn(),
    getSegmentDetail: vi.fn(),
    resolveAlert: vi.fn(),
    getAiSummary: vi.fn(),
    regenerateAiSummary: vi.fn(),
    getCorrelations: vi.fn(),
  },
}));
vi.mock('./KPICard', () => ({ KPICard: (p: any) => <div data-testid="kpi-card">{p.kpi.kpi_name}</div> }));
vi.mock('./AlertCard', () => ({ AlertCard: (p: any) => <div data-testid="alert-card">{p.alert.title}</div> }));
vi.mock('./NeuraSummaryCard', () => ({ NeuraSummaryCard: (p: any) => <div data-testid="neura-card">{p.title}</div> }));
vi.mock('./ModuleCoveragePanel', () => ({ ModuleCoveragePanel: () => <div data-testid="module-coverage" /> }));
vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) }));

import { AtAGlanceView } from './AtAGlanceView';
import { SEGMENT_MODULE_DEPS } from '../constants/moduleMapping';
import { insightApi } from '../services/insightApi';

const mockApi = insightApi as any;

const deliverySegment = {
  segment_code: 'delivery',
  segment_name: 'Delivery',
  description: 'Delivery segment',
  icon_name: 'Truck',
  color_scheme: { primary: 'orange', secondary: 'orange' },
  primary_kpi: null,
  kpi_count: 4,
  signal_count: 0,
  trend: 'stable' as const,
};

const renderView = (onSegmentClick = vi.fn()) =>
  render(<AtAGlanceView segments={[deliverySegment]} onSegmentClick={onSegmentClick} />);

describe('Delivery segment for fulfillment-only tenants (BDD)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    enabledModules = [];
    mockApi.getAlerts.mockResolvedValue({ data: [] });
    mockApi.getSegmentDetail.mockResolvedValue({ kpis: [] });
    mockApi.getAiSummary.mockResolvedValue({ summary: 'text', sections: null, generated_at: '2026-12-09', cached: false });
    mockApi.getCorrelations.mockResolvedValue([]);
    (globalThis.fetch as any).mockResolvedValue({ ok: true, json: () => Promise.resolve({}) });
  });

  describe('Given a tenant with only the fulfillment module', () => {
    beforeEach(() => { enabledModules = ['fulfillment']; });

    it('When At a Glance renders / Then the Delivery Overview summary card is shown', async () => {
      renderView();
      await waitFor(() => expect(screen.getByText('Delivery Overview')).toBeInTheDocument());
    });

    it('When At a Glance renders / Then no summary card for modules the tenant does not have is shown', async () => {
      renderView();
      await waitFor(() => expect(screen.getByText('Delivery Overview')).toBeInTheDocument());
      for (const title of ['Financial Overview', 'Revenue Overview', 'Execution Overview', 'Workforce Overview']) {
        expect(screen.queryByText(title)).not.toBeInTheDocument();
      }
    });

    it('When the Delivery segment is returned by the API / Then its segment card is listed', async () => {
      renderView();
      await waitFor(() => expect(screen.getByText('Delivery')).toBeInTheDocument());
    });

    it('When the user opens the Delivery segment card / Then the click is reported with the delivery segment code', async () => {
      const onSegmentClick = vi.fn();
      renderView(onSegmentClick);
      await waitFor(() => expect(screen.getByText('Delivery')).toBeInTheDocument());

      screen.getByText('Delivery').closest('[role="button"]')?.click();

      expect(onSegmentClick).toHaveBeenCalledWith('delivery');
    });
  });

  describe('Given a tenant with none of the delivery modules', () => {
    beforeEach(() => { enabledModules = ['crm']; });

    it('When At a Glance renders / Then the Delivery Overview summary card is absent', async () => {
      renderView();
      await waitFor(() => expect(screen.getByText('Revenue Overview')).toBeInTheDocument());
      expect(screen.queryByText('Delivery Overview')).not.toBeInTheDocument();
    });

    it('When the API still returns the Delivery segment / Then its segment card is hidden', async () => {
      renderView();
      await waitFor(() => expect(screen.getByText('Business segments')).toBeInTheDocument());
      expect(screen.queryByText('Delivery')).not.toBeInTheDocument();
    });
  });

  describe('Given a tenant with inventory only (existing behaviour)', () => {
    it('When At a Glance renders / Then the Delivery Overview summary card is still shown', async () => {
      enabledModules = ['inventory'];
      renderView();
      await waitFor(() => expect(screen.getByText('Delivery Overview')).toBeInTheDocument());
    });
  });
});

describe('SEGMENT_MODULE_DEPS delivery (BDD)', () => {
  it('Given the segment map / When Delivery is looked up / Then fulfillment unlocks it alongside the existing modules', () => {
    expect(SEGMENT_MODULE_DEPS.delivery).toEqual(
      expect.arrayContaining(['inventory', 'procurement', 'dailystore', 'fulfillment']),
    );
  });

  it('Given the segment map / When Revenue is looked up / Then fulfillment does not unlock it', () => {
    expect(SEGMENT_MODULE_DEPS.revenue).not.toContain('fulfillment');
  });
});
