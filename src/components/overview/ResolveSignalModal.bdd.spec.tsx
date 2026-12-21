import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect } from 'vitest';
import { ResolveSignalModal } from './ResolveSignalModal';

describe('ResolveSignalModal (BDD)', () => {
    it('Given the dialog is open / When the note is blank and Resolve is pressed / Then it asks for a note and does not confirm', async () => {
        const onConfirm = vi.fn();
        render(<ResolveSignalModal open signalTitle="Invoice INV-1 is overdue" onClose={vi.fn()} onConfirm={onConfirm} />);
        await userEvent.type(screen.getByLabelText('Resolution note'), '   ');
        await userEvent.click(screen.getByRole('button', { name: 'Resolve signal' }));
        expect(onConfirm).not.toHaveBeenCalled();
        expect(screen.getByRole('alert')).toHaveTextContent(/add a note/i);
    });

    it('Given the dialog is open / When a note is typed and Resolve is pressed / Then the trimmed note is confirmed', async () => {
        const onConfirm = vi.fn();
        render(<ResolveSignalModal open onClose={vi.fn()} onConfirm={onConfirm} />);
        await userEvent.type(screen.getByLabelText('Resolution note'), '  Called the customer  ');
        await userEvent.click(screen.getByRole('button', { name: 'Resolve signal' }));
        expect(onConfirm).toHaveBeenCalledWith('Called the customer');
    });

    it('Given the dialog is closed / When rendered / Then nothing is shown', () => {
        render(<ResolveSignalModal open={false} onClose={vi.fn()} onConfirm={vi.fn()} />);
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
});
