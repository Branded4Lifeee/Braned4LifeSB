// A word film: the words of a verse acting out what they say, drawn for one
// moment at a time over the picture its scene makes (scenes.ts).
import { clamp, font, Glow, H, mix, out, place, rnd, smooth, W, type Ctx, type FilmData, type Placed } from './kit';
import { SCENES } from './scenes';

const CREAM = '#f4e6c8';
const GOLD = '#f0bf62';
/** How long a line stays after its last word. */
const STAYS: Record<string, number> = { hush: 3.2, burn: 1.5, tear: 1.6, shatter: 1.3, soar: 1.4, stand: 2 };

interface Shown {
  fx: string;
  words: Placed[];
  to: number;
  /** The moment inside it, or its last word. */
  cue: number;
}
/** Where a letter is in its word, from the middle. */
const c0 = (w: Placed, j: number) => w.letters[j].x;
export interface Film {
  end: number;
  draw(x: Ctx, t: number, calm: boolean): void;
}

export function film(data: FilmData, x: Ctx): Film {
  const lines: Shown[] = data.lines.map((l, n) => {
    const words = place(x, l, SCENES[data.id].middle);
    const next = data.lines[n + 1]?.at ?? data.end;
    const cue = data.cues.find((c) => c >= l.at - 0.1 && c <= l.to + 0.1) ?? words[words.length - 1].start;
    const last = n === data.lines.length - 1;
    return { fx: l.fx, words, cue, to: last ? data.end - 0.7 : Math.min(l.to + (STAYS[l.fx] ?? 0.9), next - 0.1) };
  });
  const scene = SCENES[data.id];
  const glow = new Glow();
  let shining = false;

  /** Text, and its own light around it. */
  function write(s: string, X: number, Y: number, size: number, a: number, colour: string, weight: number, shine: number, turn = 0, squash = 1) {
    if (a <= 0.004) return;
    // The light of the words is drawn first, and lies behind them.
    const [g, k, alpha] = shining ? [glow.g, 1 / 8, a * shine] : [x, 1, a];
    if (alpha > 0.004) {
      g.save();
      g.globalAlpha = Math.min(1, alpha);
      g.scale(k, k);
      g.translate(X, Y);
      if (turn) g.rotate(turn);
      if (squash !== 1) g.scale(1, squash);
      if (!shining && (colour === CREAM || colour === GOLD)) {
        // Keeps the words clear of whatever is bright behind them.
        g.shadowColor = 'rgba(0,0,0,.6)';
        g.shadowBlur = 16 * (g.getTransform().a || 1);
      }
      g.font = font(size, weight);
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillStyle = colour;
      g.fillText(s, 0, 0);
      g.restore();
    }
  }

  function word(w: Placed, l: Shown, t: number, calm: boolean) {
    const d = t - w.start + 0.06;
    if (d < 0) return;
    const gone = smooth((t - l.to) / 0.6);
    if (gone >= 1) return;
    const inn = out(d / 0.7);
    const after = t - l.cue;
    const colour = scene.ink?.(w, t, data) ?? (w.big === 2 ? GOLD : CREAM);
    const shine = scene.ink && colour !== CREAM && colour !== GOLD ? 0 : w.big === 2 ? 0.9 : w.big ? 0.5 : 0.25;
    const put = (X = 0, Y = 0, k = 1, a = 1, turn = 0, squash = 1) => write(w.text, w.x + X, w.y + Y, w.size * k, a * (1 - gone), colour, w.weight, shine, turn, squash);
    /** Each letter by itself: where it is moved, how large, how clear, how far it is turned. */
    const spell = (each: (n: number, seed: number) => [number, number, number, number, number]) =>
      w.letters.forEach((c, j) => {
        const [X, Y, k, a, turn] = each(j, w.i * 17 + j + 1);
        write(c.c, w.x + c.x + X, w.y + Y, w.size * k, a * (1 - gone), colour, w.weight, shine, turn);
      });
    const grow = w.big === 2 ? mix(1.3, 1, out(d / 2)) * (1 + d * 0.01) : 1;
    if (calm) return put(0, 0, 1, smooth(d / 0.5));

    switch (l.fx) {
      case 'fade':
        return put(0, 0, 1 + d * 0.004, smooth(d / 0.5));
      case 'drift':
        return put((1 - inn) * -130 + gone * 160, Math.sin(t * 1.3 - w.x * 0.006) * 12, grow, inn);
      case 'float':
        return put(0, Math.sin(t * 1.1 + w.x * 0.005) * (w.big ? 22 : 14) + (1 - inn) * 60, grow, inn, Math.sin(t * 0.9 + w.x * 0.004) * 0.025);
      case 'fall': {
        const p = clamp(d / 0.45);
        return put(0, -(1 - p * p) * 520 + Math.max(0, Math.sin((d - 0.45) * 16)) * -14 * Math.exp(-(d - 0.45) * 7) * (p >= 1 ? 1 : 0) + gone * 180, 1, clamp(d / 0.18));
      }
      case 'drown': {
        // The line goes down together; what was said first is dimmest.
        const deep = smooth((d - 0.6) / 4.5);
        return put(Math.sin(t * 1.2 + w.i) * 8 * deep, smooth((t - l.words[0].start) / 7) * 120 + gone * 120, 1, inn * (1 - deep * 0.5));
      }
      case 'break': {
        if (!w.big) return put(0, (1 - inn) * 24, 1, inn);
        const q = smooth((d - 0.5) / 3.4);
        return spell((_, s) => [(rnd(s) - 0.5) * 420 * q, (rnd(s + 5) - 0.5) * 300 * q + q * q * 60, 1, inn * (1 - q * 0.45), (rnd(s + 7) - 0.5) * 2.2 * q]);
      }
      case 'shatter': {
        if (after < 0 || !w.big) return put(after > 0 ? (rnd(Math.floor(t * 30) + w.i) - 0.5) * 10 * Math.exp(-after) : 0, (1 - inn) * 30, grow, inn);
        const f = Math.max(0, after - 0.05);
        return spell((_, s) => [(rnd(s) - 0.5) * 900 * out(f / 1.6), -260 * rnd(s + 3) * Math.min(f, 0.7) + 620 * f * f * (0.5 + rnd(s + 1)), 1, inn * (1 - clamp((f - 1.3) / 0.9)), (rnd(s + 7) - 0.5) * 5 * f]);
      }
      case 'gale':
        return spell((j, s) => {
          const e = out((d - j * 0.035) / 0.6);
          return [(1 - e) * 900 + Math.sin(t * 9 + s) * 5 - gone * (500 + 700 * rnd(s)), (1 - e) * (rnd(s) - 0.5) * 380 + Math.sin(t * 7 + s * 2) * 4 + gone * (rnd(s + 2) - 0.5) * 300, 1, clamp((d - j * 0.035) / 0.2), -0.06 - (1 - e) * 1.5 * (rnd(s + 4) - 0.2)];
        });
      case 'part': {
        const q = smooth((after + 0.1) / 1.5) * 1;
        const side = w.x < W / 2 - 4 ? -1 : 1;
        if (w.big === 2) return spell((j) => [(j < w.letters.length / 2 ? -1 : 1) * q * 62 - (c0(w, j) * q * 0.14), 0, 1 - q * 0.14, inn, 0]);
        return put(side * q * 46, (1 - inn) * 24, 1, inn);
      }
      case 'burn': {
        const heat = 0.86 + 0.14 * Math.sin(t * 13 + w.i) * Math.sin(t * 7.3);
        return put((rnd(Math.floor(t * 24) + w.i) - 0.5) * w.big * 3, (1 - inn) * 40, w.big ? mix(0.7, 1, out(d / 0.9)) * (1 + d * 0.012) : 1, inn * (w.big ? heat : 1));
      }
      case 'march': {
        const s = clamp(d / 0.16);
        return put(0, -Math.abs(Math.sin((t * Math.PI) / 0.62)) * (w.big ? 9 : 5), mix(1.5, 1, s * s), s);
      }
      case 'hush':
        return spell((j) => [(w.x - W / 2) * 0.32 + (j - (w.letters.length - 1) / 2) * 8, 0, 0.94, smooth((d - j * 0.12) / 1.1) * 0.9, 0]);
      case 'gather': {
        const e = w.big ? smooth(d / 1.5) : inn;
        return spell((_, s) => [(rnd(s) - 0.5) * 1000 * (1 - e), (rnd(s + 5) - 0.5) * 1300 * (1 - e), 1, clamp(d / 0.3), (rnd(s + 7) - 0.5) * 7 * (1 - e)]);
      }
      case 'stand': {
        const e = out(d / 0.9);
        return put(0, 0, grow, clamp(d / 0.2), 0, Math.max(0.02, e));
      }
      case 'soar':
        return put(0, (1 - inn) * 260 - d * (18 + w.big * 12) - gone * 420, grow * (1 + d * 0.014), inn);
      case 'dark':
        return put(0, (1 - inn) * 20, grow, inn * (w.big === 2 ? 1 - smooth((d - 0.9) / 2) * 0.65 : 1 - smooth((after - 0.2) / 2.5) * 0.4));
      case 'roll': {
        if (w.big < 2) return put((1 - inn) * 60, 0, 1, inn);
        const p = smooth(d / 2.2);
        return spell(() => [(1 - p) * 760, 0, 1, clamp(d / 0.3), (1 - p) * 7]);
      }
      case 'away': {
        const q = smooth((d - 0.9) / 1.7);
        return w.big ? spell((_, s) => [q * (120 + 260 * rnd(s)), -q * (80 + 260 * rnd(s + 1)), 1 - q * 0.3, inn * (1 - q), q * (rnd(s + 2) - 0.5) * 2]) : put(0, (1 - inn) * 20, 1, inn);
      }
      default:
        return put(0, (1 - inn) * 34 - gone * 40, grow, inn);
    }
  }

  function tear(l: Shown, t: number, calm: boolean) {
    // Written once whole, then once for each side of the rip.
    const f = t - l.cue + 0.05;
    if (f < 0 || calm) return l.words.forEach((w) => word(w, l, t, calm));
    const down = clamp(f / 1.1) * H;
    for (const side of [-1, 1]) {
      x.save();
      x.beginPath();
      x.moveTo(W / 2 + side * W, 0);
      x.lineTo(W / 2, 0);
      for (let y = 0; y <= down; y += 60) x.lineTo(W / 2 + (rnd(y) - 0.5) * 34, y);
      x.lineTo(W / 2, down);
      x.lineTo(W / 2, H);
      x.lineTo(W / 2 + side * W, H);
      x.clip();
      const open = smooth(f / 2.2);
      x.translate(side * open * 105, 0);
      x.rotate(side * open * 0.035);
      l.words.forEach((w) => word(w, l, t, calm));
      x.restore();
    }
  }

  return {
    end: data.end,
    draw(c, t, calm) {
      x = c;
      glow.clear();
      x.save();
      x.fillStyle = '#050403';
      x.fillRect(0, 0, W, H);
      const quake = calm ? 0 : (scene.shake?.(t, data.cues) ?? 0);
      if (quake > 0.01) x.translate((rnd(Math.floor(t * 40)) - 0.5) * 60 * quake, (rnd(Math.floor(t * 40) + 9) - 0.5) * 60 * quake);
      scene.under(x, t, data, calm);
      const shown = lines.filter((l) => t >= l.words[0].start - 0.1 && t <= l.to + 0.7);
      shining = true;
      for (const l of shown) if (l.fx !== 'tear') l.words.forEach((w) => word(w, l, t, calm));
      shining = false;
      glow.lay(x, 0.75);
      for (const l of shown) {
        if (l.fx === 'tear') tear(l, t, calm);
        else l.words.forEach((w) => word(w, l, t, calm));
      }
      x.restore();
      if (!calm) scene.over?.(x, t, data);
      const z = Math.max(smooth((t - data.end + 1.4) / 1.3), 1 - smooth(t / 0.8));
      if (z > 0) {
        x.save();
        x.globalAlpha = z;
        x.fillStyle = '#000';
        x.fillRect(0, 0, W, H);
        x.restore();
      }
    },
  };
}
