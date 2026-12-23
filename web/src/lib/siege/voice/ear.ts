// Listening for a spoken question: records from the microphone, notices when
// the person has finished, and has the words written down (worker/siege/hear.ts).
import { at } from '../../base';
import { lang } from '../../i18n/index.svelte';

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

export async function openEar(ctx: AudioContext, level: (n: number) => void): Promise<Ear> {
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find((x) => MediaRecorder.isTypeSupported(x));
  const recorder = new MediaRecorder(mic, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32_000 });
  const source = ctx.createMediaStreamSource(mic);
  const meter = ctx.createAnalyser();
  meter.fftSize = 1024;
  source.connect(meter);
  const wave = new Float32Array(meter.fftSize);
  const turn = new Turn(performance.now());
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

/** The recording as a plain 16,000 a second WAV: every browser records its own kind of file, and this one is read everywhere. */
export async function toWav(sound: Blob): Promise<Blob> {
  const rate = 16_000;
  const heard = await new OfflineAudioContext(1, 1, rate).decodeAudioData(await sound.arrayBuffer());
  const mix = new OfflineAudioContext(1, Math.max(1, Math.ceil(heard.duration * rate)), rate);
  const node = mix.createBufferSource();
  node.buffer = heard;
  node.connect(mix.destination);
  node.start();
  return wav((await mix.startRendering()).getChannelData(0), rate);
}

export function wav(samples: Float32Array, rate: number): Blob {
  const v = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  return new Blob([v.buffer], { type: 'audio/wav' });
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
