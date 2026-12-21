import React, { useCallback, useState } from 'react';
import { toast } from '@so360/design-system';
import { insightApi } from '../../services/insightApi';
import { ResolveSignalModal } from './ResolveSignalModal';

/**
 * One resolve flow for every Insight surface (at-a-glance, segment, dashboard): the user writes the note
 * (insight-be rejects an empty one), so no caller sends fixed text. `onResolved` runs after the API accepted it.
 */
export function useResolveAlert(onResolved: (alertId: string) => void | Promise<void>) {
    const [target, setTarget] = useState<{ id: string; title?: string } | null>(null);
    const [busy, setBusy] = useState(false);

    const requestResolve = useCallback((id: string, title?: string) => setTarget({ id, title }), []);

    const confirm = async (note: string) => {
        if (!target) return;
        setBusy(true);
        try {
            await insightApi.resolveAlert(target.id, note);
            toast.success('Alert resolved');
            const id = target.id;
            setTarget(null);
            await onResolved(id);
        } catch (err) {
            console.error('Failed to resolve alert:', err);
        } finally {
            setBusy(false);
        }
    };

    const dialog = <ResolveSignalModal open={target !== null} signalTitle={target?.title} busy={busy} onClose={() => setTarget(null)} onConfirm={confirm} />;
    return { requestResolve, dialog };
}
