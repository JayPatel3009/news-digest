import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthGate } from './AuthGate';

const auth = vi.hoisted(() => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
  session: {
    data: null as { user: { id: string; email: string } } | null,
    isPending: false,
    isRefetching: false,
    error: null as string | null,
  },
}));

vi.mock('../../auth-client', () => ({
  authClient: {
    signIn: { email: auth.signIn },
    signUp: { email: auth.signUp },
    useSession: () => auth.session,
  },
}));

/**
 * Renders one account page inside the router.
 */
function renderGate(mode: 'sign-in' | 'sign-up') {
  const path = mode === 'sign-in' ? '/sign-in' : '/sign-up';
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/sign-in" element={<AuthGate mode="sign-in" />} />
        <Route path="/sign-up" element={<AuthGate mode="sign-up" />} />
        <Route path="/" element={<p>Home briefing</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('AuthGate', () => {
  beforeEach(() => {
    auth.signIn.mockReset();
    auth.signUp.mockReset();
    auth.signIn.mockResolvedValue({});
    auth.signUp.mockResolvedValue({});
    auth.session.data = null;
    auth.session.isPending = false;
    auth.session.isRefetching = false;
    auth.session.error = null;
  });

  it('asks the reader to sign in and links to create account', () => {
    renderGate('sign-in');
    expect(screen.getByText(/sign in to open your briefing/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create account' })).toHaveAttribute('href', '/sign-up');
    expect(screen.queryByText(/Your Focus/i)).not.toBeInTheDocument();
  });

  it('shows the name field on the sign-up page', () => {
    renderGate('sign-up');
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in');
  });

  it('says the account service failed when the sign-in route is missing', async () => {
    auth.signIn.mockResolvedValue({ error: { message: 'not found', status: 404 } });
    renderGate('sign-in');
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'reader@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Accounts are not available right now.')).toBeInTheDocument();
  });

  it('keeps the reader on the page when sign-in is rejected', async () => {
    auth.signIn.mockResolvedValue({ error: { message: 'nope' } });
    renderGate('sign-in');
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'reader@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Those details were not accepted.')).toBeInTheDocument();
    expect(screen.queryByText('Home briefing')).not.toBeInTheDocument();
  });

  it('shows the spinner and disables sign-in while the request is in progress', async () => {
    auth.signIn.mockReturnValue(new Promise(() => {}));
    renderGate('sign-in');
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'reader@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    const button = screen.getByRole('button', { name: 'Sign in' });
    await waitFor(() => expect(button).toBeDisabled());
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button.querySelector('[data-spinner]')).toBeTruthy();
  });

  it('keeps the spinner up after the account is created until the session arrives', async () => {
    const view = renderGate('sign-up');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Reader' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'reader@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'long-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(auth.signUp).toHaveBeenCalledWith({
      email: 'reader@example.com',
      password: 'long-password',
      name: 'Reader',
    }));
    expect(screen.getByRole('button', { name: 'Create account' })).toBeDisabled();
    auth.session = {
      data: { user: { id: 'user-1', email: 'reader@example.com' } },
      isPending: false,
      isRefetching: false,
      error: null,
    };
    view.rerender(
      <MemoryRouter initialEntries={['/sign-up']}>
        <Routes>
          <Route path="/sign-up" element={<AuthGate mode="sign-up" />} />
          <Route path="/" element={<p>Home briefing</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('Home briefing')).toBeInTheDocument();
  });
});
