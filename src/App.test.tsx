import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AppWithErrorBoundary from './App';

const auth = vi.hoisted(() => ({
  session: {
    data: null as { user: { id: string; email: string; name?: string } } | null,
    isPending: false,
  },
}));

vi.mock('./auth-client', () => ({
  authClient: {
    useSession: () => auth.session,
    signIn: { email: vi.fn() },
    signUp: { email: vi.fn() },
    signOut: vi.fn(),
  },
}));

/**
 * Renders the app at one address.
 */
function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppWithErrorBoundary />
    </MemoryRouter>,
  );
}

describe('App access', () => {
  beforeEach(() => {
    auth.session.isPending = false;
    auth.session.data = null;
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends a signed-out visit to the home page onto sign-in', () => {
    renderAt('/');
    expect(screen.getByText(/sign in to open your briefing/i)).toBeInTheDocument();
    expect(screen.queryByText(/Your Focus/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Compile My Digest/i })).not.toBeInTheDocument();
  });

  it('shows the name field on the sign-up page', () => {
    renderAt('/sign-up');
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create account' })).toBeInTheDocument();
    expect(screen.queryByText(/Your Focus/i)).not.toBeInTheDocument();
  });

  it('shows the spinner while the session is still loading', () => {
    auth.session.isPending = true;
    renderAt('/');
    expect(screen.getByText(/Checking your account/i)).toBeInTheDocument();
    expect(screen.getByRole('status').querySelector('[data-spinner]')).toBeTruthy();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    expect(screen.queryByText(/Your Focus/i)).not.toBeInTheDocument();
  });

  it('opens the briefing after sign-in', () => {
    auth.session.data = { user: { id: 'user-1', email: 'reader@example.com' } };
    renderAt('/');
    expect(screen.getByText(/Your Focus/i)).toBeInTheDocument();
    expect(screen.queryByText(/open your briefing/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/user-profile');
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument();
  });

  it('sends a signed-in reader away from the sign-in page', () => {
    auth.session.data = { user: { id: 'user-1', email: 'reader@example.com' } };
    renderAt('/sign-in');
    expect(screen.getByText(/Your Focus/i)).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
  });

  it('opens profile preferences for a signed-in reader', () => {
    auth.session.data = { user: { id: 'user-1', email: 'reader@example.com', name: 'Ada' } };
    renderAt('/user-profile');
    expect(screen.getByRole('heading', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Ada');
    expect(screen.getByLabelText('Email')).toHaveValue('reader@example.com');
    expect(screen.getByRole('link', { name: 'Back to briefing' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('button', { name: /Compile My Digest/i })).not.toBeInTheDocument();
  });

  it('sends a signed-out visit to the profile page onto sign-in', () => {
    renderAt('/user-profile');
    expect(screen.getByText(/sign in to open your briefing/i)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Profile' })).not.toBeInTheDocument();
  });

  it('sends an unknown address to sign-in when signed out', () => {
    renderAt('/elsewhere');
    expect(screen.getByText(/sign in to open your briefing/i)).toBeInTheDocument();
  });
});
