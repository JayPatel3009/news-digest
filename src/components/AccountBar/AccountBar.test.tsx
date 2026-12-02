import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountBar } from './AccountBar';

const auth = vi.hoisted(() => ({
  session: {
    data: null as { user: { id: string; email: string } } | null,
  },
  signOut: vi.fn(),
}));

vi.mock('../../auth-client', () => ({
  authClient: {
    useSession: () => auth.session,
    signOut: auth.signOut,
  },
}));

describe('AccountBar', () => {
  beforeEach(() => {
    auth.session.data = { user: { id: 'user-1', email: 'reader@example.com' } };
    auth.signOut.mockReset();
  });

  it('shows the signed-in email and signs out', async () => {
    auth.signOut.mockResolvedValue(undefined);
    render(<AccountBar />);
    expect(screen.getByText('reader@example.com')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(auth.signOut).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Sign out' }).querySelector('[data-spinner]')).toBeTruthy();
  });

  it('shows the spinner while signing out', async () => {
    auth.signOut.mockReturnValue(new Promise(() => {}));
    render(<AccountBar />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    const button = screen.getByRole('button', { name: 'Sign out' });
    await waitFor(() => expect(button).toBeDisabled());
    expect(button.querySelector('[data-spinner]')).toBeTruthy();
  });
});
