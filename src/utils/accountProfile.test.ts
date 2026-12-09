import { describe, expect, it } from 'vitest';
import { cleanDisplayName, passwordLengthMessage } from './accountProfile';

describe('accountProfile', () => {
  it('trims a display name and rejects a blank', () => {
    expect(cleanDisplayName('  Ada Lovelace  ')).toBe('Ada Lovelace');
    expect(cleanDisplayName('   ')).toBeNull();
    expect(cleanDisplayName('a'.repeat(81))).toBeNull();
  });

  it('asks for a password inside the account limits', () => {
    expect(passwordLengthMessage('short')).toBe('Use at least 8 characters.');
    expect(passwordLengthMessage('a'.repeat(129))).toBe('That password is too long.');
    expect(passwordLengthMessage('long-password')).toBeNull();
  });
});
