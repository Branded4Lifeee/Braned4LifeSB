// The rest of phase 9 on the server: the whole library, something to come back
// to, an answer in another language, a picture, and a sermon that was heard.
import { beforeAll, describe, expect, it } from 'vitest';
import { fakeD1 } from './d1';
import { siegeDb } from './siegedb';
import { siege } from '../worker/siege/index';
import { EXTRAS } from '../worker/siege/guard';
import { splitCard, splitNext } from '../worker/siege/next';
import { kindOf, libraryNote } from '../worker/siege/library';
import { requestNote } from '../worker/siege/prompt';
import { overlap, parseOutline } from '../worker/siege/extras';
import { books as allBooks, parseRef, runTool, type Book, type Db } from '../worker/siege/tools';

let bible: Db;
let books: Book[];
beforeAll(async () => {
  bible = siegeDb();
  books = await allBooks(bible);
}, 120_000);

const say = (content: string) => ({ choices: [{ message: { content } }], usage: { prompt_tokens: 900, completion_tokens: 90 } });
function env(turns: string[]) {
  const sent: any[] = [];
  return { sent, DB: fakeD1(), BIBLE: bible, AI: { run: async (_m: string, input: unknown) => (sent.push(input), say(turns.shift() ?? 'Nothing.')) } } as any;
}
const post = (e: any, path: string, body: unknown, ip = '9.9.9.9') =>
  siege(new Request(`https://x/StudyBible/api/siege${path}`, { method: 'POST', headers: { 'content-type': body instanceof Uint8Array ? 'image/jpeg' : 'application/json', 'cf-connecting-ip': ip }, body: body instanceof Uint8Array ? (body as BodyInit) : JSON.stringify(body) }), path, e);

describe('the whole library', () => {
  const book = (over: Partial<Book>): Book => ({ id: 1, code: 'X', name: 'X', section: 'Letters', chapters: 1, canon: 'other', ...over });
  it('names the kind of every book outside the 66', () => {
    expect(kindOf(books.find((b) => b.code === 'ROM')!)).toBeNull();
    expect(kindOf(books.find((b) => b.code === 'WIS')!)).toMatch(/Catholic or Orthodox/);
    expect(kindOf(book({ section: 'Josephus' }))).toMatch(/not Scripture/);
    expect(kindOf(book({ code: '1EN', section: 'Other writings' }))).toMatch(/Ethiopian/);
  });
  it('looks where the person chose', async () => {
    const found = async (library?: 'bible' | 'apocrypha') => ((await runTool({ db: bible, library }, 'search_bible', { query: 'wisdom', limit: 12 })).result as { found: { ref: string; kind?: string }[] }).found;
    expect((await found()).some((v) => v.ref.startsWith('WIS'))).toBe(false);
    const wide = await found('apocrypha');
    expect(wide.filter((v) => v.ref.startsWith('WIS')).length).toBe(4);
    expect(wide.find((v) => v.ref.startsWith('WIS'))!.kind).toMatch(/Apocrypha/);
    expect(wide.some((v) => !v.kind)).toBe(true);
  });
  it('reads long book codes', () => {
    const many = [book({ code: 'IGEPH', chapters: 21 }), book({ code: 'AJ18', chapters: 9 })];
    expect(parseRef('IGEPH.7.2', many)?.v1).toBe(2);
    expect(parseRef('AJ18.3.3', many)?.c1).toBe(3);
    expect(libraryNote('all', many)).toContain('IGEPH=X');
  });
  it('keeps a child to the 66', () => {
    const o = { lang: 'en', from: null, deeper: false, today: '2026-12-23', books };
    expect(requestNote({ ...o, settings: { library: 'all' } })).toContain('every old writing');
    expect(requestNote({ ...o, settings: { library: 'all', kids: true } })).toContain('keeps to the 66');
  });
});

describe('something to come back to', () => {
  it('is taken out of the answer, before or after the questions', () => {
    const keep = 'KEEP: Who came to Jesus by night? | Nicodemus, a Pharisee. | [[JHN.3.1-2]]';
    const next = 'NEXT: Who was Nicodemus? | What is new birth?';
    for (const end of [`${keep}\n${next}`, `${next}\n**${keep}**`]) {
      const a = splitCard(`He came by night.\n\n${end}`, (x) => x);
      expect(a.card).toEqual({ q: 'Who came to Jesus by night?', a: 'Nicodemus, a Pharisee.', ref: 'JHN.3.1-2' });
      expect(splitNext(a.text)).toEqual({ text: 'He came by night.', next: ['Who was Nicodemus?', 'What is new birth?'] });
    }
    expect(splitCard('Keep going: it is worth it.', (x) => x).card).toBeNull();
  });
  it('comes only when it was asked for, and never to a child', async () => {
    const answer = 'He came by night [[JHN.3.2]].\n\nKEEP: Who came by night? | Nicodemus. | [[JHN.3.1-2]]\nNEXT: Why at night? | Who was he?';
    const done = async (settings: object) => {
      const r = await post(env([answer]), '/ask', { messages: [{ role: 'user', content: 'Who came to Jesus by night?' }], settings });
      return JSON.parse((await r.text()).trim().split('\n\n').at(-1)!.slice(6));
    };
    expect(await done({ study: true })).toMatchObject({ type: 'done', text: 'He came by night [[JHN.3.2]].', card: { a: 'Nicodemus.', ref: 'JHN.3.1-2' }, next: ['Why at night?', 'Who was he?'] });
    expect((await done({ study: true, kids: true })).card).toBeUndefined();
    const off = await done({});
    expect([off.card, off.text]).toEqual([undefined, 'He came by night [[JHN.3.2]].']);
  });
});

