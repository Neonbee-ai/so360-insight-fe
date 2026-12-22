import React from 'react';
export const Button = ({ children, ...props }: any) => React.createElement('button', props, children);
export const Input = ({ ...props }: any) => React.createElement('input', props);
export const Select = ({ children, options, onValueChange, onChange, placeholder, label, ...props }: any) =>
  React.createElement(
    'select',
    { ...props, 'aria-label': props['aria-label'] ?? label, onChange: (e: any) => { onChange?.(e); onValueChange?.(e.target.value); } },
    options
      ? [
          placeholder ? React.createElement('option', { key: '__ph', value: '' }, placeholder) : null,
          ...options.map((o: any) => React.createElement('option', { key: o.value, value: o.value }, o.label)),
        ]
      : children,
  );
export const IconButton = ({ label, icon, variant: _v, size: _s, ...props }: any) =>
  React.createElement('button', { type: 'button', 'aria-label': label, title: label, ...props }, icon);
export const TextField = ({ label: _l, size: _s, ...props }: any) => React.createElement('input', props);
export const Tabs = ({ items = [], value, onChange, name, variant: _v, ...props }: any) =>
  React.createElement(
    'div',
    { role: 'tablist', 'data-name': name, ...props },
    items.map((it: any) =>
      React.createElement(
        'button',
        { key: it.id, role: 'tab', type: 'button', 'aria-selected': it.id === value, disabled: it.disabled, onClick: () => onChange?.(it.id) },
        it.icon, it.label,
      ),
    ),
  );
export const SegmentedControl = ({ options = [], value, onChange, name, ...props }: any) =>
  React.createElement(
    'div',
    { role: 'radiogroup', 'aria-label': props['aria-label'] },
    options.map((o: any) =>
      React.createElement(
        'button',
        { key: o.value, role: 'radio', type: 'button', 'aria-checked': o.value === value, onClick: () => onChange?.(o.value) },
        o.label, o.count != null ? ` ${o.count}` : null,
      ),
    ),
  );
export const Modal = ({ open, onClose, title, description, formId, submitLabel = 'Save', cancelLabel = 'Cancel', submitLoading, children, name: _n, size: _s, dismissible: _d, dirty: _dy, ...props }: any) =>
  open === false
    ? null
    : React.createElement('div', { role: 'dialog', 'aria-label': typeof title === 'string' ? title : undefined, ...props },
        React.createElement('h2', null, title),
        description ? React.createElement('p', null, description) : null,
        children,
        formId
          ? React.createElement('div', null,
              React.createElement('button', { type: 'button', onClick: onClose }, cancelLabel),
              React.createElement('button', { type: 'submit', form: formId, disabled: submitLoading }, submitLabel))
          : null);
export const Card = ({ children, title, description, headerDivider: _hd, name: _n, actions, footer, padding: _p, onClick, ...props }: any) =>
  React.createElement(
    'div',
    { ...props, onClick, role: onClick ? 'button' : undefined },
    title ? React.createElement('h3', null, title) : null,
    description ? React.createElement('p', null, description) : null,
    actions ?? null,
    children,
    footer ?? null,
  );
export const Badge = ({ children, variant: _v, tone: _t, size: _s, dot: _d, shape: _sh, ...props }: any) => React.createElement('span', props, children);
export const Spinner = (props: any) => React.createElement('div', props);
export const Tooltip = ({ children, ...props }: any) => React.createElement('div', props, children);
export const PeopleSelector = ({ children, ...props }: any) => React.createElement('div', props, children);
export const UserSelector = ({ children, ...props }: any) => React.createElement('div', props, children);
export const DepartmentSelector = ({ children, ...props }: any) => React.createElement('div', props, children);
export const LeaveCalendar = (props: any) => React.createElement('div', props);
export const ReviewForm = ({ children, ...props }: any) => React.createElement('div', props, children);
export const QuotaBar = (props: any) => React.createElement('div', props);
export const QuotaGate = ({ children }: any) => React.createElement(React.Fragment, null, children);

/**
 * FeatureGate — inline widget gating. Mirrors the real component's 5-state model.
 */
