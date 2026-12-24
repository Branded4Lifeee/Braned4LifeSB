// A moment of a sermon as an upright video for a phone: the preacher's own
// voice, and the words lighting up over an old engraving. Made on this device,
// as long as the moment itself takes.
import { at } from '../base';
import { allEngravings } from '../data';
import { resolveRef } from '../refs';
import { draw, SIZES, videoType, type Page } from '../sound/clip';
import type { Book } from '../data';
import type { Moment } from './align';

/** The words, a screen at a time, spread over the moment by their length. */
export function screens(says: string, long: number): Page[] {
  const words = says.split(/\s+/).filter(Boolean);
  const all = words.reduce((n, w) => n + w.length + 2, 0) || 1;
  const pages: Page[] = [];
  let sum = 0;
  let size = 0;
  for (const text of words) {
    const when = (sum / all) * long;
    const last = pages[pages.length - 1];
    // A new screen at the end of a sentence, or when this one is full.
    if (!last || size + text.length > 90 || (size > 45 && /[.!?]$/.test(last.words[last.words.length - 1].text))) {
      if (last) last.to = when;
      pages.push({ from: when, to: long, words: [] });
      size = 0;
    }
    pages[pages.length - 1].words.push({ text, at: when });
    size += text.length + 1;
    sum += text.length + 2;
  }
  return pages;
}

export const canFilm = () => !!videoType() && typeof AudioContext !== 'undefined';

export async function film(sound: string, m: Moment, by: string, passage: string | null, books: Book[], step: (part: number) => void, quit: AbortSignal): Promise<{ file: Blob; end: string }> {
  const type = videoType()!;
  const [w, h] = SIZES.reel;
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const c = canvas.getContext('2d')!;
  const place = passage && resolveRef(passage, books);
  const arts = await allEngravings().catch(() => []);
  const art = (place && (arts.find((a) => a.book === place.book && a.chapter === place.chapter) ?? arts.find((a) => a.book === place.book))) || arts.find((a) => a.n === 63) || arts[0];
  const picture = art ? await new Promise<HTMLImageElement | null>((ok) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = at(`data/pictures/art/${String(art.n).padStart(3, '0')}.webp`);
  }) : null;
  await document.fonts.load('600 60px Spectral').catch(() => []);
  const long = m.to - m.from;
  const clip = { pages: screens(m.says || m.title, long), ref: by || m.title, length: long };
  const audio = new Audio(sound);
  audio.preload = 'auto';
  const ctx = new AudioContext();
  const out = ctx.createMediaStreamDestination();
  ctx.createMediaElementSource(audio).connect(out);
  await ctx.resume();
  await new Promise<void>((ok, no) => {
    audio.onerror = () => no(new Error());
    audio.onseeked = () => ok();
    audio.onloadedmetadata = () => (audio.currentTime = m.from);
  });
  draw(c, w, h, clip, 0, picture);
  const stream = canvas.captureStream(30);
  out.stream.getAudioTracks().forEach((x) => stream.addTrack(x));
  const parts: Blob[] = [];
  const r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5_000_000, audioBitsPerSecond: 96_000 });
  r.ondataavailable = (e) => parts.push(e.data);
  const done = new Promise<void>((ok) => (r.onstop = () => ok()));
  try {
    await audio.play();
    r.start();
    await new Promise<void>((ok, no) => {
      const frame = () => {
        const t = audio.currentTime - m.from;
        if (quit.aborted) return no(new DOMException('', 'AbortError'));
        draw(c, w, h, clip, Math.max(0, t), picture);
        step(Math.min(1, t / long));
        if (t >= long || audio.ended) ok();
        else requestAnimationFrame(frame);
      };
      frame();
    });
  } finally {
    if (r.state !== 'inactive') r.stop();
    audio.pause();
  }
  await done;
  stream.getTracks().forEach((x) => x.stop());
  void ctx.close();
  return { file: new Blob(parts, { type: type.split(';')[0] }), end: type.startsWith('video/mp4') ? 'mp4' : 'webm' };
}
