/**
 * Chart Utilities
 * Shared utilities for chart components including colors, formatters, and theme constants
 */

// NOTE: formatCurrency, formatDate, formatPercentage are now re-exported from @so360/formatters
// These functions use business settings (currency, date format, locale) from context
// For standalone/mock usage, import createFormatters from @so360/formatters

// Comb theme tokens (RGB triplets), so a theme change reaches every chart
const token = (name: string, alpha?: number): string =>
    alpha === undefined ? `rgb(var(--nb-${name}))` : `rgb(var(--nb-${name}) / ${alpha})`;

const segmentPalette = (name: string) => ({
    primary: token(name),
    secondary: token(name, 0.7),
    tertiary: token(name, 0.45),
    gradient: [token(name), token(name, 0.7)],
    // Soft fills that page text stays readable on, in light and dark
    tints: [token(name, 0.3), token(name, 0.2), token(name, 0.12)],
});

// Color Palettes by Segment
export const SEGMENT_COLORS = {
    revenue: segmentPalette('chart-1'),
    execution: segmentPalette('chart-5'),
    delivery: segmentPalette('success'),
    workforce: segmentPalette('chart-2'),
    finance: segmentPalette('chart-4'),
};

// Status Colors
export const STATUS_COLORS = {
    positive: token('success'),
    negative: token('danger'),
    neutral: token('fg-muted'),
    warning: token('warning'),
    info: token('info'),
};

// Theme Colors (Comb tokens)
export const THEME_COLORS = {
    background: token('bg'),
    cardBackground: token('surface', 0.5),
    border: token('border'),
    text: {
        primary: token('fg'),
        secondary: token('fg-muted'),
        tertiary: token('fg-subtle'),
    },
    grid: token('fg-subtle'),
    tooltip: {
        background: token('surface'),
        border: token('border'),
        text: token('fg'),
    },
};

// Number Formatters - These use hardcoded locale for non-currency formatting
export const formatNumber = (value: number, decimals: number = 0): string => {
    return new Intl.NumberFormat('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    }).format(value);
};

export const formatCompactNumber = (value: number): string => {
    return new Intl.NumberFormat('en-US', {
        notation: 'compact',
        compactDisplay: 'short',
        maximumFractionDigits: 1,
    }).format(value);
};

// Re-export business settings-aware formatters from @so360/formatters
// These formatters use context: currency, date format, locale
export { formatCurrency, formatDate } from '@so360/formatters';

// Wrapper for formatPercentage to match chart signature (value, decimals).
// @so360/formatters' formatPercentage uses Intl's 'percent' style, which expects
// a FRACTION (0.15 -> "15%") — but every caller in this codebase passes a value
// already scaled 0-100 (e.g. 45.2 meaning "45.2%"), so we divide by 100 here
// rather than at each call site.
import { formatPercentage as formatPercentageBase } from '@so360/formatters';
export const formatPercentage = (value: number, decimals: number = 1): string => {
    return formatPercentageBase(value / 100, 'en-US', decimals);
};

export type KpiFormatKind = 'currency' | 'percentage' | 'time' | 'count';

/**
 * Classify a KPI's free-text `unit` column into a display format kind.
 * `unit` is either the literal sentinel 'currency' (live-fallback path, before
 * the org's base currency is resolved) or a resolved 3-letter ISO code (e.g.
 * 'INR', 'AED') once snapshotted — see batch-computation.service.ts.
 */
export const classifyKpiUnit = (unit: string): KpiFormatKind => {
    if (!unit) return 'count';
    if (unit === 'currency' || /^[A-Z]{3}$/.test(unit)) return 'currency';
    if (unit === '%') return 'percentage';
    if (unit === 'days' || unit === 'hours') return 'time';
    return 'count';
};

// DateTime formatter (timezone-aware; defaults to UTC)
import { parseUtcDate } from '../../utils/datetime';
export const formatDateTime = (date: Date | string, locale: string = 'en-US', timezone: string = 'UTC'): string => {
    const dateObj = typeof date === 'string' ? parseUtcDate(date) : date;
    return new Intl.DateTimeFormat(locale, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: timezone,
    }).format(dateObj);
};

// Tooltip Style Generator
export const getTooltipStyle = () => ({
    contentStyle: {
        backgroundColor: THEME_COLORS.tooltip.background,
        border: `1px solid ${THEME_COLORS.tooltip.border}`,
        borderRadius: '0.5rem',
        padding: '0.75rem',
        color: THEME_COLORS.tooltip.text,
    },
    labelStyle: {
        color: THEME_COLORS.text.secondary,
        marginBottom: '0.25rem',
        fontSize: '0.875rem',
    },
    itemStyle: {
        color: THEME_COLORS.text.primary,
        fontSize: '0.875rem',
        padding: '0.125rem 0',
    },
});

// Chart Responsive Container Props
export const getResponsiveContainerProps = (height: number = 300) => ({
    width: '100%',
    height,
});

// Axis Style
export const getAxisStyle = () => ({
    stroke: THEME_COLORS.text.tertiary,
    fontSize: 12,
    fill: THEME_COLORS.text.tertiary,
});

// Grid Style
export const getGridStyle = () => ({
    stroke: THEME_COLORS.grid,
    strokeDasharray: '3 3',
    opacity: 0.2,
});

// Legend Style
export const getLegendStyle = () => ({
    iconSize: 12,
    fontSize: 12,
    color: THEME_COLORS.text.secondary,
});

// Calculate trend percentage
export const calculateTrendPercentage = (current: number, previous: number): number => {
    if (previous === 0) return 0;
    return ((current - previous) / previous) * 100;
};

// Get trend direction
export const getTrendDirection = (percentage: number): 'up' | 'down' | 'stable' => {
    if (Math.abs(percentage) < 1) return 'stable';
    return percentage > 0 ? 'up' : 'down';
};

// Get color by value (for heatmaps)
export const getHeatmapColor = (value: number, min: number, max: number): string => {
    const normalized = (value - min) / (max - min);

    if (normalized < 0.2) return token('border');
    if (normalized < 0.4) return token('border-strong');
    if (normalized < 0.6) return token('fg-subtle', 0.7);
    if (normalized < 0.8) return token('fg-subtle');
    return token('fg-muted');
};

// Generate data point labels
export const generateLabels = (data: any[], key: string): string[] => {
    return data.map(item => item[key]);
};

// Find min/max values for scaling
export const getMinMaxValues = (data: any[], key: string): { min: number; max: number } => {
    const values = data.map(item => item[key]);
    return {
        min: Math.min(...values),
        max: Math.max(...values),
    };
};