export const FeatureGate = ({ state, loading, children, fallback = null }: any): any => {
  if (loading) return null;
  if (state === 'hidden') return React.createElement(React.Fragment, null, fallback);
  if (state === 'enabled') return React.createElement(React.Fragment, null, children);
  // read_only / disabled / locked — render children (inert wrapper not needed in tests)
  return React.createElement(React.Fragment, null, children);
};

/**
 * FeatureRoute — route-level gating. Mirrors the real component's 5-state model exactly
 * so App.spec.tsx SegmentRoute tests pass without mocking @so360/design-system.
 */
export const FeatureRoute = ({ state, loading, children, hiddenFallback = null, lockedFallback, disabledFallback }: any): any => {
  if (loading) return null;
  if (state === 'hidden') return React.createElement(React.Fragment, null, hiddenFallback ?? null);
  if (state === 'locked') return React.createElement(React.Fragment, null, lockedFallback ?? children);
  if (state === 'disabled') {
    return React.createElement(React.Fragment, null, disabledFallback !== undefined ? disabledFallback : children);
  }
  // enabled / read_only
  return React.createElement(React.Fragment, null, children);
};

// ===== Universal toast (Phase 3 toast standardization) =====
export const toast = {
  success: (_message: any, _opts?: any) => 'toast-id',
  error: (_message: any, _opts?: any) => 'toast-id',
  warning: (_message: any, _opts?: any) => 'toast-id',
  info: (_message: any, _opts?: any) => 'toast-id',
  promise: <T,>(p: Promise<T> | (() => Promise<T>), _msgs?: any) => (typeof p === 'function' ? (p as () => Promise<T>)() : p),
  dismiss: (_id?: string) => {},
};
export const useToast = () => toast;
export const getErrorMessage = (_e: any, fallback?: string) => fallback ?? 'error';
export const attachToastErrorHandler = (_client?: any, _opts?: any) => 0;
export const toastBus = { subscribe: () => () => {}, getToasts: () => [], dismiss: (_id?: string) => {} };
export const ToastViewport = () => null;
export const ToastProvider = ({ children }: any) => React.createElement(React.Fragment, null, children);

// ===== Comb layout stubs (slots render inline so specs can assert on content) =====
const passthrough = (tag = 'div') => ({ children, ...props }: any) => React.createElement(tag, { 'data-testid': props['data-testid'] }, children);
export const Grid: any = passthrough();
export const GridItem: any = ({ children, span, ...props }: any) =>
  React.createElement('div', { 'data-testid': props['data-testid'], ...(span ? { className: `col-span-${span}` } : {}) }, children);
Grid.Item = GridItem;
export const Stack: any = passthrough();
export const Cluster: any = passthrough();
export const Split: any = passthrough();
export const KpiCard = ({ label, value, hint, onClick, format, prefix, suffix, delta, deltaAbs, formatDeltaAbs, deltaLabel, series, bare, icon: _i, loading: _l, name: _n, className: _c, ...props }: any) =>
  React.createElement('div', { 'data-testid': props['data-testid'] ?? 'kpi-card-ds', 'data-bare': bare ? 'true' : undefined, ...(onClick ? { role: 'button', onClick } : {}) },
    React.createElement('span', null, label), ' ',
    prefix != null && prefix !== false ? React.createElement('small', { 'data-testid': 'kpi-prefix' }, prefix) : null,
    React.createElement('span', null, format && typeof value === 'number' ? format(value) : value),
    suffix != null && suffix !== false ? React.createElement('small', { 'data-testid': 'kpi-suffix' }, suffix) : null,
    hint != null ? React.createElement('span', null, hint) : null,
    delta !== undefined || deltaAbs !== undefined
      ? React.createElement('div', { 'data-testid': 'kpi-delta' },
          delta !== undefined ? React.createElement('span', { 'data-testid': 'kpi-delta-pct' }, `${delta > 0 ? '+' : ''}${delta}%`) : null,
          delta !== undefined && delta !== 0 ? React.createElement('span', { className: 'sr-only' }, delta > 0 ? 'increase' : 'decrease') : null,
          deltaAbs !== undefined ? React.createElement('span', { 'data-testid': 'kpi-delta-abs' }, `${deltaAbs > 0 ? '+' : ''}${formatDeltaAbs ? formatDeltaAbs(deltaAbs) : deltaAbs}`) : null,
          deltaLabel ? React.createElement('span', null, deltaLabel) : null)
      : null,
    series && series.length >= 2 ? React.createElement('div', { 'data-testid': 'kpi-spark' }) : null);
