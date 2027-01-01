// Telling the admins that something waits for them: only them, once for each
// new thing, and never what was written.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeD1 } from './d1';
import { adminHash } from '../worker/siege/access';
import { adminTick, QUIET } from '../worker/admintell';
import * as push from '../worker/push';

const NOW = Date.UTC(2027, 0, 5, 12);
afterEach(() => vi.restoreAllMocks());

async function setup() {
  const db = fakeD1();
  const env = { DB: db as never, SIEGE_ADMINS: await adminHash('own@example.com') };
  for (const n of ['own', 'ann']) {
    db.raw.prepare('INSERT INTO users (id, name, colour, created, seen, email) VALUES (?, ?, 1, ?, ?, ?)').run(`user${n}0000`, n, NOW, NOW, `${n}@example.com`);
  }
  const device = (n: string) => db.raw.prepare("INSERT INTO push_devices (id, user, kind, address, made) VALUES (?, ?, 'fcm', ?, ?)").run(n, `user${n}0000`, n, NOW);
  const sent = vi.spyOn(push, 'notify').mockResolvedValue();
  const report = (convo = 'open:prayer') => db.raw.prepare("INSERT INTO reports (reporter, convo, n, author, text, reason, at) VALUES ('x', ?, 1, 'y', 'secret words', 'rude', ?)").run(convo, NOW);
  return { db, device, sent, report, tick: (at: number) => adminTick(db as never, env, at) };
}

describe('telling the admins', () => {
  it('tells only the admin, once, without the words', async () => {
    const { device, sent, report, tick } = await setup();
    device('own');
    device('ann');
    await tick(NOW);
    expect(sent).not.toHaveBeenCalled();
    report();
    await tick(NOW + 60_000);
    await tick(NOW + 120_000);
    expect(sent).toHaveBeenCalledTimes(1);
    const [, , who, topic, note] = sent.mock.calls[0];
    expect([who, topic, note.open]).toEqual([['userown0000'], 'admin', 'live/admin-reports']);
    expect(JSON.stringify(note)).not.toContain('secret');
  });
  it('gathers a rush, and tells again when more comes after it was dealt with', async () => {
    const { db, device, sent, report, tick } = await setup();
    device('own');
    report();
    await tick(NOW);
    report();
    report();
    await tick(NOW + 60_000);
    expect(sent).toHaveBeenCalledTimes(1);
    await tick(NOW + QUIET);
    expect(sent).toHaveBeenCalledTimes(2);
    expect(sent.mock.calls[1][4].body).toBe('3 reports from the open rooms are waiting');
    db.raw.exec('UPDATE reports SET done = 1');
    await tick(NOW + 2 * QUIET);
    report();
    await tick(NOW + 3 * QUIET);
    expect(sent).toHaveBeenCalledTimes(3);
  });
  it('waits until an admin has notifications on, and keeps kinds apart', async () => {
    const { db, device, sent, report, tick } = await setup();
    report();
    report('abcdefabcdef');
    db.raw.prepare("INSERT INTO sent_in (id, kind, data, owner, at, state) VALUES ('p', 'photo', '{}', 'o', ?, 1)").run(NOW);
    await tick(NOW);
    expect(sent).not.toHaveBeenCalled();
    device('own');
    await tick(NOW + 60_000);
    expect(sent.mock.calls.map((c) => c[4].tag)).toEqual(['admin-rooms', 'admin-messages', 'admin-sent']);
  });
});
