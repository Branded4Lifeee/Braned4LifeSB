import { describe, expect, it } from 'vitest';
import { areasAt, AREAS, firedBy, LIT, Mind, neurons, PAIRS, place, random, route, stageOf, SURFACE, tracts } from '../src/lib/siege/brain';
import { AREAS_OF, THINKERS } from '../worker/siege/mind';

const at = (code: string) => AREAS.findIndex((a) => a.code === code);
/** Runs the mind on for some seconds. */
const run = (m: Mind, from: number, to: number) => { for (let t = from; t <= to; t += 0.05) m.step(t); };

describe('Siege brain', () => {
  it('knows the stage from the server\'s lines', () => {
    expect(stageOf(null)).toBe('deciding');
    expect(stageOf('Reading {ref}…')).toBe('reading');
    expect(stageOf('Reading study notes on {ref}…')).toBe('reading');
    expect(stageOf('Searching the Bible for “{words}”…')).toBe('searching');
    expect(stageOf('Looking up the topic “{words}”…')).toBe('searching');
    expect(stageOf('Looking at the Greek of {ref}…')).toBe('words');
    expect(stageOf('Studying the word {words}…')).toBe('words');
    expect(stageOf('Checking cross-references for {ref}…')).toBe('checking');
    expect(stageOf('Reading {ref}…', true)).toBe('writing');
  });

  it('has a place for every area the server names, and a path to it', () => {
    const named = [...Object.values(AREAS_OF).flat(), ...THINKERS.flatMap((x) => [x.area, ...x.with]), ...Object.values(LIT).flat()];
    for (const a of named) expect(at(a)).toBeGreaterThanOrEqual(0);
    for (let i = 1; i < AREAS.length; i++) expect(route(0, i).length).toBeGreaterThan(0);
    // Language is on the left, as in most people.
    for (const a of ['words', 'grammar', 'choose']) expect(AREAS[at(a)].at[0][2]).toBeLessThan(0);
  });

  it('is the same brain every time, with every area on its surface', () => {
    const r = random(7), again = random(7);
    const seen = new Set<number>();
    for (let i = 0; i < 6000; i++) {
      const a = place(r);
      if (i < 50) expect(place(again)).toEqual(a);
      const [area, weight] = areasAt(a.p);
      if (weight > 0.3) seen.add(area);
      expect(Math.abs(a.p[0]) < 1.2 && Math.abs(a.p[1]) < 1.1 && Math.abs(a.p[2]) < 0.8).toBe(true);
    }
    // Places deep inside have branches of neurons in place of a surface.
    expect(seen.size).toBeGreaterThan(SURFACE - 6);
    const { branches } = neurons(320, 45);
    expect(new Set(branches.map((b) => b.area)).size).toBe(SURFACE);
    for (const b of branches) expect(b.links.length).toBeGreaterThan(3);
    expect(tracts().length).toBeGreaterThan(PAIRS.length);
  });

  it('lights only what Siege is really doing', () => {
    const m = new Mind();
    m.setStage('deciding');
    run(m, 0, 2);
    expect(m.lit()).toEqual([at('think')]);
    m.fire(firedBy({ id: 'a', state: 'start', text: 'x', areas: ['search'] }));
    m.fire(firedBy({ id: 'a', state: 'end' }));
    m.fire(firedBy({ id: 'b', state: 'start', text: 'x', areas: ['read'], from: ['a'] }));
    m.fire(firedBy({ id: 'b', state: 'end' }));
    run(m, 2, 3);
    expect(m.lit()).toContain(at('search'));
    expect(m.lit()).not.toContain(at('read'));
    run(m, 3, 4.6);
    expect(m.lit()).toContain(at('read'));
    expect(m.lit()).not.toContain(at('people'));
    run(m, 4.6, 9);
    expect(m.lit()).toEqual([at('think')]);
    expect(Math.max(...m.flow)).toBeLessThan(0.05);
  });

  it('never snaps: areas swell and fade', () => {
    const m = new Mind();
    m.setStage('deciding');
    let was = m.level[0];
    for (let t = 0; t < 3; t += 0.033) {
      m.step(t);
      expect(Math.abs(m.level[0] - was)).toBeLessThan(0.12);
      was = m.level[0];
    }
  });

  it('wears in the paths it uses', () => {
    const used = {};
    const m = new Mind(used);
    const path = route(0, at('search'))[0];
    expect(m.worn(path)).toBe(0);
    for (let i = 0; i < 40; i++) m.fire(firedBy({ id: `x${i}`, state: 'start', areas: ['search'] }));
    expect(m.worn(path)).toBeGreaterThan(0.3);
    expect(Object.keys(used).length).toBeGreaterThan(0);
  });

  it('still understands an older server, which names no areas', () => {
    expect(firedBy({ id: 't1', state: 'start', text: 'Looking at the Greek of {ref}…' }).areas).toEqual(['words', 'grammar']);
  });
});

