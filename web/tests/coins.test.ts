// The coin wallet: what a run is worth, what may be bought, and that the
// server believes no more than could have happened.
import { describe, expect, it } from 'vitest';
import { fakeD1 } from './d1';
import { sha256 } from '../worker/account';
import { coinsApi } from '../worker/coins';
import { applyRun, buy, dailies, DAY_MOST, earn, fairRun, newPurse, setOf, type Run } from '../src/games/run/rules';
import { plan, speedAt } from '../src/games/run/way';

const NOW = 1_800_000_000_000;
let n = 0;
const run = (more: Partial<Run> = {}): Run => ({ id: `run${String(++n).padStart(8, '0')}`, seconds: 60, steps: 900, gold: 80, jumps: 10, slides: 6, corners: 4, gifts: 1, calm: 300, over: 0, used: {}, ...more });

describe('the rules', () => {
  it('counts a run once', () => {
    const r = run();
    const one = applyRun(newPurse(), r, 5);
    expect(one.paid.gold).toBe(80);
    expect(applyRun(one.purse, r, 5).purse).toEqual(one.purse);
  });
  it('pays no more than a day may bring', () => {
    let p = newPurse();
    for (let i = 0; i < 60; i++) p = applyRun(p, run({ gold: 100 }), 5).purse;
    expect(p.day.fromRuns).toBe(DAY_MOST);
    expect(applyRun(p, run({ gold: 100 }), 6).paid.gold).toBe(100);
  });
  it('finishes a set of missions, each paid once', () => {
    const first = applyRun(newPurse(), run({ gold: 40, jumps: 15, steps: 300 }), 5);
    expect(first.paid).toMatchObject({ missions: [0, 1, 2], set: true });
    expect(first.purse).toMatchObject({ set: 1, going: [0, 0, 0] });
  });
  it('has sets and dailies without end, each different', () => {
    for (let i = 0; i < 80; i++) for (const x of setOf(i)) expect(x.goal).toBeGreaterThan(0);
    for (let i = 0; i < 400; i++) expect(new Set(dailies(i).map((x) => `${x.stat}${x.once}`)).size).toBe(3);
  });
  it('sells only what can be paid for', () => {
    expect(buy({ ...newPurse(), coins: 149 }, 'cloud')).toBeNull();
    expect(buy({ ...newPurse(), coins: 500 }, 'naomi')).toMatchObject({ coins: 0, runner: 'naomi' });
    expect(buy({ ...newPurse(), coins: 1e6, items: { naomi: 1 } }, 'naomi')).toBeNull();
    for (const x of ['__proto__', 'toString', 'caleb', '']) expect(buy({ ...newPurse(), coins: 1e6 }, x)).toBeNull();
  });
  it('refuses runs that could not be', () => {
    expect(fairRun(run())).toBeTruthy();
    for (const bad of [{ steps: 9000 }, { gold: 5000 }, { seconds: -1 }, { calm: 1000 }, { over: 1 }, { id: 'x' }, { jumps: 1.5 }]) expect(fairRun(run(bad))).toBeNull();
  });
  it('pays for reading, so many times a day', () => {
    let p = newPurse();
    for (let i = 0; i < 20; i++) p = earn(p, 'chapter', `1.${i + 1}`, 5) ?? p;
    expect(p.coins).toBe(100);
    expect(earn(p, 'constructor', 'x', 5)).toBeNull();
  });
});

describe('the way through the sea', () => {
  it('always leaves a lane open, one lane from the last', () => {
    for (let i = 0; i < 300; i++) {
      const from = (i % 30) * 110;
      const { things } = plan(from, 200);
      const rows = new Map<number, Set<number>>();
      for (const x of things) if (['rock', 'cart', 'horse'].includes(x.kind) && !things.some((r) => r.kind === 'ramp' && r.lane === x.lane && x.at >= r.at && x.at < r.at + 20)) rows.set(Math.round(x.at), (rows.get(Math.round(x.at)) ?? new Set()).add(x.lane));
      for (const lanes of rows.values()) expect(lanes.size).toBeLessThan(3);
      for (const x of things) expect(x.at + x.long).toBeLessThan(200 - 5);
    }
    expect(speedAt(1e6)).toBeLessThan(26.1);
  });
});

