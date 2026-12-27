// Voices stacked until they sound like a crowd (pages/Roar.svelte).
import { wav } from '../lib/siege/voice/sound';

/** Every recording several times over, a little apart in time, height and place, in a large room. */
export async function crowd(files: Blob[]): Promise<Blob> {
  const rate = 32_000, ear = new OfflineAudioContext(1, 1, rate);
  const got: AudioBuffer[] = [];
  for (const f of files) try { got.push(await ear.decodeAudioData(await f.arrayBuffer())); } catch { /* one that will not open is left out */ }
  if (!got.length) throw new Error();
  const long = Math.min(30, Math.max(...got.map((b) => b.duration))) + 3;
  const out = new OfflineAudioContext(2, Math.ceil(long * rate), rate);
  const room = out.createConvolver(), tail = out.createBuffer(2, rate * 2.6, rate);
  for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.6; }
  room.buffer = tail;
  const all = out.createGain(), wet = out.createGain(), dry = out.createGain();
  // Fewer people, more copies; enough people need none.
  const copies = Math.max(1, Math.min(14, Math.round(70 / got.length)));
  all.connect(dry); all.connect(room); room.connect(wet); dry.connect(out.destination); wet.connect(out.destination);
  dry.gain.value = 0.7; wet.gain.value = 0.35;
  for (const b of got) {
    const a = b.getChannelData(0);
    let top = 0.02, from = 0;
    for (let i = 0; i < a.length; i++) top = Math.max(top, Math.abs(a[i]));
    while (from < a.length && Math.abs(a[from]) < top * 0.12) from++;
    const begins = Math.max(0, from / rate - 0.1);
    for (let k = 0; k < copies; k++) {
      const v = out.createBufferSource(), g = out.createGain(), p = out.createStereoPanner(), far = out.createBiquadFilter(), back = k / copies;
      v.buffer = b; v.playbackRate.value = k ? 0.94 + Math.random() * 0.12 : 1;
      g.gain.value = ((k ? 0.55 - back * 0.3 : 0.9) / top) * 0.5; p.pan.value = k ? Math.random() * 2 - 1 : (Math.random() - 0.5) * 0.8;
      far.type = 'lowpass'; far.frequency.value = 9000 - back * 6000;
      v.connect(far); far.connect(g); g.connect(p); p.connect(all);
      v.start(k ? Math.random() * (0.05 + back * 0.16) : 0, begins);
    }
  }
  const mixed = await out.startRendering(), l = mixed.getChannelData(0), r = mixed.getChannelData(1), one = new Float32Array(l.length * 2);
  let top = 0.01;
  for (let i = 0; i < l.length; i++) { one[i * 2] = l[i]; one[i * 2 + 1] = r[i]; top = Math.max(top, Math.abs(l[i]), Math.abs(r[i])); }
  return wav(one.map((v) => Math.tanh((v / top) * 1.6) * 0.92), rate, 2);
}
