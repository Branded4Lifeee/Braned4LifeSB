// Siege's own voice: what it says, how it listens, and the server's part.
import { describe, expect, it } from 'vitest';
import { pieces, sentences, spokenName } from '../src/lib/siege/voice/spoken';
import { ids, sounds, MOST_SOUNDS } from '../src/lib/siege/voice/sounds';
import { clean, join } from '../src/lib/siege/voice/clean';
import { inWords } from '../src/lib/siege/voice/numbers';
import { splitter } from '../src/lib/siege/voice/tokens';
import { Turn } from '../src/lib/siege/voice/ear';
import { hear, voiceFile, MOST_SOUND } from '../worker/siege/hear';
import { siteUsed, HEARS } from '../worker/siege/guard';
import { requestNote } from '../worker/siege/prompt';
import { fakeD1 } from './d1';

const look = {
  name: (r: string) => (r === '1CO.13.4-7' ? '1 Corinthians 13:4–7' : 'John 3:16'),
  verse: async () => 'For God so loved the world.',
  word: async () => 'agape',
};

describe('what Siege says', () => {
  it('says references the way people do', () => {
    expect(spokenName('1 Corinthians 13:4–7')).toBe('First Corinthians 13 4 to 7');
    expect(spokenName('Psalm 23')).toBe('Psalm 23');
  });

  it('reads chips, quotes and words out, with no marks left', async () => {
    const list = await pieces('## Love\n**Paul** says so in [[1CO.13.4-7]]. The word is [[w:G26]].\n[[q:JHN.3.16]]', look);
    const all = list.map((p) => p.text).join(' ');
    expect(all).toBe('Love. Paul says so in First Corinthians 13 4 to 7. The word is agape. John 3 16. For God so loved the world.');
    expect(all).not.toMatch(/[[\]*#]/);
  });

  it('starts with a short piece and never makes a very long one', async () => {
    const list = await pieces(`${'He walked on the water, and looked at the wind, '.repeat(12)}and sank.`, look);
    expect(list[0].text.length).toBeLessThanOrEqual(81);
    expect(Math.max(...list.map((p) => p.text.length))).toBeLessThanOrEqual(171);
  });

  it('keeps names with a full stop whole', () => {
    expect(sentences('St. Paul wrote it. Then he left.')).toEqual(['St. Paul wrote it.', 'Then he left.']);
  });

  it('turns text into numbers the voice knows', async () => {
    const s = await sounds('Peace, “friend”.', async (x) => [x.trim()]);
    expect(s).toContain(',');
    const n = ids('a'.repeat(900));
    expect(n.length).toBe(MOST_SOUNDS + 2);
    expect([n[0], n.at(-1)]).toEqual([0, 0]);
  });
});

describe('Gravel', () => {
  const gravel = { ...look, gravel: true };
  it('says each sentence whole, in words, with a stop after it', async () => {
    const list = await pieces('## Love\n**Paul** says so in [[1CO.13.4-7]]. He wrote it about 55, to “the church”—all of it!\n[[q:JHN.3.16]]', gravel);
    expect(list.map((p) => p.text)).toEqual([
      'Love.',
      'Paul says so in First Corinthians thirteen, verses four to seven.',
      'He wrote it about fifty-five, to the church, all of it!',
      'John three, verse sixteen.',
      'For God so loved the world.',
    ]);
    expect(Math.min(...list.map((p) => p.rest))).toBe(0.6);
  });
  it('cuts only what is too long, and leaves no digits or marks', async () => {
    const list = await pieces(`${'He walked on the water, and looked at the wind, '.repeat(12)}and sank (3 times).`, gravel);
    expect(Math.max(...list.map((p) => p.text.length))).toBeLessThanOrEqual(172);
    expect(list[0].rest).toBe(0.26);
    for (const p of list) expect(p.text).toMatch(/^[A-Z][^\d*#()"“”]*[.!?]$/);
  });
  it('reads numbers as words', () => {
    expect(inWords('In 1611, 2,000 men; the 21st day, 3.5 cubits, 40-50%, 1905, 1000 years')).toBe(
      'In sixteen eleven, two thousand men; the twenty-first day, three point five cubits, forty to fifty percent, nineteen oh five, one thousand years',
    );
    expect(inWords('1200 years, 603,550 men, the 12th')).toBe('one thousand two hundred years, six hundred three thousand five hundred fifty men, the twelfth');
  });
  it('splits words by the best score, and spells what it does not know', () => {
    const bytes = Array.from({ length: 256 }, (_, i): [string, number] => [`<0x${i.toString(16).toUpperCase().padStart(2, '0')}>`, 0]);
    const split = splitter([['▁a', -1], ['b', -1], ['▁ab', -1.5], ['c', -1], ...bytes]);
    expect(split('ab c')).toEqual([2, 4 + 0xe2, 4 + 0x96, 4 + 0x81, 3]);
    expect(split(' ')).toEqual([]);
  });
  it('takes a breath out of a pause, and gives a comma its time', () => {
    const tone = (s: number) => Float32Array.from({ length: s * 24000 }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 110 * i) / 24000));
    let seed = 1;
    const noise = (s: number, by: number) => Float32Array.from({ length: s * 24000 }, () => by * (((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1));
    const y = clean(join([noise(0.3, 0.0002), tone(1), noise(0.1, 0.0002), noise(0.3, 0.02), noise(0.1, 0.0002), tone(1), noise(0.2, 0.0002)]), 'One.');
    expect(y.length / 24000).toBeCloseTo(2.56, 1);
    const middle = y.slice(24000 * 1.15, 24000 * 1.4);
    expect(Math.max(...middle)).toBeLessThan(0.0001);
    const short = join([tone(1), noise(0.12, 0.0001), tone(1)]);
    expect((clean(short, 'One, two.').length - clean(short, 'One two.').length) / 24000).toBeCloseTo(0.14, 2);
    expect(clean(new Float32Array(0), 'x')).toHaveLength(0);
  });
});

describe('listening', () => {
  it('hears a faint voice, but not a steady hum', () => {
    const play = (level: (i: number) => number) => {
      const turn = new Turn(0);
      for (let i = 0; i < 400; i++) {
        const r = turn.hear(level(i), i * 50);
        if (r !== 'on') return r;
      }
      return 'on';
    };
    // Two seconds of quiet speech with gaps between words, then silence.
    expect(play((i) => (i > 10 && i < 50 && i % 5 ? 0.011 : 0.001))).toBe('end');
    expect(play(() => 0.004)).toBe('nothing');
  });

  const run = (levels: (ms: number) => number, until = 60000) => {
    const turn = new Turn(0);
    for (let now = 0; now <= until; now += 50) {
      const r = turn.hear(levels(now), now);
      if (r !== 'on') return [r, now];
    }
    return ['on', until];
  };
  it('ends a little after the person stops', () => {
    const [r, at] = run((ms) => (ms > 1000 && ms < 4000 ? 0.12 : 0.004)) as [string, number];
    expect(r).toBe('end');
    expect(at).toBeGreaterThan(5000);
    expect(at).toBeLessThan(5700);
  });
  it('waits through a short pause for thought', () => {
    expect((run((ms) => ((ms > 1000 && ms < 2000) || (ms > 3000 && ms < 5000) ? 0.12 : 0.004)) as [string, number])[1]).toBeGreaterThan(6000);
  });
  it('gives up when nobody speaks, even with a knock', () => {
    expect(run((ms) => (ms === 2000 ? 0.5 : 0.005))[0]).toBe('nothing');
  });
});

describe('the server', () => {
  const now = Date.parse('2026-12-23T12:00:00Z');
  const ask = (body: Uint8Array<ArrayBuffer> = new Uint8Array(100), type = 'audio/wav') =>
    new Request('https://x/hear', { method: 'POST', body, headers: { 'content-type': type, 'cf-connecting-ip': '1.2.3.4' } });
  const ai = (text: string) => ({ run: async () => ({ text, transcription_info: { duration: 30 } }) });

  it('writes down a question and counts what it cost', async () => {
    const DB = fakeD1() as never;
    const r = await hear(ask(), { AI: ai(' Why did Peter sink? '), DB }, null, 'en', now);
    expect(await r.json()).toEqual({ text: 'Why did Peter sink?' });
    expect(await siteUsed(DB, now)).toBe(24);
  });
  it('hears nothing in noise', async () => {
    const r = await hear(ask(), { AI: ai('Thank you.'), DB: fakeD1() as never }, null, 'en', now);
    expect(await r.json()).toEqual({ text: '' });
  });
  it('refuses other files, long ones, and too many', async () => {
    const env = { AI: ai('Hi there'), DB: fakeD1() as never };
    expect((await hear(ask(undefined, 'text/html'), env, null, 'en', now)).status).toBe(415);
    expect((await hear(ask(new Uint8Array(MOST_SOUND + 1)), env, null, 'en', now)).status).toBe(413);
    for (let i = 0; i < HEARS.signedOut; i++) expect((await hear(ask(), env, null, 'en', now)).status).toBe(200);
    expect((await hear(ask(), env, null, 'en', now)).status).toBe(429);
  });
  it('gives only its own voice files', async () => {
    expect((await voiceFile('../secrets', undefined)).status).toBe(404);
    expect((await voiceFile('constructor', undefined)).status).toBe(404);
    const r = await voiceFile('fenrir-1', undefined, undefined, (async () => new Response('x')) as never);
    expect(r.headers.get('content-length')).toBe('522240');
  });
  it('asks for an answer made to be heard', () => {
    expect(requestNote({ lang: 'en', settings: { spoken: true }, deeper: false, today: '2026-12-23' })).toMatch(/heard, not read/);
  });
});

describe('Siege in Spanish', () => {
  it('works out the sounds of Spanish words', async () => {
    const { sonidos, numero } = await import('../src/lib/siege/voice/sounds');
    expect(sonidos('Jehová es mi pastor; nada me faltará.')).toBe('xeoβˈa ˈes mi pastˈoɾ; nˈaða me faltaɾˈa.');
    expect(sonidos('En lugares de delicados pastos me hará yacer')).toBe('en luɣˈaɾes ðe ðelikˈaðos pˈastos me aɾˈa ʝasˈeɾ');
    expect(sonidos('valle, muerte, agua, guerra, corazón, chico, aunque')).toBe('bˈaʝe, mwˈeɾte, ˈaɣwa, ɡˈera, koɾasˈon, ʧˈiko, ˈWnke');
    expect(numero(1909)).toBe('mil novecientos nueve');
    expect(spokenName('1 Corintios 13:4–7', true)).toBe('Primera de Corintios 13, 4 al 7');
    for (const c of ids(sonidos('El niño pingüino cruzó 23 ríos: ¿y tú, qué día naciste? Rey, hoy, oí.'))) expect(c).toBeTypeOf('number');
  });
});