describe('the server', () => {
  async function setup() {
    const db = fakeD1();
    const at = { now: NOW };
    for (const who of ['ann', 'ben']) {
      db.raw.prepare('INSERT INTO users (id, name, colour, created, seen) VALUES (?, ?, 1, ?, ?)').run(who, `Real ${who}`, NOW, NOW);
      db.raw.prepare('INSERT INTO sessions (id, hash, user, label, created, seen) VALUES (?, ?, ?, ?, ?, ?)').run(`s${who}`, await sha256(`token-${who}-${'x'.repeat(24)}`), who, 'Phone', NOW, NOW);
    }
    const api = async (who: string | null, method: string, path: string, body?: unknown) => {
      const r = await coinsApi(new Request(`https://x/api/coins${path}`, { method, headers: who ? { authorization: `Bearer token-${who}-${'x'.repeat(24)}` } : { 'x-b4l': '1' }, body: body ? JSON.stringify(body) : undefined }), path.split('?')[0], { DB: db as never }, at.now);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return { status: r.status, data: (await r.json()) as any };
    };
    return { api, at, db };
  }
  it('needs an account', async () => {
    const { api } = await setup();
    expect((await api(null, 'GET', '')).status).toBe(401);
  });
  it('works out runs itself, once each, and no more than there was time for', async () => {
    const { api, at } = await setup();
    const r = run();
    const one = await api('ann', 'POST', '/runs', { runs: [{ ...r, coins: 9999 }] });
    expect(one.data.purse.best).toBe(900);
    const coins = one.data.purse.coins;
    expect((await api('ann', 'POST', '/runs', { runs: [r] })).data.purse.coins).toBe(coins);
    // An hour is there at first; twenty runs of five minutes are not.
    const many = Array.from({ length: 20 }, () => run({ seconds: 300 }));
    expect(Object.keys((await api('ann', 'POST', '/runs', { runs: many })).data.paid).length).toBe(11);
    at.now += 600_000;
    expect(Object.keys((await api('ann', 'POST', '/runs', { runs: many })).data.paid).length).toBe(2);
  });
  it('buys, and keeps what was bought', async () => {
    const { api, db } = await setup();
    expect((await api('ann', 'POST', '/buy', { item: 'cloud' })).status).toBe(409);
    await api('ann', 'GET', '');
    db.raw.prepare("UPDATE purses SET data = json_set(data, '$.coins', 700) WHERE user = 'ann'").run();
    expect((await api('ann', 'POST', '/buy', { item: 'cloud' })).data.purse).toMatchObject({ coins: 550, items: { cloud: 1 } });
    expect((await api('ann', 'POST', '/runner', { runner: 'miriam' })).status).toBe(409);
    expect((await api('ann', 'POST', '/buy', { item: 'naomi' })).data.purse.runner).toBe('naomi');
  });
  it('ranks the week by the furthest run, never with a real name', async () => {
    const { api } = await setup();
    await api('ann', 'POST', '/runs', { runs: [run({ steps: 1200, seconds: 90 }), run({ steps: 500 })] });
    await api('ben', 'POST', '/runs', { runs: [run({ steps: 1500, seconds: 90 })] });
    const b = (await api('ann', 'GET', '/board')).data;
    expect(b.top.map((x: { steps: number }) => x.steps)).toEqual([1500, 1200]);
    expect(b.mine).toEqual({ steps: 1200, place: 2 });
    expect(JSON.stringify(b)).not.toMatch(/Real|"ann"|"ben"/);
    await api('ben', 'POST', '/name', { shown: false });
    expect((await api('ann', 'GET', '/board')).data).toMatchObject({ top: [{ steps: 1200, me: true }], mine: { place: 1 } });
  });
});
