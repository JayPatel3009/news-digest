import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { authClient } from '../../auth-client';
import { Button } from '../Button/Button';

interface AuthGateProps {
  /** Which account form this page shows. */
  mode: 'sign-in' | 'sign-up';
}

/**
 * Sign-in or create-account page. The briefing is not on this screen.
 */
export function AuthGate({ mode }: AuthGateProps) {
  const navigate = useNavigate();
  const session = authClient.useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sawRefetch = useRef(false);
  const isSignUp = mode === 'sign-up';

  useEffect(() => {
    if (!busy) {
      sawRefetch.current = false;
      return;
    }
    if (session.data?.user) {
      navigate('/', { replace: true });
      return;
    }
    if (session.isPending || session.isRefetching) {
      sawRefetch.current = true;
      return;
    }
    if (sawRefetch.current) {
      setError('Accounts are not available right now.');
      setBusy(false);
    }
  }, [busy, navigate, session.data, session.isPending, session.isRefetching]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = isSignUp
        ? await authClient.signUp.email({ email, password, name: name.trim() || email })
        : await authClient.signIn.email({ email, password });
      if (result.error) {
        const status = result.error.status;
        setError(status === 404 || (typeof status === 'number' && status >= 500)
          ? 'Accounts are not available right now.'
          : isSignUp ? 'Could not create that account.' : 'Those details were not accepted.');
        setBusy(false);
      }
    } catch {
      setError('Accounts are not available right now.');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fafaf9] flex items-center justify-center px-6 py-16">
      <div className="w-full max-w-md space-y-10">
        <header className="text-center space-y-4">
          <div className="inline-block px-4 py-1 border-y border-gray-900">
            <h1 className="text-4xl md:text-5xl font-serif font-black text-gray-900 tracking-tight uppercase">
              The Daily Digest
            </h1>
          </div>
          <p className="font-serif italic text-gray-500 text-lg">
            A curated briefing of the world's news, filtered by AI for your interests.
          </p>
        </header>

        <section className="border border-gray-900 bg-white px-6 py-8 sm:px-8 space-y-6">
          <div className="space-y-2 text-center">
            <p className="font-serif italic text-xl text-gray-800">
              {isSignUp
                ? 'Create an account to open your briefing.'
                : 'Sign in to open your briefing.'}
            </p>
          </div>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            {isSignUp && (
              <label className="block text-[10px] font-bold uppercase tracking-[0.15em] text-gray-400">
                Name
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  maxLength={80}
                  disabled={busy}
                  className="mt-2 w-full border border-gray-300 px-3 py-2 text-base font-normal normal-case tracking-normal text-gray-900 disabled:opacity-50"
                />
              </label>
            )}
            <label className="block text-[10px] font-bold uppercase tracking-[0.15em] text-gray-400">
              Email
              <input
                type="email"
                value={email}
                required
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                disabled={busy}
                className="mt-2 w-full border border-gray-300 px-3 py-2 text-base font-normal normal-case tracking-normal text-gray-900 disabled:opacity-50"
              />
            </label>
            <label className="block text-[10px] font-bold uppercase tracking-[0.15em] text-gray-400">
              Password
              <input
                type="password"
                value={password}
                required
                minLength={8}
                maxLength={128}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                disabled={busy}
                className="mt-2 w-full border border-gray-300 px-3 py-2 text-base font-normal normal-case tracking-normal text-gray-900 disabled:opacity-50"
              />
            </label>
            {isSignUp && (
              <p className="text-[11px] text-gray-400">Use at least 8 characters.</p>
            )}
            <Button type="submit" busy={busy} className="w-full">
              {isSignUp ? 'Create account' : 'Sign in'}
            </Button>
            {error && <p className="text-sm text-red-700">{error}</p>}
          </form>
          <Button
            to={isSignUp ? '/sign-in' : '/sign-up'}
            variant="quiet"
            className="w-full"
          >
            {isSignUp ? 'Sign in' : 'Create account'}
          </Button>
        </section>
      </div>
    </div>
  );
}
