import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useDigestStore } from '../../store/digestStore';
import { AccountBar } from './AccountBar';

const auth = vi.hoisted(() => ({
  session: {
    data: null as { user: { id: string; email: string; name?: string } } | null,
  },
}));

vi.mock('../../auth-client', () => ({
  authClient: {
    useSession: () => auth.session,
  },
}));

describe('AccountBar', () => {
  beforeEach(() => {
    auth.session.data = { user: { id: 'user-1', email: 'reader@example.com', name: 'Ada' } };
    useDigestStore.getState().setAccountNotice(null);
  });

  it('shows the signed-in email and a link to the profile page', () => {
    render(
      <MemoryRouter>
        <AccountBar />
      </MemoryRouter>,
    );
    expect(screen.getByText('reader@example.com')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/user-profile');
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument();
  });

  it('shows the account notice under the bar', () => {
    useDigestStore.getState().setAccountNotice('Accounts are not available right now.');
    render(
      <MemoryRouter>
        <AccountBar />
      </MemoryRouter>,
    );
    expect(screen.getByText('Accounts are not available right now.')).toBeInTheDocument();
  });
});
