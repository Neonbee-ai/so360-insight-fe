/**
 * Financial Control Charts
 * Chart visualizations for Finance segment KPIs
 */

import React, { useState, useEffect } from 'react';
import { Alert, Skeleton, Card, Grid, GridItem } from '@so360/design-system';
import {
    WaterfallChartComponent,
    LineChartComponent,
    BarChartComponent,
    formatCurrency,
} from '../charts';
import { insightApi } from '../../services/insightApi';
import { useModules } from '@so360/shell-context';
import { SEGMENT_COLORS, STATUS_COLORS } from '../charts/chartUtils';

interface FinanceChartsProps {
    tenantId: string;
    orgId: string;
}

export const FinanceCharts: React.FC<FinanceChartsProps> = ({ tenantId, orgId }) => {
    const { isModuleEnabled } = useModules();
    const [cashFlowData, setCashFlowData] = useState<any>(null);
    const [burnRateData, setBurnRateData] = useState<any>(null);
    const [expenseData, setExpenseData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchChartData();
    }, [tenantId, orgId]);

    const fetchChartData = async () => {
        try {
            setLoading(true);
            setError(null);

            // allSettled: one slow/failed chart must not blank the other two.
            const results = await Promise.allSettled([
                insightApi.getChartData('finance', 'cash_flow_waterfall'),
                insightApi.getChartData('finance', 'burn_rate_projection'),
                insightApi.getChartData('finance', 'expense_variance'),
            ]);
            const rows = (r: PromiseSettledResult<any>) =>
                r.status === 'fulfilled' ? r.value?.data?.data?.data || [] : [];

            setCashFlowData(rows(results[0]));
            setBurnRateData(rows(results[1]));
            setExpenseData(rows(results[2]));

            const firstFailure = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
            if (firstFailure && results.every((r) => r.status === 'rejected')) {
                throw firstFailure.reason;
            }
        } catch (err: any) {
            setError(err.message || 'Failed to load finance charts');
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
            {/* Cash Flow Waterfall */}
            {isModuleEnabled('accounting') && cashFlowData && (
                <GridItem span={12}>
                    <Card title="Cash Flow Waterfall">
                        <p className="text-sm text-fg-muted">Receivables, payables, and net position</p>
                        <WaterfallChartComponent
                            data={cashFlowData}
                            height={320}
                            formatValue={(value) => formatCurrency(value)}
                        />
                    </Card>
                </GridItem>
            )}

            {/* Burn Rate with Projection */}
            {isModuleEnabled('accounting') && burnRateData && (
                <GridItem span={6}>
                    <Card title="Burn Rate & Projection">
                        <p className="text-sm text-fg-muted">Historical and forecasted burn</p>
                        <LineChartComponent
                            data={burnRateData}
                            xAxisKey="month"
                            series={[
                                { key: 'actual', name: 'Actual Burn', color: SEGMENT_COLORS.finance.primary },
                                { key: 'projected', name: 'Projected', color: 'rgb(var(--nb-chart-6))' },
                            ]}
                            height={280}
                            segmentColor="finance"
                            formatValue={(value) => formatCurrency(value)}
                        />
                    </Card>
                </GridItem>
            )}

            {/* Expense Variance */}
            {isModuleEnabled('accounting') && expenseData && (
                <GridItem span={6}>
                    <Card title="Expense Variance">
                        <p className="text-sm text-fg-muted">Budget vs actual by category</p>
                        <BarChartComponent
                            data={expenseData}
                            xAxisKey="category"
                            series={[
                                { key: 'budgeted', name: 'Budget', color: STATUS_COLORS.neutral },
                                { key: 'actual', name: 'Actual', color: SEGMENT_COLORS.finance.primary },
                            ]}
                            height={280}
                            segmentColor="finance"
                            formatValue={(value) => formatCurrency(value)}
                        />
                    </Card>
                </GridItem>
            )}
        </Grid>
    );
};
