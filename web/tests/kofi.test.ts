// Ko-fi gifts unlock Siege for the giver's account, now or when it is made.
import { describe, it, expect } from 'vitest';
import { fakeD1 } from './d1';
import { kofi, readGift } from '../worker/siege/kofi';
import { isUnlocked } from '../worker/siege/access';

const TOKEN = 'kofi-token-1234';

function giftForm(data: Record<string, unknown>) {
  const form = new FormData();
  form.set('data', JSON.stringify(data));
  return new Request('https://x/StudyBible/api/kofi', { method: 'POST', body: form });
}

const gift = (over: Record<string, unknown> = {}) => ({
  verification_token: TOKEN,
  message_id: 'm-1',
  kofi_transaction_id: 'tx-1',
  type: 'Donation',
  from_name: 'Ruth',
  amount: '5.00',
  currency: 'USD',
  email: 'Ruth@Example.com',
  ...over,
});

async function person(db: any, id: string, email: string | null) {
  await db.prepare('INSERT INTO users (id, name, colour, created, seen, email) VALUES (?, ?, 0, 0, 0, ?)').bind(id, `Name ${id}`, email).run();
}

describe('Ko-fi gifts', () => {
  it('reads a gift and refuses a wrong token', () => {
    expect(readGift(gift(), TOKEN)).toMatchObject({ id: 'tx-1', email: 'ruth@example.com', amount: '5.00', kind: 'Donation' });
    expect(readGift(gift({ verification_token: 'nope' }), TOKEN)).toBe('bad token');
    expect(readGift(gift({ email: '' }), TOKEN)).toBe('no email');
    expect(readGift(null, TOKEN)).toBe('bad request');
  });

  it('is off until the token is set', async () => {
    const db = fakeD1();
    expect((await kofi(giftForm(gift()), { DB: db as never })).status).toBe(503);
  });

  it('unlocks the account with the giver’s email at once, keeping the owner’s note', async () => {
    const db = fakeD1();
    const env = { DB: db as never, KOFI_TOKEN: TOKEN };
    await person(db, 'ruth', 'ruth@example.com');
    await person(db, 'naomi', 'naomi@example.com');
    expect((await kofi(giftForm(gift({ verification_token: 'wrong' })), env)).status).toBe(403);
    expect(await isUnlocked(db as never, {}, 'ruth')).toBe(false);
    expect((await kofi(giftForm(gift()), env, Date.UTC(2026, 11, 16))).status).toBe(200);
    expect(await isUnlocked(db as never, {}, 'ruth')).toBe(true);
    expect(await isUnlocked(db as never, {}, 'naomi')).toBe(false);
    const row = await (db as any).prepare('SELECT note FROM siege_access WHERE user = ?').bind('ruth').first();
    expect(row.note).toBe('Ko-fi 5.00 USD on 2026-12-16 from Ruth');
    // The same gift sent again counts once.
    await kofi(giftForm(gift()), env);
    const count = await (db as any).prepare('SELECT count(*) AS n FROM donations').first();
    expect(count.n).toBe(1);
  });

  it('unlocks an account made after the gift, the first time it is checked', async () => {
    const db = fakeD1();
    const env = { DB: db as never, KOFI_TOKEN: TOKEN };
    await kofi(giftForm(gift({ email: 'boaz@example.com', kofi_transaction_id: 'tx-2' })), env);
    await person(db, 'boaz', 'BOAZ@example.com');
    expect(await isUnlocked(db as never, {}, 'boaz')).toBe(true);
    const row = await (db as any).prepare('SELECT note FROM siege_access WHERE user = ?').bind('boaz').first();
    expect(row.note).toMatch(/^Ko-fi 5.00 USD/);
  });

  it('ignores a gift with no email without asking Ko-fi to send it again', async () => {
    const db = fakeD1();
    const r = await kofi(giftForm(gift({ email: '' })), { DB: db as never, KOFI_TOKEN: TOKEN });
    expect(r.status).toBe(200);
  });
});