export const EmptyState = ({ title, description, action }: any) =>
  React.createElement(
    'div',
    null,
    React.createElement('p', null, title),
    description ? React.createElement('p', null, description) : null,
    action ? React.createElement('button', { type: 'button', onClick: action.onClick }, action.label) : null,
  );
export const Banner = ({ title, children, action }: any) =>
  React.createElement('div', { role: 'alert' }, title ? React.createElement('strong', null, title) : null, children,
    action ? React.createElement('button', { type: 'button', onClick: action.onClick }, action.label) : null);
/** CombScope mirror: provides module/root/navigate; page trails prepend the root crumb like resolveTrail. */
const CombScopeCtx = React.createContext<any>(null);
export const CombScope = ({ children, ...scope }: any) =>
  React.createElement(CombScopeCtx.Provider, { value: scope }, children);
export const useCombScope = () => React.useContext(CombScopeCtx);
const TrailNav = ({ trail = [] }: { trail?: any[] }) => {
  const scope = React.useContext(CombScopeCtx);
  const root = scope?.root;
  const items = root && trail[0]?.label !== root.label ? [root, ...trail] : trail;
  if (!items.length) return null;
  return React.createElement(
    'nav',
    { 'aria-label': 'Breadcrumb' },
    items.map((t: any) =>
      React.createElement('button', { key: t.label, type: 'button', onClick: t.onClick ?? (t.to ? () => scope?.navigate?.(t.to) : undefined) }, t.label),
    ),
  );
};
const trailNode = (trail: any[] = []) => React.createElement(TrailNav, { trail });
const pageShell = (testid: string) => ({
  title, description, trail, meta, status, filters, toolbarEnd, secondaryActions, headerSecondaryActions, primaryAction,
  kpis, primary, secondary, bottom, views, search, tabs, activeTab, onTabChange, sidePanel, children, loading,
  filterConfig, isEmpty, empty, pagination, footer,
}: any) =>
  React.createElement(
    'section',
    { 'data-testid': testid },
    trailNode(trail),
    React.createElement('h1', null, title),
    description ? React.createElement('p', null, description) : null,
    status ?? null,
    meta ?? null,
    secondaryActions ?? null,
    headerSecondaryActions ?? null,
    primaryAction ?? null,
    views ?? null,
    search ?? null,
    filters ?? null,
    toolbarEnd ?? null,
    tabs && tabs.length
      ? React.createElement(Tabs, { items: tabs, value: activeTab, onChange: onTabChange, name: 'Sections' })
      : null,
    filterConfig
      ? filterConfig.fields.map((f: any) =>
          React.createElement(Select, {
            key: f.key, name: f.key, 'aria-label': f.label, value: filterConfig.values[f.key] ?? '',
            options: [{ value: '', label: `All ${f.label}` }, ...(f.options ?? [])],
            onChange: (e: any) => filterConfig.onChange({ ...filterConfig.values, [f.key]: e.target.value }),
          }))
      : null,
    kpis ?? null,
    primary ?? null,
    secondary ?? null,
    bottom ?? null,
    // Real Comb templates swap children for a busy skeleton while loading.
    loading ? React.createElement('div', { 'data-slot': 'loading', 'aria-busy': 'true' }, React.createElement('span', { className: 'sr-only' }, 'Loading…')) : (isEmpty && empty ? empty : children),
    pagination ?? null,
    footer ? React.createElement('footer', null, footer) : null,
    sidePanel ?? null,
  );
