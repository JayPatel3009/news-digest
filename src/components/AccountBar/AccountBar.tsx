import { useState } from 'react';
import { authClient } from '../../auth-client';
import { useDigestStore } from '../../store/digestStore';
import { Button } from '../Button/Button';

/**
 * Signed-in identity and sign-out control shown on the briefing.
 */
export function AccountBar() {
  const { data } = authClient.useSession();
  const accountNotice = useDigestStore((state) => state.accountNotice);
  const [busy, setBusy] = useState(false);
  const email = data?.user?.email;

  const signOut = async () => {
    setBusy(true);
    try {
      await authClient.signOut();
    } catch {
      setBusy(false);
    }
  };

  if (!email) {
    return null;
  }

  return (
    <div className="no-print mb-8 flex flex-wrap items-center justify-end gap-3 text-xs">
      <span className="text-gray-500">{email}</span>
      <Button
        variant="quiet"
        busy={busy}
        onClick={() => {
          void signOut();
        }}
      >
        Sign out
      </Button>
      {accountNotice && <p className="w-full text-right text-red-700">{accountNotice}</p>}
    </div>
  );
}
