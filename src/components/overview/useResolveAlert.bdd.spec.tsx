import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect } from 'vitest';

const resolveAlert = vi.fn().mockResolvedValue({});
vi.mock('../../services/insightApi', () => ({ insightApi: { resolveAlert: (...a: unknown[]) => resolveAlert(...a) } }));
vi.mock('@so360/design-system', async (orig) => ({ ...(await orig<object>()), toast: { success: vi.fn(), error: vi.fn() } }));

import { useResolveAlert } from './useResolveAlert';

const Host: React.FC<{ onResolved: (id: string) => void }> = ({ onResolved }) => {
    const { requestResolve, dialog } = useResolveAlert(onResolved);
    return <><button onClick={() => requestResolve('a1', 'Overdue invoices')}>open</button>{dialog}</>;
};

describe('useResolveAlert (BDD)', () => {
    it('Given Resolve was requested / When a note is typed and confirmed / Then the API gets that note and onResolved fires', async () => {
        const onResolved = vi.fn();
        render(<Host onResolved={onResolved} />);
        await userEvent.click(screen.getByText('open'));
        await userEvent.type(screen.getByLabelText('Resolution note'), 'Chased the customer');
        await userEvent.click(screen.getByRole('button', { name: 'Resolve signal' }));
        await waitFor(() => expect(resolveAlert).toHaveBeenCalledWith('a1', 'Chased the customer'));
        await waitFor(() => expect(onResolved).toHaveBeenCalledWith('a1'));
    });

    it('Given Resolve was requested / When the note is blank / Then nothing is sent', async () => {
        resolveAlert.mockClear();
        render(<Host onResolved={vi.fn()} />);
        await userEvent.click(screen.getByText('open'));
        await userEvent.click(screen.getByRole('button', { name: 'Resolve signal' }));
        expect(resolveAlert).not.toHaveBeenCalled();
    });
});