describe('Siege threads', async () => {
  const { refsIn, keyWords, plan } = await import('../worker/siege/threads');
  const list = [
    { id: 43, code: 'JHN', name: 'John', chapters: 21, section: 'New Testament' },
    { id: 46, code: '1CO', name: '1 Corinthians', chapters: 16, section: 'New Testament' },
    { id: 19, code: 'PSA', name: 'Psalms', chapters: 150, section: 'Old Testament' },
  ] as never;
  it('finds the passages a question names', async () => {
    const tools = await import('../worker/siege/tools');
    const found = refsIn('Compare John 3:16 with Psalm 23 please', list).map(tools.token);
    expect(found[0]).toBe('JHN.3.16');
  });
  it('plans lookups that run side by side', () => {
    const calls = plan('What does John 3:16 mean?', null, list, false);
    expect(calls.map((c) => c.name)).toEqual(['get_passage', 'study_notes', 'cross_references', 'original_words']);
    const deep = plan('What does the Bible say about grace and forgiveness?', null, list, true);
    expect(deep.map((c) => c.name)).toEqual(['search_bible']);
    // The passage's own name is not a word to search for.
    expect(plan('John 3:16', null, list, true).some((c) => c.name === 'search_bible')).toBe(false);
    expect(keyWords('What does the Bible say about grace and forgiveness?')).toBe('grace forgiveness');
  });
});

describe("Siege's mind", async () => {
  const { siegeDb } = await import('./siegedb');
  const { books } = await import('../worker/siege/tools');
  const { swarm } = await import('../worker/siege/threads');
  const { understand, differsOn } = await import('../worker/siege/mind');

  /** Runs a swarm, keeping each thread it told the page about and how many reads it took. */
  async function run(question: string) {
    const real = siegeDb();
    let reads = 0;
    const db = { prepare: (sql: string) => (reads++, real.prepare(sql)) } as typeof real;
    const list = await books(db);
    const threads = new Map<string, { text: string; from: string[]; areas: string[] }>();
    const ended = new Set<string>();
    const done = await swarm(question, null, { db }, list, {
      status() {}, looked() {},
      thread: (id, state, line, mind) => void (state === 'start' ? threads.set(id, { text: line.text, from: mind?.from ?? [], areas: mind?.areas ?? [] }) : ended.add(id)),
    }, false);
    return { done, threads, ended, reads };
  }

  it('sends waves that feed each other, in every research area, for a question that names no verse', async () => {
    const { done, threads, ended, reads } = await run('How do I forgive someone who hurt me?');
    const names = new Set(done.map((d) => d.call.name));
    for (const n of ['search_bible', 'topic', 'dictionary', 'get_passage', 'study_notes', 'cross_references', 'original_words', 'word_study', 'book_intro']) expect(names).toContain(n);
    // Later waves name real threads that ran before them.
    const ids = [...threads.keys()];
    const fed = [...threads].filter(([, t]) => t.from.length);
    expect(fed.length).toBeGreaterThan(4);
    for (const [id, t] of fed) for (const f of t.from) expect(ids.indexOf(f)).toBeGreaterThanOrEqual(0), expect(ids.indexOf(f)).toBeLessThan(ids.indexOf(id));
    expect(ended.size).toBe(threads.size);
    for (const t of threads.values()) expect(t.areas.length).toBeGreaterThan(0);
    // The question must leave room in the database's reads for the rest of the answer.
    expect(reads).toBeLessThan(34);
  }, 60_000);

  it('looks again when a word turned up nowhere', async () => {
    const { done } = await run('Is the rapture biblical?');
    expect(done.map((d) => d.call.input.query)).toContain('"caught up"');
  }, 60_000);

  it('sends nothing out for a greeting', async () => {
    expect((await run('hello')).done).toEqual([]);
  }, 60_000);

  it('hears what is asked, and feelings only when people speak of themselves', () => {
    expect(understand('How do I forgive someone who hurt me?')).toMatchObject({ feels: 'hurt', asks: expect.stringContaining('living this out') });
    expect(understand('Why was Jonah angry?').feels).toBeNull();
    expect(differsOn('Should babies be baptized?')).toContain('baptism');
    expect(differsOn('Who was Moses?')).toBeNull();
  });
});
