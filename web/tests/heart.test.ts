// Memorize it: what was said is set beside the verse fairly, words that slip
// are kept and let go, and a verse fades the same way in the app.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { fakeD1 } from './d1';
import { siegeDb } from './siegedb';
import { siege } from '../worker/siege/index';
import { hear, MOST_VERSE } from '../worker/siege/hear';
import { RECITES } from '../worker/siege/guard';
import type { Db } from '../worker/siege/tools';
import { HAD, halfOf, heard, joined, leaving, note, pieces, share, split, TRACKS, type Heart } from '../src/rooms/heart';

const FEAR = 'Do not fear, for I am with you; do not be afraid, for I am your God. I will strengthen you; I will surely help you; I will uphold you with My right hand of righteousness.';
const missed = (text: string, said: string) => split(text).filter((_, i) => !heard(text, said)[i]).map((w) => w.word);

describe('a verse said from memory', () => {
  it('is whole when every word was there, however it was written down', () => {
    expect(share(heard(FEAR, FEAR.toLowerCase().replace(/[.,;]/g, '')))).toBe(1);
    expect(missed('When I am afraid, I put my trust in You.', 'um when I’m, when I am afraid I put my trust in you amen')).toEqual([]);
    expect(missed('He saves the contrite in spirit.', 'he saves the contrit in spirit')).toEqual([]);
  });
  it('names the words that were missed or changed', () => {
    expect(missed('When I am afraid, I put my trust in You.', 'when I am scared I put my hope in you')).toEqual(['afraid', 'trust']);
    expect(missed(FEAR, 'Do not fear for I am with you do not be afraid for I am your God')).toContain('strengthen');
    expect(share(heard(FEAR, ''))).toBe(0);
    expect(share(heard(FEAR, 'the weather is nice'))).toBeLessThan(HAD / 2);
  });
  it('is halved where it pauses', () => {
    const words = split('Be anxious for nothing, but in everything, by prayer and petition, with thanksgiving, present your requests to God.');
    const half = halfOf(joined(words));
    expect(joined(words.slice(0, half))).toBe('Be anxious for nothing, but in everything,');
    expect(joined(split(FEAR))).toBe(FEAR);
    expect(halfOf('Jesus wept.')).toBe(1);
  });
  it('keeps the words that slip until they were right as often', () => {
    const s = { slips: {} } as Heart;
    note(s, 'PSA 56:3', [true, false, true]);
    note(s, 'PSA 56:3', [true, false, true]);
    expect(s.slips['PSA 56:3']).toEqual({ 1: 2 });
    note(s, 'PSA 56:3', [true], 1);
    expect(s.slips['PSA 56:3']).toEqual({ 1: 1 });
    note(s, 'PSA 56:3', [true], 1);
    expect(s.slips).toEqual({});
  });
  it('fades in the same order as the widget (test/home_widgets_test.dart)', () => {
    expect(leaving('PSA 56:3', 10)).toEqual(FADES);
    expect([...leaving('ISA 41:10', 33)].sort((a, b) => a - b)).toEqual(Array.from({ length: 33 }, (_, i) => i));
  });
  it('takes a chapter in pieces of whole verses', () => {
    const verses = Array.from({ length: 6 }, (_, i) => ({ n: i + 1, text: 'word '.repeat(18).trim() }));
    expect(pieces(verses).map((p) => p.map((v) => v.n))).toEqual([[1, 2], [3, 4], [5, 6]]);
    expect(pieces([{ n: 1, text: 'word '.repeat(90).trim() }]).length).toBe(1);
  });
  it('the tracks say the verses as they stand', () => {
    for (const x of TRACKS) {
      expect(x.lines.some((l) => l.you), x.id).toBe(true);
      expect(x.lines.at(-1)!.at, x.id).toBeLessThan(x.end);
      expect(x.say[0] < x.say[1] && x.say[1] < x.say[2], x.id).toBe(true);
      readFileSync(`public/pictures/track-${x.id}.mp3`);
      readFileSync(`public/pictures/say-${x.id}.mp3`);
    }
  });
});
const FADES = [6, 0, 8, 3, 9, 4, 1, 7, 5, 2];

describe('Siege and the verse', () => {
  const now = Date.UTC(2026, 11, 26, 12);
  const ask = (bytes = new Uint8Array(4000)) => new Request('https://x/', { method: 'POST', headers: { 'content-type': 'audio/wav', 'cf-connecting-ip': '1.2.3.4' }, body: bytes });
  it('hears a recited verse apart from the questions, and never tells the machine the verse', async () => {
    const DB = fakeD1() as any;
    const sent: any[] = [];
    const AI = { run: async (_m: string, input: any) => (sent.push(input), { text: 'when I am afraid', transcription_info: { duration: 4 } }) } as any;
    for (let i = 0; i < RECITES.signedOut; i++) expect((await hear(ask(), { AI, DB } as any, null, 'en', now, undefined, true)).status).toBe(200);
    expect((await hear(ask(), { AI, DB } as any, null, 'en', now, undefined, true)).status).toBe(429);
    // Questions are still there.
    expect((await hear(ask(), { AI, DB } as any, null, 'en', now)).status).toBe(200);
    expect(sent[0].initial_prompt).toBe('A Bible verse, said from memory.');
    expect((await hear(ask(new Uint8Array(MOST_VERSE + 1)), { AI, DB: fakeD1() } as any, null, 'en', now, undefined, true)).status).toBe(413);
  });

  let bible: Db;
  beforeAll(() => { bible = siegeDb(); }, 120_000);
  it('asks about each line once, and keeps it for everyone', async () => {
    const kept = new Map<string, string>();
    const FILES = { get: async (k: string) => (kept.has(k) ? { text: async () => kept.get(k)! } : null), put: async (k: string, v: string) => void kept.set(k, v) };
    const say = (content: string) => ({ choices: [{ message: { content } }], usage: { prompt_tokens: 900, completion_tokens: 90 } });
    const turns = [
      // The first try changes a word, so it is not shown.
      'LINE: When I am scared, | What do you do? | Fear comes to everyone.\nLINE: I put my trust in You. | Who? | He leans on God.',
      'LINE: When I am afraid, | What are you afraid of now? | David says when, not if.\nLINE: I put my trust in You. | What would that look like today? | He leans on God while still afraid.',
    ];
    const env = { FILES, DB: fakeD1(), BIBLE: bible, AI: { run: async () => say(turns.shift() ?? 'Nothing.') } } as any;
    const post = async (body: unknown) => {
      const r = await siege(new Request('https://x/StudyBible/api/siege/meaning', { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '9.9.9.9' }, body: JSON.stringify(body) }), '/meaning', env);
      return { status: r.status, data: (await r.json()) as any };
    };
    const first = await post({ ref: 'PSA.56.3' });
    expect(first.status).toBe(200);
    expect(first.data.lines.map((l: any) => l.line)).toEqual(['When I am afraid,', 'I put my trust in You.']);
    expect([...kept.keys()]).toEqual(['meaning/1/en/PSA.56.3.json']);
    expect((await post({ ref: 'PSA.56.3' })).data).toEqual(first.data);
    expect((await post({ ref: 'PSA.56' })).status).toBe(400);
  });
});
