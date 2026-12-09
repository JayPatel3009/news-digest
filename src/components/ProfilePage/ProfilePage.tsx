import { useState } from 'react';
import { authClient } from '../../auth-client';
import { AccountBar } from '../AccountBar/AccountBar';
import { AccountPanel } from '../AccountPanel/AccountPanel';
import { Button } from '../Button/Button';

/**
 * Profile and reading preferences. The briefing stays on the home page.
 */
export function ProfilePage() {
  const { data } = authClient.useSession();
  const [busy, setBusy] = useState(false);
  const email = data?.user?.email ?? '';
  const name = data?.user?.name ?? '';

  const signOut = async () => {
    setBusy(true);
    try {
      await authClient.signOut();
    } catch {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper selection:bg-amber-100">
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-10 lg:py-16">
        <AccountBar />
        <header className="mb-8 space-y-4 text-center sm:mb-12">
          <div className="inline-block border-y border-gray-900 px-4 py-1">
            <h1 className="text-3xl font-serif font-black uppercase tracking-tight text-gray-900 sm:text-4xl md:text-5xl lg:text-6xl">
              Profile
            </h1>
          </div>
          <p className="font-serif text-base italic text-gray-500 sm:text-lg">
            Name, appearance, and the topics saved on your account.
          </p>
        </header>
        <AccountPanel
          email={email}
          initialName={name}
          signingOut={busy}
          onSignOut={() => {
            void signOut();
          }}
        />
        <div className="mt-6 text-center sm:mt-8">
          <Button variant="quiet" to="/">
            Back to briefing
          </Button>
        </div>
      </main>
    </div>
  );
}
