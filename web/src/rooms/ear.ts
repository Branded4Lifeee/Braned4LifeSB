// Hearing a verse said aloud: records until the person stops, and has the
// words written down (worker/siege/hear.ts). The recording is not kept.
// People stop to think in the middle of a verse, so it waits a little longer.
import { openEar, type Ear } from '../lib/siege/voice/ear';
import { toWav } from '../lib/siege/voice/sound';
import { host, tongue } from './host';

export type Said = { text: string } | { why: 'limit' | 'offline' | 'silent' | 'mic' };
let ear: Ear | null = null;
let ctx: AudioContext | null = null;

/** Call it from a tap, so that the browser lets it sound and listen. */
export const wakeEar = () => void (ctx ??= new AudioContext()).resume();

/** Two short notes: your turn. */
export function chime(up = true) {
  wakeEar();
  [0, 0.13].forEach((late, i) => {
    const o = ctx!.createOscillator();
    const g = ctx!.createGain();
    o.frequency.value = up === !i ? 520 : 780;
    const at = ctx!.currentTime + late;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.16, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
    o.connect(g).connect(ctx!.destination);
    o.start(at);
    o.stop(at + 0.18);
  });
  return new Promise<void>((done) => setTimeout(done, 320));
}

export async function listen(level: (n: number) => void = () => {}, lang: string = tongue()): Promise<Said> {
  wakeEar();
  try {
    ear = await openEar(ctx!, level, 2200);
  } catch {
    return { why: 'mic' };
  }
  const got = await ear.heard;
  ear = null;
  if (!got) return { why: 'silent' };
  const r = await host.api('POST', `/siege/hear?for=verse&lang=${lang}`, await toWav(got)).catch(() => ({ status: 0, data: null }));
  if (r.status === 200) return r.data?.text ? { text: String(r.data.text) } : { why: 'silent' };
  return { why: r.status === 429 ? 'limit' : 'offline' };
}
/** The verse is said: do not wait for quiet. */
export const finish = () => ear?.finish();
export function deaf() {
  ear?.cancel();
  ear = null;
}
