// Clips: up to thirty seconds of a reading with its words lighting up as they
// are said, over the sounds of the place, drawn on a canvas and recorded by the
// browser (lib/sound/clip.dart and Clips.kt in the app). Nothing leaves the
// device until it is shared.
import type { Book, Verse } from '../data';
import { at } from '../base';
import { settings } from '../settings.svelte';
import { decodeTimes, readerFor, voiceById, type Timing } from '../listen.svelte';
import { hitsBetween, levelsAt, LEAD, LOOPS } from './scenes';
import { phrases } from './told.svelte';

export const LONGEST = 30;
export type Shape = 'square' | 'reel';
export const SIZES: Record<Shape, [number, number]> = { square: [1080, 1080], reel: [1080, 1920] };

export interface Page {
  from: number;
  to: number;
  words: { text: string; at: number }[];
}
export interface Clip {
  ref: string;
  /** Seconds. */
  length: number;
  pages: Page[];
  /** Where each verse begins. */
  marks: { ord: number; at: number }[];
  sound: AudioBuffer;
  /** Where in the recording it starts. */
  start: number;
}

/** The screens of words, in seconds from the clip's start. */
export function pagesOf(verses: { english: string; timing: Pick<Timing, 'times' | 'end'> }[], start: number): Page[] {
  const pages: Page[] = [];
  for (const { english, timing } of verses) {
    const when = (i: number) => (i < timing.times.length ? timing.times[i] : timing.end) / 1000 - start;
    for (const [from, to] of phrases(english, 80)) {
      const words = [...english.slice(from, to).matchAll(/\S+/g)].map((m) => ({ text: m[0], at: when(from + m.index) }));
      pages.push({ from: when(from), to: when(to), words });
    }
  }
  // Each stays until the next begins.
  pages.forEach((p, i) => (p.to = pages[i + 1]?.from ?? p.to + 1));
  if (pages[0]) pages[0].from = 0;
  return pages;
}

const chapters = new Map<string, Promise<{ bytes: ArrayBuffer; times: Timing[] }>>();
/** The recording a clip is cut from: the chosen voice's, or Hannah's for the device's own voice. */
function chapterSound(book: Book, chapter: number) {
  const chosen = voiceById(settings.voice);
  const voice = readerFor(chosen.kind === 'phone' ? voiceById('af_heart') : chosen, book);
  const base = at(`api/voice/${voice.id}/${book.code}/${chapter}`);
  let got = chapters.get(base);
  if (!got) {
    const file = async (end: string) => {
      const r = await fetch(`${base}.${end}`);
      if (!r.ok) throw new Error(`No ${end}`);
      return r.arrayBuffer();
    };
    got = Promise.all([file(voice.kind === 'person' ? 'mp3' : 'ogg'), file('times').then(decodeTimes)]).then(([bytes, times]) => ({ bytes, times }));
    got.catch(() => chapters.delete(base));
    chapters.set(base, got);
  }
  return got;
}

/** How long the verses from one to another take, in seconds. */
export async function lengthOf(book: Book, chapter: number, from: number, to: number): Promise<number> {
  const { times } = await chapterSound(book, chapter);
  const a = times.find((t) => t.ord === from);
  const b = times.find((t) => t.ord === to);
  if (!a || !b) throw new Error('No timings');
  return (b.end - a.times[0]) / 1000 + 1;
}

export async function makeClip(ctx: BaseAudioContext, book: Book, chapter: number, verses: Verse[], from: number, to: number, ref: string): Promise<Clip> {
  const { bytes, times } = await chapterSound(book, chapter);
  const mine = verses.map((v, ord) => ({ english: v.english, ord, timing: times.find((t) => t.ord === ord)! })).slice(from, to + 1).filter((v) => v.timing && v.english.trim());
  if (!mine.length) throw new Error('No timings');
  const start = Math.max(0, mine[0].timing.times[0] / 1000 - 0.15);
  const length = mine[mine.length - 1].timing.end / 1000 - start + 1;
  // Decoding empties what it is given, so it gets a copy.
  const sound = await ctx.decodeAudioData(bytes.slice(0));
  return { ref, length, start, sound, pages: pagesOf(mine, start), marks: mine.map((v) => ({ ord: v.ord, at: v.timing.times[0] / 1000 - start })) };
}

