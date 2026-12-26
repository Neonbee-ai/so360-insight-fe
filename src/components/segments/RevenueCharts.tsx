/**
 * Revenue Optimizer Charts
 * Chart visualizations for Revenue segment KPIs
 */

import React, { useState, useEffect } from 'react';
import { Alert, Skeleton, Grid, GridItem } from '@so360/design-system';
import {
    LineChartComponent,
    FunnelChartComponent,
    BarChartComponent,
    formatCurrency,
    formatDate,
} from '../charts';
import { ChartContainer } from '../charts/ChartContainer';
import { insightApi } from '../../services/insightApi';
import { useModules } from '@so360/shell-context';
import { SEGMENT_COLORS } from '../charts/chartUtils';

interface RevenueChartsProps {
    tenantId: string;
    orgId: string;
}

export const RevenueCharts: React.FC<RevenueChartsProps> = ({ tenantId, orgId }) => {
    const { isModuleEnabled } = useModules();
    const [revenueTrendData, setRevenueTrendData] = useState<any>(null);
    const [funnelData, setFunnelData] = useState<any>(null);
    const [agingData, setAgingData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchChartData();
    }, [tenantId, orgId]);

    const fetchChartData = async () => {
        try {
            setLoading(true);
            setError(null);

            // Fetch all revenue charts
            const [trendRes, funnelRes, agingRes] = await Promise.all([
                insightApi.getChartData('revenue', 'revenue_trend'),
                insightApi.getChartData('revenue', 'conversion_funnel'),
                insightApi.getChartData('revenue', 'aging_buckets'),
            ]);

            setRevenueTrendData(trendRes.data?.data?.data || []);
            setFunnelData(funnelRes.data?.data?.stages || []);
            setAgingData(agingRes.data?.data?.buckets || []);
        } catch (err: any) {
            setError(err.message || 'Failed to load revenue charts');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return <Skeleton.Cards count={3} />;
    }

    if (error) {
        return (
            <Alert variant="error" title="Failed to load charts">{error}</Alert>
        );
    }

    return (
        <Grid columns={12} gap="lg">
            {/* Revenue vs Target Trend */}
            {(isModuleEnabled('crm') || isModuleEnabled('accounting')) && revenueTrendData && (
                <GridItem span={6}>
                <ChartContainer
                    title="Revenue vs Target"
                    description="Monthly performance comparison"
                    chartId="revenue-trend-chart"
                    exportData={revenueTrendData}
                >
                    <LineChartComponent
                        data={revenueTrendData}
                        xAxisKey="date"
                        series={[
                            { key: 'actual', name: 'Actual Revenue', color: SEGMENT_COLORS.revenue.primary },
                            { key: 'target', name: 'Target Revenue', color: 'rgb(var(--nb-chart-6))' },
                        ]}
                        height={280}
                        segmentColor="revenue"
                        formatValue={(value) => formatCurrency(value)}
                        formatXAxis={(value) => formatDate(value)}
                    />
                </ChartContainer>
                </GridItem>
            )}

            {/* Deal Conversion Funnel */}
            {isModuleEnabled('crm') && funnelData && (
                <GridItem span={6}>
                <ChartContainer
                    title="Deal Conversion Funnel"
                    description="Sales pipeline progression"
                    chartId="conversion-funnel-chart"
                    exportData={funnelData}
                >
                    <FunnelChartComponent
                        data={funnelData}
                        height={320}
                        segmentColor="revenue"
                        formatValue={(value) => formatCurrency(value)}
                    />
                </ChartContainer>
                </GridItem>
            )}

            {/* Invoice Aging Distribution */}
            {isModuleEnabled('accounting') && agingData && (
                <GridItem span={12}>
                <ChartContainer
                    title="Invoice Aging Distribution"
                    description="Outstanding invoices by age bucket"
                    chartId="aging-buckets-chart"
                    exportData={agingData}
                >
                    <BarChartComponent
                        data={agingData}
                        xAxisKey="name"
                        series={[{ key: 'value', name: 'Amount', color: SEGMENT_COLORS.revenue.primary }]}
                        height={280}
                        segmentColor="revenue"
                        formatValue={(value) => formatCurrency(value)}
                    />
                </ChartContainer>
                </GridItem>
            )}
        </Grid>
    );
};
