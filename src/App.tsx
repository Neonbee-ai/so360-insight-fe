import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useParams, useNavigate } from 'react-router-dom';
import { useShellBridge } from '@so360/shell-context';
import { CombScope, DashboardPageTemplate, EmptyState, FeatureRoute, Skeleton } from '@so360/design-system';
import { MfeShellInitializer } from './components/MfeShellInitializer';
import RecordNotFound from './components/RecordNotFound';

// Route components are lazy-loaded so recharts (~150KB gz, pulled in transitively
// by the dashboard's chart components) and the route trees are split out of the
// initial federated chunk and fetched only when a route actually renders.
const InsightDashboard = lazy(() =>
    import('./pages/InsightDashboard').then(m => ({ default: m.InsightDashboard }))
);
const MyPipelinePage = lazy(() =>
    import('./pages/MyPipelinePage').then(m => ({ default: m.MyPipelinePage }))
);
const AlertsPage = lazy(() =>
    import('./pages/AlertsPage').then(m => ({ default: m.AlertsPage }))
);

// Lightweight fallback shown while a lazy route chunk loads. Mirrors the
// existing "initializing" visual language so the swap is imperceptible.
const RouteFallback: React.FC = () => <Skeleton.Page template="dashboard" />;

// Flag-to-segment map: segments that require a specific plan flag.
// Must match the Shell nav gate (moduleNavConfig `insight:finance`) — the Finance
// page is the `submodule:insight:finance` submodule (growth), NOT the scale-tier
// `action:insight:export` action, which wrongly locked Growth owners out.
const SEGMENT_FLAG_MAP: Record<string, string> = {
    finance: 'submodule:insight:finance',
};

// Gate / denial states render inside the Comb DashboardPageTemplate so the page always has its one title area.
export const GatePage: React.FC<{ title: string; heading: string; description: string; action?: { label: string; onClick: () => void } }> = ({ title, heading, description, action }) => (
    <DashboardPageTemplate trail={[]} title={title}>
        <EmptyState title={heading} description={description} action={action} />
    </DashboardPageTemplate>
);

// Route-level upgrade prompt shown when a segment's feature is `locked`.
export const UpgradeLocked = ({ title = 'Insight' }: { title?: string }) => {
    const navigate = useNavigate();
    return (
        <GatePage
            title={title}
            heading="This feature is part of a higher plan"
            description="Upgrade your plan to unlock it."
            action={{ label: 'Upgrade plan', onClick: () => navigate('/org/billing') }}
        />
    );
};

// Route-level panel shown when a segment's feature is `disabled` (admin turned it off).
export const FeatureUnavailable = ({ title = 'Insight' }: { title?: string }) => (
    <GatePage title={title} heading="Feature unavailable" description="This feature has been turned off for your organization." />
);

// Guards a route on the signed-in user's ROLE PERMISSIONS — the page-level
// counterpart to the plan-flag gate above. A plan flag answers "is this feature
// in the plan"; this answers "may this user open it". Both must pass, so the two
// compose rather than replace one another.
//
// Fail-closed: while entitlements resolve (or with no bridge at all) the page is
// withheld rather than flashed. Denial renders an explanatory notice instead of
// a blank screen so "not allowed" is distinguishable from "broken". Codes are
// wildcard-aware via the shell bridge, matching the backend resolver exactly.
const PermissionGuard = ({ permission, children }: { permission: string | string[]; children: React.ReactNode }) => {
    const shell = useShellBridge();
    if (!shell || !shell.permissionsLoaded) return null;
    const codes = Array.isArray(permission) ? permission : [permission];
    const allowed = shell.hasAnyPermission
        ? shell.hasAnyPermission(...codes)
        : codes.some((c: string) => shell.hasPermission?.(c) ?? false);
    if (allowed) return <>{children}</>;
    return (
        <GatePage
            title="Insight"
            heading="You don't have access to this page"
            description="Your role doesn't include permission for this page. Ask an administrator if you need it."
        />
    );
};

// Renders InsightDashboard with the correct tab active for path-based routes
// e.g. /insight/revenue → InsightDashboard with initialTab="revenue"
// Keeps URL as-is so shell sidenav active state matches correctly.
// Segments listed in SEGMENT_FLAG_MAP are gated on the resolved 5-state model:
// enabled→render · read_only→inert · locked→upgrade prompt · disabled→unavailable · hidden→redirect.
/** Segment codes InsightDashboard can render; anything else in /insight/:segmentCode is an unknown id. */
export const KNOWN_SEGMENT_CODES = ['at-a-glance', 'revenue', 'execution', 'manufacturing', 'delivery', 'workforce', 'finance'];

const SegmentRoute: React.FC = () => {
    const { segmentCode } = useParams<{ segmentCode: string }>();
    const shell = useShellBridge();
    if (segmentCode && !KNOWN_SEGMENT_CODES.includes(segmentCode)) {
        return <DashboardPageTemplate trail={[]} title="Insight"><RecordNotFound listPath="/insight" listLabel="Insight" /></DashboardPageTemplate>;
    }
    const requiredFlag = segmentCode ? SEGMENT_FLAG_MAP[segmentCode] : undefined;
    const dashboard = <InsightDashboard initialTab={segmentCode} />;
    if (!requiredFlag) return dashboard;
    const state = shell?.getFeatureState ? shell.getFeatureState(requiredFlag) : 'enabled';
    return (
        <FeatureRoute
            state={state}
            loading={(shell?.effectiveFlagsLoaded === false)}
            hiddenFallback={<Navigate to="/" replace />}
            lockedFallback={<UpgradeLocked />}
            disabledFallback={<FeatureUnavailable />}
        >
            {dashboard}
        </FeatureRoute>
    );
};

// "My pipeline" — gated on submodule:insight:my_pipeline (5-state model).
export const MY_PIPELINE_FLAG = 'submodule:insight:my_pipeline';
const MyPipelineRoute: React.FC = () => {
    const shell = useShellBridge();
    const state = shell?.getFeatureState ? shell.getFeatureState(MY_PIPELINE_FLAG) : 'enabled';
    return (
        <FeatureRoute
            state={state}
            loading={(shell?.effectiveFlagsLoaded === false)}
            hiddenFallback={<Navigate to="/" replace />}
            lockedFallback={<UpgradeLocked title="My pipeline" />}
            disabledFallback={<FeatureUnavailable title="My pipeline" />}
        >
            <MyPipelinePage />
        </FeatureRoute>
    );
};

function App() {
    const navigate = useNavigate();
    return (
        <CombScope module="insight" root={{ label: 'Insight', to: '/insight' }} navigate={(to) => navigate(to)}>
        <MfeShellInitializer>
            <Suspense fallback={<RouteFallback />}>
                <Routes>
                    <Route path="/" element={<InsightDashboard />} />
                    <Route path="alerts" element={<PermissionGuard permission="analytics.view"><AlertsPage /></PermissionGuard>} />

                    {/* Shell nav entry "Signals" (/insight/signals) is the alerts page; without this it fell into :segmentCode -> not found. */}
                    <Route path="signals" element={<PermissionGuard permission="analytics.view"><AlertsPage /></PermissionGuard>} />

                    <Route path="my-pipeline" element={<PermissionGuard permission="analytics.view"><MyPipelineRoute /></PermissionGuard>} />

                    {/* Path-based segment routes — URL stays as /insight/revenue etc. */}
                    <Route path=":segmentCode" element={<PermissionGuard permission="analytics.view"><SegmentRoute /></PermissionGuard>} />
                </Routes>
            </Suspense>
        </MfeShellInitializer>
        </CombScope>
    );
}

export default App;
