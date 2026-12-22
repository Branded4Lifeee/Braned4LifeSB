// Plays the loops and single sounds in public/sounds (made by
// tool/sounds/make_sounds.py), each loop fading to the level asked for.
import { at } from '../base';
import { LEAD, LOOPS, type Levels } from './scenes';

let ctx: AudioContext | null = null;
let out: GainNode;
const files = new Map<string, Promise<AudioBuffer | null>>();
const beds = new Map<string, { gain: GainNode; source: AudioBufferSourceNode | null; level: number; stop: ReturnType<typeof setTimeout> | 0 }>();
let once: AudioBufferSourceNode[] = [];

/** Call this in the tap that starts the sound: browsers allow it only then. */
export function wake() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.connect(ctx.destination);
    }
    if (ctx.state !== 'running') void ctx.resume();
  } catch {
    // No sound of this kind here; the reading goes on without it.
  }
}

function load(name: string): Promise<AudioBuffer | null> {
  let file = files.get(name);
  if (!file) {
    file = fetch(at(`sounds/${name}.mp3`))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then((b) => ctx!.decodeAudioData(b))
      .catch(() => {
        files.delete(name);
        return null;
      });
    files.set(name, file);
  }
  return file;
}

function glide(gain: GainNode, to: number, seconds: number) {
  const now = ctx!.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setTargetAtTime(to, now, seconds / 3);
}

let wanted: Levels = {};
let music: Levels = {};

/** Fades to exactly these loops, letting any others but the music die away. */
export function setBeds(levels: Levels, seconds = 2.4) {
  wanted = levels;
  blend(seconds);
}

/** Music that plays on by itself, under whatever else is heard; null ends it. */
export function setMusic(name: string | null, level = 0) {
  music = name ? { [name]: level } : {};
  blend(1.2);
}

function blend(seconds: number) {
  if (!ctx) return;
  const levels = { ...wanted, ...music };
  for (const name of new Set([...beds.keys(), ...Object.keys(levels)])) {
    const level = levels[name] ?? 0;
    let bed = beds.get(name);
    if (!bed) {
      if (!level) continue;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(out);
      const made = { gain, source: null as AudioBufferSourceNode | null, level: 0, stop: 0 as ReturnType<typeof setTimeout> | 0 };
      bed = made;
      beds.set(name, made);
      void load(name).then((buffer) => {
        if (!ctx || beds.get(name) !== made) return;
        if (!buffer) return void beds.delete(name);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.loopStart = LEAD;
        source.loopEnd = LEAD + LOOPS[name];
        source.connect(made.gain);
        source.start(0, LEAD);
        made.source = source;
        glide(made.gain, made.level, 2.4);
      });
    }
    if (bed.level === level) continue;
    bed.level = level;
    if (bed.source) glide(bed.gain, level, seconds);
    clearTimeout(bed.stop);
    bed.stop = 0;
    if (!level) {
      const gone = bed;
      bed.stop = setTimeout(() => {
        gone.source?.stop();
        gone.gain.disconnect();
        if (beds.get(name) === gone) beds.delete(name);
      }, seconds * 2000 + 200);
    }
  }
}

/** Plays a sound through, now. */
export async function playOnce(name: string, level: number, ended?: () => void) {
  const buffer = ctx && (await load(name));
  if (!ctx || !buffer) return void ended?.();
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = level;
  source.buffer = buffer;
  source.connect(gain).connect(out);
  source.onended = () => {
    once = once.filter((s) => s !== source);
    gain.disconnect();
    ended?.();
  };
  once.push(source);
  source.start();
}

/** Has sounds ready before they are wanted. */
export function ready(names: Iterable<string>) {
  if (ctx) for (const name of names) void load(name);
}

/** Fades everything out. */
export function hushSounds(seconds = 0.6) {
  setBeds({}, seconds);
  for (const s of once) s.stop();
}
