import React, { useEffect, useState } from 'react';
import { Modal, Textarea } from '@so360/design-system';

export interface ResolveSignalModalProps {
    open: boolean;
    /** Signal being resolved (title shown as the description). */
    signalTitle?: string;
    busy?: boolean;
    onClose: () => void;
    /** Called with the trimmed, non-empty note. */
    onConfirm: (note: string) => void;
}

/** Resolve dialog shared by the overview and the Signals page: the resolution note is required (server returns 400 without it). */
export const ResolveSignalModal: React.FC<ResolveSignalModalProps> = ({ open, signalTitle, busy, onClose, onConfirm }) => {
    const [note, setNote] = useState('');
    const [touched, setTouched] = useState(false);
    useEffect(() => {
        if (open) {
            setNote('');
            setTouched(false);
        }
    }, [open]);
    const trimmed = note.trim();
    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        setTouched(true);
        if (trimmed) onConfirm(trimmed);
    };
    return (
        <Modal
            open={open}
            onClose={onClose}
            size="md"
            title="Resolve signal"
            description={signalTitle}
            formId="resolve-signal-form"
            submitLabel="Resolve signal"
            submitLoading={busy}
            dismissible={!busy}
            dirty={trimmed.length > 0}
            name="resolve-signal"
        >
            <form id="resolve-signal-form" onSubmit={submit}>
                <Textarea
                    name="resolution_note"
                    label="Resolution note"
                    required
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    error={touched && !trimmed ? 'Add a note so the next person knows what was done.' : undefined}
                    hint="Visible on the resolved signal with your name."
                />
            </form>
        </Modal>
    );
};
