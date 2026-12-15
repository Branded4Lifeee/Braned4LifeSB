// Sync carried by the account. A passkey can give a secret of its own (the
// WebAuthn PRF extension) that never leaves the device that unlocks it. The
// sync code is locked with a key made from that secret, and only the locked
// code is kept with the account, so signing in with the same passkey on
// another device unlocks the code there and sync starts by itself. The server
// cannot unlock it. The Android app does exactly the same (lib/account/).
//
// Key: HKDF-SHA-256 of the passkey's secret, salt "branded4life sync",
// info "b4l account wrap", as AES-256-GCM. Locked code: base64url of
// iv(12) | AES-GCM(code as typed in its usual form), with the passkey's id as
// additional data. Check: the first 32 hex letters of SHA-256 of
// "b4l code check " + the code, so devices can tell whether they hold the
// same code without showing it.

const enc = new TextEncoder();

export const b64url = (b: Uint8Array) => {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** What every device asks each passkey for: SHA-256 of "branded4life account sync v1". */
export const PRF_SALT = '9j0bqxWq19L6PkcHBVqlk9dD9ExPgd5661KxcxPgkKk';

async function wrapKey(secret: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', secret as BufferSource, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: enc.encode('branded4life sync'), info: enc.encode('b4l account wrap') },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function lockCode(secret: Uint8Array, passkey: string, code: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(passkey) }, await wrapKey(secret), enc.encode(code)));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return b64url(out);
}

/** The code, or null when this secret or passkey does not open it. */
export async function unlockCode(secret: Uint8Array, passkey: string, locked: string): Promise<string | null> {
  try {
    const raw = fromB64url(locked);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12), additionalData: enc.encode(passkey) }, await wrapKey(secret), raw.slice(12));
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

export async function codeCheck(code: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(`b4l code check ${code}`)));
  return Array.from(d.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
}
