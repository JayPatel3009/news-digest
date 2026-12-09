import { useState } from 'react';
import type { FormEvent } from 'react';
import { authClient } from '../../auth-client';
import { useTopics } from '../../hooks/useTopics';
import { useDigestStore } from '../../store/digestStore';
import { cleanDisplayName, passwordLengthMessage } from '../../utils/accountProfile';
import { ACCOUNT_RATE_LIMIT_MESSAGE, ACCOUNT_UNAVAILABLE_MESSAGE } from '../../utils/userFacingError';
import type { ThemeChoice } from '../../utils/readerPreferences';
import { Button } from '../Button/Button';
import { briefingChoiceClass } from '../LayoutToggle/briefingChoiceClass';
import { LayoutToggle } from '../LayoutToggle/LayoutToggle';

interface AccountPanelProps {
  /** Email on the signed-in session. It cannot be edited here. */
  email: string;
  /** Name stored on the account when the panel opened. */
  initialName: string;
  /** True while sign-out is in flight. */
  signingOut: boolean;
  /** Ends the session. */
  onSignOut: () => void;
}

const fieldClass = 'mt-2 w-full border border-gray-300 bg-white px-3 py-2 text-base font-normal normal-case tracking-normal text-gray-900 disabled:opacity-50';
const labelClass = 'block text-[10px] font-bold uppercase tracking-[0.15em] text-gray-400';

const THEME_CHOICES: { id: ThemeChoice; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'Match system' },
];

/**
 * Maps an account-service failure to a sentence that is safe to show.
 *
 * @param status - HTTP status from Better Auth, when the client provides one.
 * @param rejected - Sentence for a wrong password or a name the service refused.
 * @returns Copy for the panel.
 */
function accountActionMessage(status: number | undefined, rejected: string): string {
  if (status === 429) {
    return ACCOUNT_RATE_LIMIT_MESSAGE;
  }
  if (status === 404 || (typeof status === 'number' && status >= 500)) {
    return ACCOUNT_UNAVAILABLE_MESSAGE;
  }
  return rejected;
}

/**
 * Profile, appearance, topic selection, password, and account deletion.
 */
