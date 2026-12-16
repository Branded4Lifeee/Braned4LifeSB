// Ko-fi gifts unlock Siege. Ko-fi posts each gift to
// /StudyBible/api/kofi as a form with one field, `data`, holding JSON that
// carries the verification token from the Ko-fi page's API settings. The
// token is kept as the KOFI_TOKEN secret; until it is set, gifts are refused
// here and Ko-fi tries again later.
//
// The giver's email unlocks the account that has it (its checked email or a
// Google sign-in): at once when the account exists, otherwise when an account
// with that email first asks (claimGifts, from isUnlocked).
import type { D1Database } from '../account';

export interface KofiEnv {
  KOFI_TOKEN?: string;
  /** The Ko-fi page people are sent to, shown in the apps when set. */
  KOFI_PAGE?: string;
  DB?: D1Database;
}

export interface Gift {
  id: string;
  email: string;
  name: string;
  amount: string;
  currency: string;
  kind: string;
}

const text = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : typeof v === 'number' ? String(v) : '');

/** Compares two strings in the same time whatever they hold. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The gift in Ko-fi's message, or why it is not one to act on. */
export function readGift(data: unknown, token: string): Gift | 'bad token' | 'no email' | 'bad request' {
  if (!data || typeof data !== 'object') return 'bad request';
  const d = data as Record<string, unknown>;
  if (!same(text(d.verification_token), token)) return 'bad token';
  const email = text(d.email, 254).toLowerCase();
  if (!email.includes('@')) return 'no email';
  const id = text(d.kofi_transaction_id, 100) || text(d.message_id, 100);
  if (!id) return 'bad request';
  return { id, email, name: text(d.from_name, 100), amount: text(d.amount, 20), currency: text(d.currency, 8), kind: text(d.type, 40) };
}

/** The accounts with this email, checked or from a Google sign-in. */
async function accountsWith(db: D1Database, email: string): Promise<string[]> {
  const rows = (
    await db
      .prepare("SELECT id FROM users WHERE lower(email) = ? UNION SELECT user AS id FROM identities WHERE provider = 'google' AND lower(email) = ?")
      .bind(email, email)
      .all<{ id: string }>()
  ).results;
  return rows.map((r) => r.id);
}

const note = (g: { name: string; amount: string; currency: string }, at: number) =>
  `Ko-fi ${[g.amount, g.currency].filter(Boolean).join(' ')} on ${new Date(at).toISOString().slice(0, 10)}${g.name ? ` from ${g.name}` : ''}`.slice(0, 200);

async function unlock(db: D1Database, user: string, why: string, now: number) {
  // An account the owner already unlocked keeps the owner's note.
  await db.prepare('INSERT INTO siege_access (user, note, granted) VALUES (?, ?, ?) ON CONFLICT (user) DO NOTHING').bind(user, why, now).run();
}

/** POST /StudyBible/api/kofi */
export async function kofi(request: Request, env: KofiEnv, now = Date.now()): Promise<Response> {
  if (request.method !== 'POST') return new Response('Not found', { status: 404 });
  if (!env.KOFI_TOKEN || !env.DB) return new Response('Not set up yet', { status: 503 });
  let data: unknown = null;
  try {
    const form = await request.formData();
    data = JSON.parse(String(form.get('data') ?? ''));
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  const gift = readGift(data, env.KOFI_TOKEN);
  if (gift === 'bad token') return new Response('Not allowed', { status: 403 });
  // Nothing to unlock without an email; Ko-fi should not try again.
  if (gift === 'no email') return new Response('OK');
  if (gift === 'bad request') return new Response('Bad request', { status: 400 });
  const db = env.DB;
  const added = (await db
    .prepare('INSERT INTO donations (id, email, name, amount, currency, kind, at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING')
    .bind(gift.id, gift.email, gift.name, gift.amount, gift.currency, gift.kind, now)
    .run()) as { meta?: { changes?: number } };
  if (added.meta?.changes) for (const user of await accountsWith(db, gift.email)) await unlock(db, user, note(gift, now), now);
  return new Response('OK');
}

/**
 * Unlocks an account whose email has a gift waiting from before the account
 * was made. True if it did.
 */
export async function claimGifts(db: D1Database, user: string, emails: (string | null)[], now = Date.now()): Promise<boolean> {
  for (const email of emails) {
    if (!email) continue;
    const gift = await db
      .prepare('SELECT name, amount, currency, at FROM donations WHERE email = ? ORDER BY at DESC LIMIT 1')
      .bind(email.trim().toLowerCase())
      .first<{ name: string; amount: string; currency: string; at: number }>();
    if (gift) {
      await unlock(db, user, note(gift, gift.at), now);
      return true;
    }
  }
  return false;
}
