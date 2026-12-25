// Cuts what the microphone hears into stretches of speech for Siege's ears:
// long quiet is dropped, and a stretch ends at a pause, never in a word if it
// can be helped, before the half minute the ears can hold.
export const RATE = 16_000;
const STEP = RATE / 10;

export class Stretches {
  private rest = new Float32Array(0);
  private kept: Float32Array[] = [];
  private loud: number[] = [];
  private quiet = 0;
  private spoke = 0;
  private lately: number[] = [];
  /** Tenths of a second heard so far, and when the stretch now kept began. */
  private clock = 0;
  private began = 0;

  /** [done] is also told where in the sound the stretch began and ended, in seconds, and whether it ended at a pause. */
  constructor(private done: (sound: Float32Array, from: number, to: number, paused: boolean) => void, private o: { good: number; most: number; soft?: boolean } = { good: 16, most: 28 }) {}

  hear(sound: Float32Array): number {
    const all = new Float32Array(this.rest.length + sound.length);
    all.set(this.rest);
    all.set(sound, this.rest.length);
    let at = 0;
    let level = 0;
    for (; at + STEP <= all.length; at += STEP) level = this.step(all.slice(at, at + STEP));
    this.rest = all.slice(at);
    return level;
  }

  private step(s: Float32Array): number {
    let sum = 0;
    for (const x of s) sum += x * x;
    const level = Math.sqrt(sum / s.length);
    this.lately.push(level);
    if (this.lately.length > 100) this.lately.shift();
    // The room's own noise, from the quietest moments of the last ten seconds.
    const room = [...this.lately].sort((a, b) => a - b)[Math.floor(this.lately.length / 10)];
    const speech = level > Math.max(0.0025, Math.min(0.02, room * 2.2));
    this.quiet = speech ? 0 : this.quiet + 1;
    if (speech) this.spoke++;
    // A little quiet stays, so words do not run together.
    if (this.quiet <= 5) {
      this.kept.push(s);
      this.loud.push(level);
    }
    if (speech && this.spoke === 1) this.began = this.clock;
    this.clock++;
    const seconds = this.kept.length / 10;
    if (this.o.soft && seconds >= this.o.most) this.part();
    else if (seconds >= this.o.most || (seconds >= this.o.good && this.quiet >= 3) || (seconds >= 4 && this.quiet >= 20)) this.end();
    return level;
  }

  /** Ends in the quietest moment of the last two and a half seconds, not in the middle of a word; what follows it waits for the next stretch. */
  private part() {
    const from = this.kept.length - 25;
    let at = from;
    for (let i = from; i < this.kept.length; i++) if (this.loud[i] <= this.loud[at]) at = i;
    const kept = this.kept.splice(at + 1);
    const loud = this.loud.splice(at + 1);
    this.end(false);
    this.kept = kept;
    this.loud = loud;
    this.spoke = kept.length;
    this.began = this.clock - kept.length;
  }

  /** Gives what is left, such as when the sermon is over. */
  end(paused = true) {
    if (this.spoke >= 5) {
      const out = new Float32Array(this.kept.length * STEP);
      this.kept.forEach((s, i) => out.set(s, i * STEP));
      // A voice from the back of the church is made as loud as one near by.
      let top = 0;
      for (const x of out) top = Math.max(top, Math.abs(x));
      if (top > 0.001 && top < 0.5) for (let i = 0; i < out.length; i++) out[i] *= Math.min(12, 0.5 / top);
      this.done(out, this.began / 10, this.clock / 10, paused);
    }
    this.kept = [];
    this.loud = [];
    this.spoke = 0;
  }
}

/** Any microphone's rate down to 16,000 a second, each new moment the mean of those it covers. */
export function slower(rate: number): (s: Float32Array) => Float32Array {
  if (rate === RATE) return (s) => s;
  const ratio = rate / RATE;
  let pos = 0;
  let sum = 0;
  let n = 0;
  return (s) => {
    const out: number[] = [];
    for (const x of s) {
      sum += x;
      n++;
      if (++pos >= ratio) {
        pos -= ratio;
        out.push(sum / n);
        sum = n = 0;
      }
    }
    return Float32Array.from(out);
  };
}