export function AccountPanel({ email, initialName, signingOut, onSignOut }: AccountPanelProps) {
  const theme = useDigestStore((state) => state.theme);
  const setTheme = useDigestStore((state) => state.setTheme);
  const { topics, toggleTopic, isLastActive } = useTopics();
  const [name, setName] = useState(initialName);
  const [nameNotice, setNameNotice] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const builtins = topics.filter((topic) => !topic.isCustom);

  const saveName = async () => {
    const cleaned = cleanDisplayName(name);
    if (!cleaned) {
      setNameError('Enter a name.');
      setNameNotice(null);
      return;
    }
    if (cleaned === initialName.trim()) {
      setNameError(null);
      setNameNotice('Name saved.');
      return;
    }
    setSavingName(true);
    setNameError(null);
    setNameNotice(null);
    try {
      const result = await authClient.updateUser({ name: cleaned });
      if (result.error) {
        setNameError(accountActionMessage(result.error.status, 'That name could not be saved.'));
        setSavingName(false);
        return;
      }
      setName(cleaned);
      setNameNotice('Name saved.');
      setSavingName(false);
    } catch {
      setNameError(ACCOUNT_UNAVAILABLE_MESSAGE);
      setSavingName(false);
    }
  };

  const savePassword = async () => {
    const lengthError = passwordLengthMessage(newPassword);
    if (!currentPassword || lengthError) {
      setPasswordError(lengthError ?? 'Enter your current password.');
      setPasswordNotice(null);
      return;
    }
    setSavingPassword(true);
    setPasswordError(null);
    setPasswordNotice(null);
    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (result.error) {
        setPasswordError(accountActionMessage(result.error.status, 'That password was not accepted.'));
        setSavingPassword(false);
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setPasswordNotice('Password changed.');
      setSavingPassword(false);
    } catch {
      setPasswordError(ACCOUNT_UNAVAILABLE_MESSAGE);
      setSavingPassword(false);
    }
  };

  const deleteAccount = async () => {
    if (!deletePassword) {
      setDeleteError('Enter your password to delete the account.');
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      const result = await authClient.deleteUser({ password: deletePassword });
      if (result.error) {
        setDeleteError(accountActionMessage(result.error.status, 'The account could not be deleted.'));
        setDeleting(false);
        return;
      }
      try {
        await authClient.signOut();
      } catch {
        // The session cookie is already cleared when deletion succeeds.
      }
      setDeleting(false);
    } catch {
      setDeleteError(ACCOUNT_UNAVAILABLE_MESSAGE);
      setDeleting(false);
    }
  };

  return (
    <section
      id="account-panel"
      aria-label="Profile"
      className="grid w-full grid-cols-1 gap-8 border border-gray-900 bg-white px-4 py-5 text-left sm:px-6 sm:py-8 lg:grid-cols-2 lg:gap-x-12 lg:gap-y-10 lg:px-10 lg:py-10"
    >
      <form
        className="space-y-4"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void saveName();
        }}
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <label className={labelClass}>
            Name
            <input
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setNameNotice(null);
              }}
              autoComplete="name"
              maxLength={80}
              disabled={savingName}
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Email
            <input
              value={email}
              readOnly
              aria-readonly="true"
              className={fieldClass}
            />
          </label>
        </div>
        <Button type="submit" busy={savingName}>
          Save name
        </Button>
        {nameNotice && <p className="text-sm text-gray-600" role="status">{nameNotice}</p>}
        {nameError && <p className="text-sm text-red-700" role="alert">{nameError}</p>}
      </form>

      <fieldset className="space-y-4">
        <legend className={labelClass}>Appearance</legend>
        <div className="flex flex-wrap gap-2">
          {THEME_CHOICES.map((choice) => {
            const selected = theme === choice.id;
            return (
              <button
                key={choice.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setTheme(choice.id)}
                className={briefingChoiceClass(selected)}
              >
                {choice.label}
              </button>
            );
          })}
        </div>
        <div className="space-y-3">
          <p className={labelClass}>Layout</p>
          <LayoutToggle />
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className={labelClass}>Your focus</legend>
        <div className="flex flex-wrap gap-2">
          {builtins.map((topic) => {
            const lastActive = isLastActive(topic.id);
            return (
              <button
                key={topic.id}
                type="button"
                aria-pressed={topic.isActive}
                aria-label={topic.label}
                disabled={lastActive}
                onClick={() => toggleTopic(topic.id)}
                className={briefingChoiceClass(topic.isActive, lastActive)}
              >
                {topic.label}
                {topic.isActive && <span className="ml-1.5 opacity-70" aria-hidden="true">✕</span>}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-gray-400">At least one topic stays on. This choice is saved on the account.</p>
      </fieldset>

      <form
        className="space-y-4"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void savePassword();
        }}
      >
        <p className={labelClass}>Password</p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <label className={labelClass}>
            Current password
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              disabled={savingPassword}
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            New password
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              disabled={savingPassword}
              className={fieldClass}
            />
          </label>
        </div>
        <p className="text-[11px] text-gray-400">Use at least 8 characters.</p>
        <Button type="submit" busy={savingPassword}>
          Change password
        </Button>
        {passwordNotice && <p className="text-sm text-gray-600" role="status">{passwordNotice}</p>}
        {passwordError && <p className="text-sm text-red-700" role="alert">{passwordError}</p>}
      </form>

      <div className="flex flex-col gap-4 border-t border-gray-200 pt-4 sm:flex-row sm:items-start sm:justify-between lg:col-span-2">
        {confirmDelete ? (
          <form
            className="w-full min-w-0 space-y-3 sm:max-w-xl"
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              void deleteAccount();
            }}
          >
            <p className="text-sm text-red-700">
              This removes the account and the saved briefing. This cannot be undone.
            </p>
            <label className={labelClass}>
              Password to delete account
              <input
                type="password"
                value={deletePassword}
                onChange={(event) => setDeletePassword(event.target.value)}
                autoComplete="current-password"
                disabled={deleting}
                className={fieldClass}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" busy={deleting}>
                Delete account forever
              </Button>
              <Button
                variant="quiet"
                onClick={() => {
                  setConfirmDelete(false);
                  setDeletePassword('');
                  setDeleteError(null);
                }}
              >
                Cancel
              </Button>
            </div>
            {deleteError && <p className="text-sm text-red-700" role="alert">{deleteError}</p>}
          </form>
        ) : (
          <Button variant="quiet" onClick={() => setConfirmDelete(true)}>
            Delete account
          </Button>
        )}
        <Button variant="quiet" busy={signingOut} onClick={onSignOut} className="shrink-0">
          Sign out
        </Button>
      </div>
    </section>
  );
}