/** Draws the clip as it is at [t] seconds. */
export function draw(c: CanvasRenderingContext2D, w: number, h: number, clip: Pick<Clip, 'pages' | 'ref' | 'length'>, t: number, picture: HTMLImageElement | null) {
  c.fillStyle = '#0b0807';
  c.fillRect(0, 0, w, h);
  if (picture) {
    // The picture drifts closer, slowly.
    const zoom = Math.max(w / picture.naturalWidth, h / picture.naturalHeight) * (1.04 + (0.14 * t) / clip.length);
    const [pw, ph] = [picture.naturalWidth * zoom, picture.naturalHeight * zoom];
    c.drawImage(picture, (w - pw) * (0.5 + (0.12 * t) / clip.length), (h - ph) / 2, pw, ph);
    c.fillStyle = 'rgb(20 10 5 / 0.42)';
    c.fillRect(0, 0, w, h);
  }
  const glow = c.createRadialGradient(w / 2, h * 1.05, 0, w / 2, h * 1.05, h * (0.75 + 0.03 * Math.sin(t * 1.3)));
  glow.addColorStop(0, 'rgb(217 116 42 / 0.55)');
  glow.addColorStop(0.55, 'rgb(217 116 42 / 0.14)');
  glow.addColorStop(1, 'rgb(217 116 42 / 0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  const shade = c.createLinearGradient(0, h * 0.18, 0, h);
  shade.addColorStop(0, 'rgb(11 8 7 / 0)');
  shade.addColorStop(0.45, 'rgb(11 8 7 / 0.55)');
  shade.addColorStop(1, 'rgb(11 8 7 / 0.72)');
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);

  const page = clip.pages.filter((p) => p.from <= t).pop() ?? clip.pages[0];
  if (page) {
    const wide = w * 0.84;
    let size = 92;
    let lines: Page['words'][] = [];
    const lay = () => {
      c.font = `600 ${size}px Spectral, Georgia, serif`;
      lines = [[]];
      for (const word of page.words) {
        const line = lines[lines.length - 1];
        if (line.length && c.measureText([...line, word].map((x) => x.text).join(' ')).width > wide) lines.push([word]);
        else line.push(word);
      }
    };
    lay();
    while (size > 44 && lines.length * size * 1.25 > h * 0.5) {
      size -= 6;
      lay();
    }
    const show = Math.min(1, (t - page.from) / 0.3 + (page === clip.pages[0] ? 1 : 0));
    const space = c.measureText(' ').width;
    let y = h * 0.5 - ((lines.length - 1) * size * 1.25) / 2 + (1 - show) * 24;
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    for (const line of lines) {
      let x = (w - c.measureText(line.map((x) => x.text).join(' ')).width) / 2;
      for (const word of line) {
        const lit = Math.min(1, Math.max(0, (t - word.at) / 0.18 + 0.2));
        c.globalAlpha = show * (0.42 + 0.58 * lit);
        c.fillStyle = lit > 0 && t < word.at + 0.45 ? '#ffe2a6' : '#f8f0e4';
        c.fillText(word.text, x, y);
        x += c.measureText(word.text).width + space;
      }
      y += size * 1.25;
    }
    c.globalAlpha = 1;
  }
  c.textAlign = 'center';
  c.fillStyle = '#dcb36a';
  c.font = `600 46px Spectral, Georgia, serif`;
  c.fillText(clip.ref, w / 2, h * 0.86);
  c.fillStyle = 'rgb(248 240 228 / 0.7)';
  c.font = '30px "Atkinson Hyperlegible", sans-serif';
  c.fillText('Branded 4 Life', w / 2, h * 0.86 + 56);
}

/** The voice and the sounds of the place, starting now, into [out]. */
export async function playInto(ctx: AudioContext, clip: Clip, code: string, chapter: number, mode: 'off' | 'subtle' | 'dramatic', out: AudioNode): Promise<{ start: () => number; stop: () => void }> {
  const verses = clip.marks;
  const load = (name: string) => fetch(at(`sounds/${name}.mp3`)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => null);
  const beds: { name: string; at: number; level: number }[][] = [];
  const hits: { name: string; at: number; level: number }[] = [];
  if (mode !== 'off') {
    verses.forEach((v, i) => {
      beds.push(Object.entries(levelsAt(code, chapter, v.ord + 0.5, mode).levels).map(([name, level]) => ({ name, level, at: v.at })));
      const end = verses[i + 1]?.at ?? clip.length - 1;
      for (const h of hitsBetween(code, chapter, v.ord, v.ord + 0.999, mode)) hits.push({ name: h.name, level: h.level, at: (v.at + end) / 2 });
    });
  }
  const names = [...new Set([...beds.flat(), ...hits].map((b) => b.name))];
  const files = new Map(await Promise.all(names.map(async (n) => [n, await load(n)] as const)));
  const made: AudioBufferSourceNode[] = [];
  const node = (buffer: AudioBuffer) => {
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.connect(gain).connect(out);
    made.push(source);
    return { source, gain: gain.gain };
  };
  return {
    start: () => {
      const now = ctx.currentTime + 0.05;
      const voice = node(clip.sound);
      voice.source.start(now, clip.start, clip.length);
      for (const name of new Set(beds.flat().map((b) => b.name))) {
        const file = files.get(name);
        if (!file) continue;
        const bed = node(file);
        bed.source.loop = true;
        bed.source.loopStart = LEAD;
        bed.source.loopEnd = LEAD + LOOPS[name];
        bed.gain.setValueAtTime(0, now);
        beds.forEach((b, i) => bed.gain.setTargetAtTime(b.find((x) => x.name === name)?.level ?? 0, now + (i ? verses[i].at : 0), i ? 0.8 : 0.25));
        bed.gain.setTargetAtTime(0, now + clip.length - 1, 0.3);
        bed.source.start(now, LEAD);
        bed.source.stop(now + clip.length);
      }
      for (const h of hits) {
        const file = files.get(h.name);
        if (!file) continue;
        const once = node(file);
        once.gain.value = h.level;
        once.source.start(now + h.at);
        once.source.stop(now + clip.length);
      }
      return now;
    },
    stop: () => made.forEach((s) => {
      try {
        s.stop();
      } catch {}
    }),
  };
}

/** The kind of video this browser can write: MP4 where it can, since every app takes it. */
export function videoType(): string | null {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
  return ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((x) => MediaRecorder.isTypeSupported(x)) ?? null;
}
