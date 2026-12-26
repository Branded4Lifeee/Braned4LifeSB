// The locked backup: what the rooms keep, locked on this device with a code
// only its owner knows, and left in their account (worker/vault.ts). The code
// is never sent, so without it nobody can open it.
import { flush, host, put, recall } from './host';

export interface Copy {
  at: number;
  size: number;
}
const MAGIC = [0x42, 0x34, 0x4c, 0x31];
/** One recording, and all of them together. */
const FILE = 9_000_000;
const MOST = 60;
/** What belongs to this device alone. */
const HERE = new Set(['bin', 'lock', 'bells', 'safe']);
export const strong = (code: string) => code.trim().length >= 8;

async function keyOf(code: string, salt: Uint8Array): Promise<CryptoKey> {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(code.trim().normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: 600_000 }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function shut(key: CryptoKey, salt: Uint8Array, bytes: ArrayBuffer): Promise<Blob> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const done = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return new Blob([new Uint8Array(MAGIC), salt as BlobPart, iv, done], { type: 'application/octet-stream' });
}
export async function unshut(code: string, blob: Blob, known?: CryptoKey): Promise<{ bytes: ArrayBuffer; key: CryptoKey }> {
  const all = new Uint8Array(await blob.arrayBuffer());
  if (!MAGIC.every((m, i) => all[i] === m)) throw new Error('unreadable');
  const key = known ?? (await keyOf(code, all.slice(4, 20)));
  return { key, bytes: await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(20, 32) }, key, all.slice(32)) };
}
export const newKey = async (code: string) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt, key: await keyOf(code, salt) };
};
const newName = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, '0')).join('');

/** What waits in the account: null when not signed in, false without a connection. */
export async function look(): Promise<Copy | 'none' | null | false> {
  const r = await host.api('GET', '/vault').catch(() => ({ status: 0, data: null }));
  if (r.status === 401) return null;
  if (r.status !== 200) return false;
  return r.data?.main ?? 'none';
}

const send = async (name: string, blob: Blob) => {
  const r = await host.api('POST', `/vault/${name}`, blob);
  if (r.status !== 200) throw new Error(r.data?.error ?? 'offline');
};

/** Locks everything and sends it. Answers how many recordings were too big to go. */
export async function backUp(code: string, told: (share: number) => void): Promise<number> {
  flush();
  const all = JSON.parse(host.state ?? '{}') as Record<string, unknown>;
  const state = Object.fromEntries(Object.entries(all).filter(([k]) => !HERE.has(k)));
  const text = JSON.stringify(state);
  const names = (await host.keptNames()).filter((n) => text.includes(`"${n}"`));
  const { salt, key } = await newKey(code);
  const before = ((await host.api('GET', '/vault')).data?.files ?? []) as string[];
  const files: { n: string; name: string; type: string }[] = [];
  let left = 0;
  for (const [i, name] of names.entries()) {
    const file = await host.kept(name).catch(() => null);
    told(i / (names.length + 1));
    if (!file) continue;
    if (file.size > FILE || files.length >= MOST) {
      left++;
      continue;
    }
    const n = newName();
    await send(n, await shut(key, salt, await file.arrayBuffer()));
    files.push({ n, name, type: file.type });
  }
  await send('main', await shut(key, salt, new TextEncoder().encode(JSON.stringify({ v: 1, at: Date.now(), state, files })).buffer as ArrayBuffer));
  for (const n of before) await host.api('DELETE', `/vault/${n}`).catch(() => {});
  told(1);
  return left;
}

/** Opens the copy and puts all of it back on this device. False for a wrong code. */
export async function putBack(code: string, told: (share: number) => void): Promise<boolean> {
  const main = await host.fetchFile('/vault/main');
  if (!main) throw new Error('offline');
  let got;
  try {
    got = await unshut(code, main);
  } catch {
    return false;
  }
  const copy = JSON.parse(new TextDecoder().decode(got.bytes)) as { state: Record<string, unknown>; files: { n: string; name: string; type: string }[] };
  for (const [i, f] of copy.files.entries()) {
    told(i / (copy.files.length + 1));
    const blob = await host.fetchFile(`/vault/${f.n}`);
    if (blob) await host.keep(f.name, new Blob([(await unshut(code, blob, got.key)).bytes], { type: f.type }));
  }
  for (const [k, v] of Object.entries(copy.state)) if (recall(k, undefined) !== undefined || v !== null) put(k, v);
  flush();
  told(1);
  return true;
}
export const wipe = async () => (await host.api('DELETE', '/vault')).status === 200;
