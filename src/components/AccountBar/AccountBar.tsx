import { authClient } from '../../auth-client';
import { useDigestStore } from '../../store/digestStore';
import { Button } from '../Button/Button';

/**
 * Signed-in email and the link to the profile page.
 */
export function AccountBar() {
  const { data } = authClient.useSession();
  const accountNotice = useDigestStore((state) => state.accountNotice);
  const email = data?.user?.email;

  if (!email) {
    return null;
  }

  return (
    <div className="no-print mb-8 flex flex-wrap items-center justify-end gap-3 text-xs">
      <span className="text-gray-500">{email}</span>
      <Button variant="quiet" to="/user-profile">
        Profile
      </Button>
      {accountNotice && <p className="w-full text-right text-red-700">{accountNotice}</p>}
    </div>
  );
}
