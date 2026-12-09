import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useDigestStore } from '../../store/digestStore';
import { shelfFromState } from '../../utils/accountShelf';
import { defaultActiveBuiltinIds, topicsFromShelf } from '../../utils/builtinTopics';
import { AccountPanel } from './AccountPanel';

const auth = vi.hoisted(() => ({
  updateUser: vi.fn(),
  changePassword: vi.fn(),
  deleteUser: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('../../auth-client', () => ({
  authClient: {
    updateUser: auth.updateUser,
    changePassword: auth.changePassword,
    deleteUser: auth.deleteUser,
    signOut: auth.signOut,
  },
}));

/**
 * Renders the account panel with the signed-in email.
 */
function renderPanel() {
  const onSignOut = vi.fn();
  render(
    <AccountPanel
      email="reader@example.com"
      initialName="Ada"
      signingOut={false}
      onSignOut={onSignOut}
    />,
  );
  return { onSignOut };
}

describe('AccountPanel', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.dataset.theme = 'light';
    useDigestStore.getState().setAccountMode('local');
    useDigestStore.getState().setTopics(topicsFromShelf([], defaultActiveBuiltinIds()));
    useDigestStore.getState().setTheme('light');
    auth.updateUser.mockReset();
    auth.changePassword.mockReset();
    auth.deleteUser.mockReset();
    auth.signOut.mockReset();
    auth.updateUser.mockResolvedValue({});
    auth.changePassword.mockResolvedValue({});
    auth.deleteUser.mockResolvedValue({});
    auth.signOut.mockResolvedValue(undefined);
  });

  it('shows the name and a read-only email', () => {
    renderPanel();
    expect(screen.getByLabelText('Name')).toHaveValue('Ada');
    const email = screen.getByLabelText('Email');
    expect(email).toHaveValue('reader@example.com');
    expect(email).toHaveAttribute('readonly');
  });

  it('saves a changed name', async () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada Lovelace' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    await waitFor(() => expect(auth.updateUser).toHaveBeenCalledWith({ name: 'Ada Lovelace' }));
    expect(await screen.findByText('Name saved.')).toBeInTheDocument();
  });

  it('rejects a blank name before calling the account service', () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(screen.getByText('Enter a name.')).toBeInTheDocument();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('changes the password and refuses one that is too short', async () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Use at least 8 characters.');
    expect(auth.changePassword).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'old-password' } });
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'new-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
    await waitFor(() => expect(auth.changePassword).toHaveBeenCalledWith({
      currentPassword: 'old-password',
      newPassword: 'new-password',
      revokeOtherSessions: true,
    }));
    expect(await screen.findByText('Password changed.')).toBeInTheDocument();
  });

  it('says when the current password was not accepted', async () => {
    auth.changePassword.mockResolvedValue({ error: { status: 400, message: 'invalid' } });
    renderPanel();
    fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'old-password' } });
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'new-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('That password was not accepted.')).toBeInTheDocument();
  });

  it('asks for the password again before deleting the account', async () => {
    const { onSignOut } = renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    expect(auth.deleteUser).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Password to delete account'), { target: { value: 'long-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Delete account forever' }));
    await waitFor(() => expect(auth.deleteUser).toHaveBeenCalledWith({ password: 'long-password' }));
    await waitFor(() => expect(auth.signOut).toHaveBeenCalled());
    expect(onSignOut).not.toHaveBeenCalled();
  });

  it('switches the theme and keeps a built-in topic on the shelf', () => {
    useDigestStore.getState().addCustomTopic('Robotics');
    renderPanel();
    expect(screen.queryByRole('button', { name: 'Robotics' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dark' }));
    expect(useDigestStore.getState().theme).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Dark' }).className).toContain('bg-amber-100');
    expect(screen.getByRole('button', { name: 'Light' }).className).not.toContain('bg-amber-100');

    fireEvent.click(screen.getByRole('button', { name: 'Finance' }));
    fireEvent.click(screen.getByRole('button', { name: 'Technology' }));
    fireEvent.click(screen.getByRole('button', { name: 'AI' }));
    expect(useDigestStore.getState().topics.find((topic) => topic.id === 'finance')?.isActive).toBe(true);
    const shelf = shelfFromState(useDigestStore.getState());
    useDigestStore.getState().setTopics(topicsFromShelf([], defaultActiveBuiltinIds()));
    useDigestStore.getState().replaceAccountShelf(shelf);
    expect(useDigestStore.getState().topics.find((topic) => topic.id === 'finance')?.isActive).toBe(true);
    expect(useDigestStore.getState().topics.find((topic) => topic.id === 'tech')?.isActive).toBe(false);
  });
});