export const DashboardPageTemplate = pageShell('dashboard-page-template');
export const DetailPageTemplate = pageShell('detail-page-template');
export const ListPageTemplate = pageShell('list-page-template');
const SkeletonBase = ({ className = '', ...props }: any) =>
  React.createElement('div', { 'data-testid': props['data-testid'] ?? 'skeleton', className: `animate-pulse ${className}` });
const skeletonPreset = (props: any) =>
  React.createElement('div', { 'data-testid': props['data-testid'] ?? 'skeleton', 'aria-busy': true }, React.createElement('span', { className: 'sr-only' }, 'Loading…'));
export const Skeleton = Object.assign(SkeletonBase, Object.fromEntries(
  ['Page', 'Header', 'Toolbar', 'List', 'Dashboard', 'Fields', 'Settings', 'Canvas', 'Form', 'Detail', 'Table', 'Cards', 'Kpis'].map((k) => [k, skeletonPreset])));
export const Alert = ({ title, children, variant: _v, action }: any) =>
  React.createElement('div', { role: 'alert' }, title ? React.createElement('strong', null, title) : null, children,
    action ? React.createElement('button', { type: 'button', onClick: action.onClick }, action.label) : null);
export const DataTable = ({ columns = [], rows = [], rowKey, ...props }: any) =>
  React.createElement('div', { 'data-testid': props['data-testid'] ?? 'data-table' },
    rows.map((r: any, i: number) =>
      React.createElement('div', { key: rowKey ? rowKey(r) : i, role: 'row' },
        columns.map((c: any) => React.createElement('span', { key: c.key, 'data-col': c.key }, c.render ? c.render(r) : r[c.key])),
        props.rowActions ? props.rowActions(r).map((i: any) => React.createElement('button', { key: i.label, type: 'button', onClick: i.onSelect }, i.label)) : null)));


// ===== Home v2 pieces (BriefCard, SummaryRows, Link, Textarea, DateRangePicker, Pagination) =====
export const Link = ({ href, onNavigate, children }: any) =>
  React.createElement('a', { href, onClick: (e: any) => { if (onNavigate) { e.preventDefault(); onNavigate(href); } } }, children);
export const SummaryRows = ({ rows = [] }: any) =>
  React.createElement('dl', null, rows.filter((r: any) => !r.hidden).map((r: any, i: number) =>
    React.createElement('div', { key: r.key ?? i, 'data-row': r.key },
      React.createElement('dt', null, r.label), React.createElement('dd', { 'data-testid': r['data-testid'] }, r.value))));
export const Textarea = ({ label, error, hint, name, onChange, value }: any) =>
  React.createElement('label', null, label,
    React.createElement('textarea', { name, value, onChange, 'aria-label': label }),
    error ? React.createElement('span', { role: 'alert' }, error) : null,
    hint ? React.createElement('span', null, hint) : null);
export const Pagination = ({ currentPage, totalPages, onPageChange }: any) =>
  React.createElement('nav', { 'aria-label': 'Pagination' },
    React.createElement('span', null, `Page ${currentPage} of ${totalPages}`),
    React.createElement('button', { type: 'button', onClick: () => onPageChange(currentPage + 1) }, 'Next page'));
export const formatCompareRange = (r: any, _locale?: string) => `${r.start}..${r.end}`;
export const DateRangePicker = ({ presets = [], onChange, compare, value }: any) =>
  React.createElement('div', { 'data-testid': 'range-picker', 'data-start': value?.start, 'data-end': value?.end, 'data-compare': compare?.mode },
    presets.map((p: any) => React.createElement('button', { key: p.label, type: 'button', onClick: () => onChange?.(p.getRange(new Date())) }, p.label)),
    (compare?.options ?? []).map((o: any) => React.createElement('button', { key: o.value, type: 'button', onClick: () => compare.onModeChange(o.value, null) }, o.label)));
