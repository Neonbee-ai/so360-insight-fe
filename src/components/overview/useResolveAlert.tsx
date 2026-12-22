import React, { useCallback, useState } from 'react';
import { ResolveNoteDialog, toast } from '@so360/design-system';
import { insightApi } from '../../services/insightApi';

/**
 * One resolve flow for every Insight surface (overview, Signals, at-a-glance, segment, dashboard), on the single
 * DS ResolveNoteDialog: the user writes the note (insight-be rejects an empty one), so no caller sends fixed text.
 * `onResolved` runs after the API accepted it. A failed call keeps the dialog open with the note.
 */
export function useResolveAlert(onResolved: (alertId: string) => void | Promise<void>) {
    const [target, setTarget] = useState<{ id: string; title?: string } | null>(null);

    const requestResolve = useCallback((id: string, title?: string) => setTarget({ id, title }), []);

    const confirm = async (note: string) => {
        if (!target) return;
        const id = target.id;
        await insightApi.resolveAlert(id, note);
        toast.success('Signal resolved');
        setTarget(null);
        await onResolved(id);
    };

    const dialog = (
        <ResolveNoteDialog
            open={target !== null}
            title="Resolve signal"
            submitLabel="Resolve signal"
            description={target?.title}
            name="resolve-signal"
            onClose={() => setTarget(null)}
            onSubmit={confirm}
        />
    );
    return { requestResolve, dialog };
}
