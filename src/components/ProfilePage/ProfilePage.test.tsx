import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfilePage } from './ProfilePage';

const auth = vi.hoisted(() => ({
  session: {
    data: null as { user: { id: string; email: string; name?: string } } | null,
  },
  signOut: vi.fn(),
  updateUser: vi.fn(),
  changePassword: vi.fn(),
  deleteUser: vi.fn(),
}));

vi.mock('../../auth-client', () => ({
  authClient: {
    useSession: () => auth.session,
    signOut: auth.signOut,
    updateUser: auth.updateUser,
    changePassword: auth.changePassword,
    deleteUser: auth.deleteUser,
  },
}));

describe('ProfilePage', () => {
  beforeEach(() => {
    auth.session.data = { user: { id: 'user-1', email: 'reader@example.com', name: 'Ada' } };
    auth.signOut.mockReset();
    auth.signOut.mockResolvedValue(undefined);
  });

  it('shows the saved preferences and a way back to the briefing', async () => {
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Ada');
    expect(screen.getByLabelText('Email')).toHaveValue('reader@example.com');
    expect(screen.getByText('Your focus')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Classic' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Newsprint' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to briefing' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/user-profile');
    expect(screen.getByRole('main').className).toContain('max-w-6xl');
    expect(screen.getByRole('main').className).toContain('px-4');
    expect(screen.getByRole('region', { name: 'Profile' }).className).toContain('lg:grid-cols-2');
    expect(screen.getByRole('region', { name: 'Profile' }).className).not.toContain('max-w-md');
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(auth.signOut).toHaveBeenCalled());
  });
});