describe('an answer in another language', () => {
  const text = 'God loved the world.\n\n[[q:JHN.3.16]]\n\nSee [[ROM.8.28]].';
  it('keeps every verse mark, and brings the verse in that language', async () => {
    const e = env(['Dios amó al mundo.\n\n[[q:JHN.3.16]]\n\nMira [[ROM.8.99]].', 'Dios amó al mundo.\n\n[[q:JHN.3.16]]\n\nMira [[ROM.8.28]].']);
    const d = (await (await post(e, '/translate', { text, to: 'es' })).json()) as any;
    // The first try lost a mark, so it was asked again.
    expect(e.sent.length).toBe(2);
    expect(d.text).toContain('Mira [[ROM.8.28]]');
    expect(d.verses['JHN.3.16'].length).toBeGreaterThan(40);
    expect(d.verses['JHN.3.16']).not.toMatch(/For God/);
  });
  it('is turned down without words or a language, and has a daily limit', async () => {
    expect((await post(env([]), '/translate', { text, to: 'xx' })).status).toBe(400);
    const e = env(Array(EXTRAS.signedOut).fill('Hallo.'));
    for (let i = 0; i < EXTRAS.signedOut; i++) expect((await post(e, '/translate', { text: 'Hello.', to: 'de' })).status).toBe(200);
    expect((await post(e, '/translate', { text: 'Hello.', to: 'de' })).status).toBe(429);
  });
});

describe('a picture', () => {
  const picture = new Uint8Array([255, 216, 255, 1, 2, 3]);
  it('finds the verse by its words, even when the first guess is wrong', async () => {
    const e = env(['ABOUT: A wooden sign on a wall.\nWORDS: For God so loved the world that he gave his one and only Son\nENGLISH: For God so loved the world that he gave his one and only Son\nVERSE: [[ROM.8.28]]']);
    const d = (await (await post(e, '/see', picture)).json()) as any;
    expect(d.found[0].ref).toBe('JHN.3.16');
    expect(d.sure).toBe(true);
    expect(e.sent[0].messages[0].content[1].image_url.url).toMatch(/^data:image\/jpeg;base64,/);
  });
  it('trusts the place written on it, and says when nothing was found', async () => {
    const named = (await (await post(env(['ABOUT: A tattoo.\nWORDS: Rom. 8:28\nENGLISH: Rom. 8:28\nVERSE: NONE']), '/see', picture)).json()) as any;
    expect([named.found[0].ref, named.sure]).toEqual(['ROM.8.28', true]);
    const none = (await (await post(env(['ABOUT: A cat.\nWORDS: NONE\nENGLISH: NONE\nVERSE: NONE']), '/see', picture)).json()) as any;
    expect(none).toEqual({ about: 'A cat.', words: '', found: [], sure: false });
  });
  it('measures how much of the words are in a verse', () => {
    expect(overlap('the Lord is my shepherd', 'The LORD is my shepherd; I shall not want.')).toBe(1);
    expect(overlap('happy birthday grandma', 'The LORD is my shepherd')).toBe(0);
  });
});

describe('a sermon heard', () => {
  const NOTES = 'TITLE: Born again\nIDEA: New life is a gift.\nPASSAGE: [[JHN.3.1-16]]\nPOINT: He came at night | Nicodemus was afraid, and came anyway. | [[JHN.3.2]]\nPOINT: A second birth | It is God who gives it.\nVERSE: [[ROM.8.28]] | For those who doubt.\nVERSE: [[XYZ.1.1]] | no such book\nLIVE: Come as you are.\nASK: What keeps you away?';
  it('is read back as notes', () => {
    expect(parseOutline(NOTES, books)).toMatchObject({ title: 'Born again', passage: 'JHN.3.1-16', points: [{ title: 'He came at night', ref: 'JHN.3.2' }, { ref: null }], verses: [{ ref: 'ROM.8.28' }], live: ['Come as you are.'] });
    expect(parseOutline('TITLE: Only this', books)).toBeNull();
  });
  it('needs enough words, and tries twice', async () => {
    expect((await post(env([]), '/outline', { words: 'Good morning.' })).status).toBe(400);
    const e = env(['Sorry, no.', NOTES]);
    expect(((await (await post(e, '/outline', { words: 'Nicodemus came to him by night. '.repeat(20) })).json()) as any).title).toBe('Born again');
  });
});
