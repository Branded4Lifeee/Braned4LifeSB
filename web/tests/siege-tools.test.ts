import { describe, it, expect, beforeAll } from 'vitest';
import { siegeDb } from './siegedb';
import { books, parseRef, token, refName, runTool, strongNumber, ftsQuery, statusLine, type Db, type Book } from '../worker/siege/tools';

let db: Db;
let list: Book[];

beforeAll(async () => {
  db = siegeDb();
  list = await books(db);
}, 120_000);

const run = async (name: string, input: unknown, country: string | null = null) => {
  const r = await runTool({ db, country }, name, input);
  return r as { result: Record<string, any>; isError: boolean };
};

describe('references', () => {
  it('reads tokens and the way people write passages', () => {
    const cases: [string, string, string][] = [
      ['ROM.8.28-30', 'ROM.8.28-30', 'Romans 8:28-30'],
      ['Romans 8:28-30', 'ROM.8.28-30', 'Romans 8:28-30'],
      ['ROM.8.38-9.2', 'ROM.8.38-9.2', 'Romans 8:38-9:2'],
      ['jhn.3.16', 'JHN.3.16', 'John 3:16'],
      ['1 Cor 13:4-7', '1CO.13.4-7', '1 Corinthians 13:4-7'],
      ['PSA.23', 'PSA.23', 'Psalm 23'],
      ['Jude 3', 'JUD.1.3', 'Jude 3'],
      ['John 3-4', 'JHN.3-4', 'John 3-4'],
    ];
    for (const [text, tok, name] of cases) {
      const r = parseRef(text, list);
      expect(r, text).not.toBeNull();
      expect(token(r!), text).toBe(tok);
      expect(refName(r!), text).toBe(name);
    }
  });

  it('turns down what is not in this Bible', () => {
    expect(parseRef('ROM.17.1', list)).toBeNull();
    expect(parseRef('Hezekiah 3:1', list)).toBeNull();
    expect(parseRef('hello', list)).toBeNull();
  });

  it("reads Strong's numbers however they are written", () => {
    expect(strongNumber('G26')).toEqual({ key: 'G0026', plain: 'G26' });
    expect(strongNumber('h7225G')).toEqual({ key: 'H7225', plain: 'H7225' });
    expect(strongNumber('love')).toBeNull();
  });

  it('makes a safe search', () => {
    expect(ftsQuery('love "one another"')).toBe('"love" "one another"');
    expect(ftsQuery('NEAR(x) OR *')).toBe('"NEAR x" "OR"');
  });
});

describe('tools', () => {
  it('reads John 3:16 from the main text', async () => {
    const { result, isError } = await run('get_passage', { ref: 'JHN.3.16' });
    expect(isError).toBe(false);
    expect(result.verses).toHaveLength(1);
    expect(result.verses[0].ref).toBe('JHN.3.16');
    expect(result.verses[0].text).toMatch(/^For God so loved the world/);
  });

  it('reads a range across chapters, and other translations', async () => {
    const cross = (await run('get_passage', { ref: 'ROM.8.38-9.2' })).result;
    expect(cross.verses.map((v: any) => v.ref)).toEqual(['ROM.8.38', 'ROM.8.39', 'ROM.9.1', 'ROM.9.2']);
    const kjv = (await run('get_passage', { ref: 'JHN.3.16', translation: 'kjv' })).result;
    expect(kjv.verses[0].text).toMatch(/only begotten Son/);
    const es = (await run('get_passage', { ref: 'JHN.3.16', translation: 'es' })).result;
    expect(es.verses[0].text.length).toBeGreaterThan(20);
  });

  it('holds the King James back in the United Kingdom', async () => {
    const r = await run('get_passage', { ref: 'JHN.3.16', translation: 'kjv' }, 'GB');
    expect(r.isError).toBe(true);
  });

  it('answers a mistake with a message the model can act on', async () => {
    const r = await run('get_passage', { ref: 'Romans 99:1' });
    expect(r.isError).toBe(true);
    expect(r.result.error).toMatch(/not a passage/);
    expect((await run('no_such_tool', {})).isError).toBe(true);
  });

  it('caps a long passage', async () => {
    const r = (await run('get_passage', { ref: 'PSA.119' })).result;
    expect(r.verses).toHaveLength(60);
    expect(r.more).toBe(true);
  });

  it('searches the Bible', async () => {
    const r = (await run('search_bible', { query: 'love is patient' })).result;
    expect(r.found.map((v: any) => v.ref)).toContain('1CO.13.4');
    const inRomans = (await run('search_bible', { query: 'justified faith', scope: 'ROM' })).result;
    expect(inRomans.found.length).toBeGreaterThan(0);
    expect(inRomans.found.every((v: any) => v.ref.startsWith('ROM.'))).toBe(true);
  });

  it('gives a topic outline with references', async () => {
    const r = (await run('topic', { term: 'forgiveness' })).result;
    expect(r.topic).toMatch(/^Forgiveness/i);
    expect(r.outline.some((p: any) => p.refs.length > 0)).toBe(true);
  });

  it('finds cross-references with their text', async () => {
    const r = (await run('cross_references', { ref: 'JHN.3.16', limit: 5 })).result;
    expect(r.related.length).toBeGreaterThan(0);
    expect(r.related[0].text.length).toBeGreaterThan(10);
  });

  it('reads the Greek of John 3:16 and studies agapē', async () => {
    const w = (await run('original_words', { ref: 'JHN.3.16' })).result;
    expect(w.language).toBe('Greek');
    expect(w.words.find((x: any) => x.strong === 'G25')).toBeTruthy();
    const s = (await run('word_study', { strong: 'G26' })).result;
    expect(s.sounds).toBe('agapē');
    expect(s.times_used).toBeGreaterThan(50);
    expect(s.sample_verses.length).toBeGreaterThan(3);
  });

  it('reads the Hebrew and studies hesed', async () => {
    const w = (await run('original_words', { ref: 'GEN.1.1' })).result;
    expect(w.language).toMatch(/Hebrew/);
    const s = (await run('word_study', { strong: 'H2617' })).result;
    expect(s.times_used).toBeGreaterThan(20);
  });

  it('gives study notes with the Tyndale credit', async () => {
    const r = (await run('study_notes', { ref: 'ROM.8.28' })).result;
    expect(r.notes.map((n: any) => n.source)).toEqual(expect.arrayContaining(['Tyndale', 'Matthew Henry', 'Jamieson-Fausset-Brown']));
    expect(r.credit).toMatch(/CC BY-SA 4.0/);
  });

  it('introduces a book and says which Bibles have it', async () => {
    const heb = (await run('book_intro', { book: 'Hebrews' })).result;
    expect(heb.author).toBeTruthy();
    const wis = (await run('book_intro', { book: 'WIS' })).result;
    expect(wis.canon).toMatch(/Catholic and Orthodox/);
  });

  it('looks up the dictionary and people', async () => {
    expect((await run('dictionary', { term: 'Pharisees' })).result.entries.length).toBeGreaterThan(0);
    const m = (await run('person_place', { name: 'Melchizedek' })).result;
    expect(m.matches[0].summary).toBeTruthy();
    expect(m.matches[0].first_mentions.length).toBeGreaterThan(0);
  });

  it('says what it is doing', () => {
    expect(statusLine('get_passage', { ref: 'ROM.8' }, list)).toEqual({ text: 'Reading {ref}…', values: { ref: 'Romans 8' } });
    expect(statusLine('original_words', { ref: 'JHN.3.16' }, list).text).toMatch(/Greek/);
  });
});
