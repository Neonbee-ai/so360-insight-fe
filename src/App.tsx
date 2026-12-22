import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useParams, useNavigate, useLocation } from 'react-router-dom';
import { useShellBridge, useFeatureFlags } from '@so360/shell-context';
import { OVERVIEW_V2_FLAG } from './utils/overviewV2';
import { Button, CombScope, FeatureRoute, Skeleton } from '@so360/design-system';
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
const SignalsPage = lazy(() =>
    import('./pages/SignalsPage').then(m => ({ default: m.SignalsPage }))
);
const InsightOverviewV2 = lazy(() =>
    import('./pages/InsightOverviewV2').then(m => ({ default: m.InsightOverviewV2 }))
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

// Route-level upgrade prompt shown when a segment's feature is `locked`.
const UpgradeLocked = () => {
    const navigate = useNavigate();
    return (
        <div className="flex flex-col items-center justify-center min-h-96 gap-4 text-center px-6">
            <div>
                <h2 className="text-lg font-semibold text-fg">This feature is part of a higher plan</h2>
                <p className="text-sm text-fg-muted mt-1">Upgrade your plan to unlock it.</p>
            </div>
            <Button type="button" onClick={() => navigate('/org/billing')}>
                Upgrade plan
            </Button>
        </div>
    );
};

// Route-level panel shown when a segment's feature is `disabled` (admin turned it off).
const FeatureUnavailable = () => (
    <div className="flex flex-col items-center justify-center min-h-96 gap-2 text-center px-6">
        <h2 className="text-lg font-semibold text-fg">Feature unavailable</h2>
        <p className="text-sm text-fg-muted">This feature has been turned off for your organization.</p>
    </div>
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
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <h2 className="text-lg font-semibold text-fg">You don&apos;t have access to this page</h2>
            <p className="mt-2 max-w-md text-sm text-fg-subtle">
                Your role doesn&apos;t include permission for this page. Ask an administrator if you need it.
            </p>
        </div>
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
        return <RecordNotFound listPath="/insight" listLabel="Insight" />;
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
            lockedFallback={<UpgradeLocked />}
            disabledFallback={<FeatureUnavailable />}
        >
            <MyPipelinePage />
        </FeatureRoute>
    );
};

// `/` renders Overview v2 when submodule:insight:overview_v2 is on, else the legacy dashboard. Segment drill-down
// routes (/insight/:segmentCode) always use InsightDashboard.
/** Old /insight/alerts links land on /insight/signals (keeps the module prefix and query string). */
export const AlertsRedirect: React.FC = () => {
    const location = useLocation();
    return <Navigate to={`${location.pathname.replace(/\/alerts\/?$/, '/signals')}${location.search}`} replace />;
};

export const OverviewRoute: React.FC = () => {
    const shell = useShellBridge();
    const { effectiveFlags } = useFeatureFlags();
    if (shell && shell.effectiveFlagsLoaded === false) return <RouteFallback />;
    // Fails closed: isFeatureEnabled answers true for a flag nobody registered, which would swap the legacy dashboard
    // out for every org. v2 shows only when the flag is present in the effective flags AND enabled.
    return effectiveFlags?.[OVERVIEW_V2_FLAG]?.enabled === true ? <InsightOverviewV2 /> : <InsightDashboard />;
};

function App() {
    const navigate = useNavigate();
    return (
        <CombScope module="insight" root={{ label: 'Insight', to: '/insight' }} navigate={(to) => navigate(to)}>
        <MfeShellInitializer>
            <Suspense fallback={<RouteFallback />}>
                <Routes>
                    <Route path="/" element={<PermissionGuard permission="analytics.view"><OverviewRoute /></PermissionGuard>} />

                    {/* Signals (/insight/signals) is the alerts page; the old /alerts path redirects here. Both before :segmentCode. */}
                    <Route path="alerts" element={<AlertsRedirect />} />
                    <Route path="signals" element={<PermissionGuard permission="analytics.view"><SignalsPage /></PermissionGuard>} />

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
