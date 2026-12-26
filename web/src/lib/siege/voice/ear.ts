// Listening for a spoken question: records from the microphone, notices when
// the person has finished, and has the words written down (worker/siege/hear.ts).
import { at } from '../../base';
import { lang } from '../../i18n/index.svelte';
import { toWav } from './sound';

export const canHear = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

/** Decides, from the loudness of each moment, when speech began and ended. */
export class Turn {
  /** The last two seconds, to tell the room's own noise from a voice: a voice has gaps, a fan does not. */
  private lately: number[] = [];
  private loud = 0;
  private quietSince = 0;
  spoke = false;
  constructor(private began: number, private o = { still: 1300, wait: 9000, most: 45000 }) {}

  /** 'on' to keep listening, 'end' when a question was asked, 'nothing' when nobody spoke. */
  hear(level: number, now: number): 'on' | 'end' | 'nothing' {
    this.lately.push(level);
    if (this.lately.length > 40) this.lately.shift();
    // Phones send speech at very different strengths, some of them faint.
    const room = this.lately.length < 5 ? 0.003 : [...this.lately].sort((a, b) => a - b)[Math.floor(this.lately.length / 5)];
    const bar = Math.max(0.006, Math.min(0.03, room * 2.5));
    if (level > bar) {
      this.loud++;
      this.quietSince = now;
      // A few loud moments in a row: a voice, not a knock.
      if (this.loud >= 4) this.spoke = true;
    } else {
      this.loud = Math.max(0, this.loud - 1);
    }
    if (now - this.began > this.o.most) return this.spoke ? 'end' : 'nothing';
    if (this.spoke) return now - this.quietSince > this.o.still ? 'end' : 'on';
    return now - this.began > this.o.wait ? 'nothing' : 'on';
  }
}

export interface Ear {
  /** The recording, or null when nobody spoke or it was called off. */
  heard: Promise<Blob | null>;
  /** The question is finished: do not wait for quiet. */
  finish: () => void;
  cancel: () => void;
}

/** [still]: how many milliseconds of quiet mean that the person has finished. */
export async function openEar(ctx: AudioContext, level: (n: number) => void, still = 1300): Promise<Ear> {
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find((x) => MediaRecorder.isTypeSupported(x));
  const recorder = new MediaRecorder(mic, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32_000 });
  const source = ctx.createMediaStreamSource(mic);
  const meter = ctx.createAnalyser();
  meter.fftSize = 1024;
  source.connect(meter);
  const wave = new Float32Array(meter.fftSize);
  const turn = new Turn(performance.now(), { still, wait: 9000, most: 45000 });
  const parts: Blob[] = [];
  let keep = false;
  let timer: ReturnType<typeof setInterval>;
  const heard = new Promise<Blob | null>((done) => {
    recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.onstop = () => {
      clearInterval(timer);
      source.disconnect();
      mic.getTracks().forEach((x) => x.stop());
      level(0);
      done(keep ? new Blob(parts, { type: recorder.mimeType }) : null);
    };
  });
  const stop = (k: boolean) => {
    if (recorder.state !== 'recording') return;
    keep = k;
    recorder.stop();
  };
  recorder.start();
  timer = setInterval(() => {
    meter.getFloatTimeDomainData(wave);
    const loud = Math.sqrt(wave.reduce((a, x) => a + x * x, 0) / wave.length);
    level(Math.min(1, loud * 9));
    const now = turn.hear(loud, performance.now());
    if (now !== 'on') stop(now === 'end');
  }, 50);
  return { heard, finish: () => stop(true), cancel: () => stop(false) };
}

export type Written = { text: string } | { error: 'limit' | 'resting' | 'server' };

export async function writeDown(sound: Blob): Promise<Written> {
  try {
    const r = await fetch(at(`api/siege/hear?lang=${lang.code}`), { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'audio/wav' }, body: await toWav(sound) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) return { text: String(d.text ?? '') };
    return { error: d.error === 'limit' || d.error === 'resting' ? d.error : 'server' };
  } catch {
    return { error: 'server' };
  }
}
