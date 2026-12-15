// Sync carried by the account: the sync code locked with a passkey's secret.
// The fixed copy below is also opened by the Android app's test
// (test/account_test.dart), so both lock and unlock the same way.
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { lockCode, unlockCode, codeCheck, PRF_SALT } from '../src/lib/user/syncwrap';

const secret = Uint8Array.from({ length: 32 }, (_, i) => i + 1);
const CODE = 'ABCDE-FGHJK-MNPQR-STVWX-YZ012';

describe('sync carried by the account', () => {
  it('asks passkeys for the agreed input', () => {
    expect(PRF_SALT).toBe(createHash('sha256').update('branded4life account sync v1').digest('base64url'));
  });
  it('locks and unlocks, and nothing else opens it', async () => {
    const locked = await lockCode(secret, 'cred-123', CODE);
    expect(locked).not.toContain('ABCDE');
    expect(await unlockCode(secret, 'cred-123', locked)).toBe(CODE);
    expect(await unlockCode(secret, 'cred-999', locked)).toBeNull();
    expect(await unlockCode(secret.map((b) => b ^ 1), 'cred-123', locked)).toBeNull();
    expect(await unlockCode(secret, 'cred-123', 'garbage')).toBeNull();
  });
  it('opens the copy the app test also opens', async () => {
    expect(await unlockCode(secret, 'cred-123', 'AAECAwQFBgcICQoLO6ENmvOxoRpdq-n9QOxa5Eokw9cCVVx1WU8kluYH2SiOjZSQ6i1W9lKeLSok')).toBe(CODE);
  });
  it('tells codes apart without showing them', async () => {
    expect(await codeCheck(CODE)).toMatch(/^[0-9a-f]{32}$/);
    expect(await codeCheck(CODE)).toBe(createHash('sha256').update(`b4l code check ${CODE}`).digest('hex').slice(0, 32));
    expect(await codeCheck(CODE)).not.toBe(await codeCheck('ABCDE-FGHJK-MNPQR-STVWX-YZ013'));
  });
});