export const BriefCard = ({ title, description, segments = [], segment, onSegmentChange, aside, generatedAt, onRefresh, refreshing, refreshLabel = 'Refresh now', announce }: any) => {
  const active = segments.find((s: any) => s.id === segment) ?? segments[0];
  return React.createElement('section', { 'aria-label': title, 'data-testid': 'brief-card' },
    React.createElement('h2', null, title), description ? React.createElement('p', null, description) : null,
    React.createElement('div', { role: 'tablist' }, segments.map((s: any) =>
      React.createElement('button', { key: s.id, role: 'tab', type: 'button', 'aria-selected': s.id === active?.id, onClick: () => onSegmentChange?.(s.id) }, `${s.label} ${s.count}`))),
    active ? React.createElement('div', null,
      React.createElement('p', { 'data-testid': 'brief-position' }, active.position),
      active.issues.map((it: any) => React.createElement('div', { key: it.id, 'data-testid': 'brief-issue' },
        React.createElement('span', null, it.issue), React.createElement('span', null, it.solution),
        it.action ? React.createElement('button', { type: 'button', onClick: it.action.onClick }, it.action.label) : null))) : null,
    announce !== undefined ? React.createElement('span', { 'data-slot': 'announce', 'aria-live': 'polite', 'aria-atomic': 'true' }, announce) : null,
    aside ?? null,
    generatedAt ? React.createElement('span', null, generatedAt) : null,
    onRefresh ? React.createElement('button', { type: 'button', onClick: onRefresh, disabled: refreshing }, refreshLabel) : null);
};

// DotLabel: dot + label, no chip border (props mirror the real DS component; tone/size surface as data attributes).
export const DotLabel = ({ children, tone = 'neutral', size = 'sm', dot: _d, className: _c, ...props }: any) =>
  React.createElement('span', { 'data-slot': 'dot-label', 'data-tone': tone, 'data-size': size, 'data-testid': props['data-testid'] }, children);

// ===== Text, Progress, TwoLineCell, ResolveNoteDialog (props mirror the real DS components) =====
export const Text = ({ as = 'span', children, title, ...props }: any) =>
  React.createElement(as, { title, 'data-testid': props['data-testid'] }, children);
export const Progress = ({ value, max = 100, label, tone = 'brand', ...props }: any) => {
  const determinate = typeof value === 'number';
  const safeMax = max > 0 ? max : 100;
  return React.createElement('div', {
    role: 'progressbar', 'aria-label': label ?? 'Progress', 'aria-valuemin': 0, 'aria-valuemax': safeMax,
    'aria-valuenow': determinate ? Math.min(Math.max(value, 0), safeMax) : undefined, 'data-testid': props['data-testid'], 'data-tone': tone,
  });
};
export const TwoLineCell = ({ primary, secondary, wrap = false, emphasis = 'regular', ...props }: any) =>
  React.createElement('span', { 'data-slot': 'two-line-cell', 'data-testid': props['data-testid'], 'data-wrap': String(wrap), 'data-emphasis': emphasis },
    React.createElement('span', { 'data-slot': 'primary' }, primary),
    secondary != null && secondary !== false && secondary !== '' ? React.createElement('span', { 'data-slot': 'secondary' }, secondary) : null);
const ResolveNoteForm = ({ onClose, onSubmit, title, description, label, submitLabel }: any) => {
  const [note, setNote] = React.useState('');
  const trimmed = note.trim();
  return React.createElement('div', { role: 'dialog', 'aria-label': title },
    React.createElement('h2', null, title),
    description ? React.createElement('p', null, description) : null,
    React.createElement('form', { onSubmit: (e: any) => { e.preventDefault(); if (trimmed) void Promise.resolve(onSubmit(trimmed)).catch(() => undefined); } },
      React.createElement('label', null, label, React.createElement('textarea', { 'aria-label': label, value: note, onChange: (e: any) => setNote(e.target.value) })),
      React.createElement('button', { type: 'button', onClick: onClose }, 'Cancel'),
      React.createElement('button', { type: 'submit', disabled: !trimmed }, submitLabel)));
};
export const ResolveNoteDialog = ({ open, onClose, onSubmit, title = 'Resolve with a note', description, label = 'Resolution note', submitLabel = 'Resolve' }: any) =>
  open ? React.createElement(ResolveNoteForm, { onClose, onSubmit, title, description, label, submitLabel }) : null;
