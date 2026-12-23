// The pictures under the word films. Each depends only on the time and on the
// moments marked in tool/sight/films.txt (`cues`).
import { clamp, dust, embers, flash, gusts, H, light, mix, out, rainfall, rays, rnd, sky, smooth, stars, W, water, type Ctx, type FilmData, type Placed } from './kit';

export interface Scene {
  /** Where the middle of the words is, if not in the middle of the screen. */
  middle?: number;
  under(x: Ctx, t: number, f: FilmData, calm: boolean): void;
  over?(x: Ctx, t: number, f: FilmData): void;
  shake?(t: number, cues: number[]): number;
  /** The colour of a word, where the ground is not dark. */
  ink?(w: Placed, t: number, f: FilmData): string | undefined;
}
/** Rises over [take] seconds from [at], and is held. */
const from = (t: number, at: number, take = 1) => smooth((t - at) / take);
/** Strikes at [at] and dies away. */
const blow = (t: number, at: number, last = 1) => (t < at ? 0 : Math.exp((at - t) / last));
const between = (t: number, a: number, b: number, edge = 0.8) => from(t, a, edge) * (1 - from(t, b, edge));

/** A body of water with its surface at [y]. */
function sea(x: Ctx, t: number, y: number, rough: number, top: string, deep: string, a = 1, left = 0, right = W) {
  if (y > H + 60) return;
  x.save();
  x.globalAlpha = a;
  x.beginPath();
  x.moveTo(left, H + 5);
  for (let X = left; X <= right; X += 20) x.lineTo(X, y + Math.sin(X * 0.007 + t * 0.9) * 26 * rough + Math.sin(X * 0.019 - t * 1.4) * 11 * rough);
  x.lineTo(right, H + 5);
  x.closePath();
  const g = x.createLinearGradient(0, y - 30, 0, Math.max(y + 500, H));
  g.addColorStop(0, top);
  g.addColorStop(0.12, deep);
  g.addColorStop(1, '#020406');
  x.fillStyle = g;
  x.fill();
  x.restore();
}
/** A line of hills, or of a crowd, along [y]. */
function ridge(x: Ctx, y: number, high: number, colour: string, seed: number, a = 1) {
  x.save();
  x.globalAlpha = a;
  x.fillStyle = colour;
  x.beginPath();
  x.moveTo(-60, H + 60);
  for (let X = -60; X <= W + 60; X += 20) x.lineTo(X, y - high * (0.5 + 0.35 * Math.sin(X * 0.0045 + seed) + 0.2 * Math.sin(X * 0.013 + seed * 3) + 0.05 * Math.sin(X * 0.05 + seed)));
  x.lineTo(W + 60, H + 60);
  x.fill();
  x.restore();
}
const start = (f: FilmData, n: number) => f.lines[n - 1].at;

export const SCENES: Record<string, Scene> = {
  light: {
    under(x, t, f) {
      const [born, parted] = f.cues;
      if (t < born) {
        const dark = start(f, 2) + 3.4;
        light(x, 0.34 * smooth((t - 1) / 4) * (1 - from(t, dark, 1.2)), 540, 1000, 840);
        dust(x, t, 0.75 * (1 - from(t, dark, 1.2)) + 0.18);
        water(x, t, between(t, start(f, 3) - 1, start(f, 4) - 0.6, 1.4) * 0.8, 1290, 'rgb(150,185,205)');
        const p = from(t, start(f, 5) + 0.6, born - start(f, 5) - 0.6);
        if (p > 0) {
          light(x, p, 540, 960, mix(6, 190, p ** 3) * (1 + 0.05 * Math.sin(t * 21)));
          x.save();
          x.globalAlpha = p * 0.8;
          x.fillStyle = '#ffe2a6';
          x.fillRect(540 - 760 * p * p, 959, 1520 * p * p, 2);
          x.restore();
        }
        return;
      }
      const d = t - born;
      const night = from(t, parted, 1.8);
      const dawn = from(t, start(f, 9) - 0.7, 2.2);
      x.save();
      x.beginPath();
      x.arc(540, 960, out(d / 0.75) * 2300, 0, 7);
      x.clip();
      const g = x.createRadialGradient(540, 960, 0, 540, 960, 1300);
      g.addColorStop(0, '#fffdf6');
      g.addColorStop(0.45, '#f6ecd6');
      g.addColorStop(1, '#e8c88a');
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * 6.283 + t * 0.02 * (i % 2 ? 1 : -1) + rnd(i);
        const w = 0.02 + 0.05 * rnd(i + 3);
        x.globalAlpha = (0.1 + 0.16 * rnd(i + 8)) * (1 - night * 0.4) * (1 - dawn);
        x.fillStyle = i % 3 ? '#fff8e4' : '#e7b65c';
        x.beginPath();
        x.moveTo(540, 960);
        x.lineTo(540 + 2200 * Math.cos(a - w), 960 + 2200 * Math.sin(a - w));
        x.lineTo(540 + 2200 * Math.cos(a + w), 960 + 2200 * Math.sin(a + w));
        x.fill();
      }
      x.restore();
      if (night > 0) {
        const y = mix(H + 80, 968, night);
        sea(x, t, y, 0.6 * night, '#1b2030', '#0b0d15');
        x.save();
        x.beginPath();
        x.rect(0, y + 40, W, H);
        x.clip();
        x.translate(0, 1050);
        stars(x, t, night, 860);
        x.restore();
      }
      if (dawn > 0) {
        sky(x, [[0, '#0d1122'], [0.38, '#3a2a45'], [0.62, '#b25f3c'], [0.74, '#f0b35a'], [0.76, '#1a1110'], [1, '#070504']], dawn);
        x.save();
        x.beginPath();
        x.rect(0, 0, W, H * 0.752);
        x.clip();
        stars(x, t, dawn * (1 - from(t, start(f, 9), 6) * 0.7), 700);
        light(x, dawn, 540, H * 0.75, mix(200, 900, from(t, start(f, 9), 6)));
        x.restore();
      }
    },
    over: (x, t, f) => flash(x, t < f.cues[0] ? 0 : (1 - smooth((t - f.cues[0]) / 1.1)) * 0.95, '#fffdf4'),
    ink(w, t, f) {
      const n = f.lines.filter((l) => l.w[0][3] <= w.start + 0.001).length;
      if (n === 6 && w.big === 2) return '#9a5a10';
      if (n === 7 || n === 8) return w.y > 1000 && t > f.cues[1] + 1 ? (w.big ? '#cfd8ee' : '#e8dcc2') : w.big ? '#8a4f0d' : '#2a1c0e';
      return undefined;
    },
  },

  flood: {
    under(x, t, f) {
      const [broken, opened, covered, recalled] = f.cues;
      const calmer = from(t, recalled - 0.5, 3);
      sky(x, [[0, '#0a0f14'], [0.6, '#121b22'], [1, '#05080b']], 1 - calmer);
      sky(x, [[0, '#1b2230'], [0.45, '#6d5a4e'], [0.66, '#d9a35c'], [0.7, '#2a3a42'], [1, '#0a1014']], calmer);
      light(x, calmer * 0.45, 540, H * 0.68, 760);
      const hills = 1 - from(t, start(f, 5) + 2.5, covered - start(f, 5) - 1);
      ridge(x, mix(1720, 1260, hills), 420, '#0b1013', 2, 1 - calmer);
      // The deep breaks open first, and then the water only rises.
      for (let i = 0; i < 7; i++) {
        const a = blow(t, broken + i * 0.18, 1.6);
        if (a < 0.02) continue;
        x.save();
        x.globalAlpha = a * 0.75;
        const X = 90 + i * 150;
        const up = out((t - broken - i * 0.18) / 0.9) * (700 + rnd(i) * 700);
        const g = x.createLinearGradient(0, H, 0, H - up);
        g.addColorStop(0, '#9fc0cc');
        g.addColorStop(1, 'rgba(120,160,180,0)');
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(X - 26, H);
        x.quadraticCurveTo(X - 8, H - up * 0.6, X - 70 * rnd(i + 2), H - up);
        x.lineTo(X + 70 * rnd(i + 4), H - up);
        x.quadraticCurveTo(X + 8, H - up * 0.6, X + 26, H);
        x.fill();
        x.restore();
      }
      const level = mix(mix(H + 40, 1500, from(t, broken, 6)), 1230, from(t, start(f, 4) - 1, 4)) - 420 * from(t, start(f, 5), covered - start(f, 5) + 1) + 560 * from(t, recalled - 1, 5);
      sea(x, t, level, mix(1.5, 0.35, calmer), '#4e7180', '#16303b', 0.94);
      water(x, t, 0.4 + 0.3 * calmer, level + 30, calmer > 0.5 ? 'rgb(240,200,130)' : 'rgb(140,180,200)', 1.4);
      rainfall(x, t, from(t, opened, 0.6) * (1 - from(t, start(f, 6) - 0.6, 0.8)) * mix(1, 0.6, from(t, start(f, 5), 2)));
    },
    shake: (t, [broken]) => blow(t, broken, 0.7) * 0.5,
    over: (x, t, f) => flash(x, blow(t, start(f, 5) - 1.2, 0.12) * 0.35 + blow(t, start(f, 5) - 0.95, 0.1) * 0.25, '#cfe0ea'),
  },

  sea: {
    middle: 790,
    under(x, t, f) {
      const [parted, back] = f.cues;
      const morning = from(t, back - 1.4, 3);
      sky(x, [[0, '#070a12'], [0.5, '#14202c'], [1, '#04070a']]);
      sky(x, [[0, '#16203a'], [0.4, '#7d4c43'], [0.62, '#e2a357'], [0.66, '#20323a'], [1, '#081014']], morning);
      stars(x, t, 0.7 * (1 - morning), 900);
      light(x, morning * 0.55, 540, H * 0.66, 620);
      const open = from(t, parted - 0.1, 2.2) * (1 - from(t, back, 2.4));
      sea(x, t, mix(1130, 1250, morning), 1.2, '#456775', '#122a35', 1);
      if (open > 0.01) {
        // The way through: dry ground, far to near, and a wall on each side.
        const far = mix(4, 60, open);
        const near = mix(10, 560, open);
        const g = x.createLinearGradient(0, 1120, 0, H);
        g.addColorStop(0, '#e9c98a');
        g.addColorStop(0.25, '#8d6b3e');
        g.addColorStop(1, '#2b1d10');
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(540 - far, 1120);
        x.lineTo(540 + far, 1120);
        x.lineTo(540 + near, H);
        x.lineTo(540 - near, H);
        x.fill();
        for (const side of [-1, 1]) {
          x.save();
          x.beginPath();
          x.moveTo(540 + side * far, 1120 + 10);
          const high = 760 * open;
          for (let k = 0; k <= 12; k++) x.lineTo(540 + side * mix(far, 720, k / 12), 1120 - high * (0.12 + 0.88 * (k / 12) ** 0.8) + Math.sin(t * 2 + k * 1.3) * 14);
          x.lineTo(540 + side * 720, H);
          x.lineTo(540 + side * near, H);
          x.closePath();
          const w = x.createLinearGradient(540 + side * far, 0, 540 + side * 640, 0);
          w.addColorStop(0, '#7fb0bd');
          w.addColorStop(0.35, '#234b59');
          w.addColorStop(1, '#0a1c24');
          x.fillStyle = w;
          x.fill();
          x.clip();
          x.globalAlpha = 0.35;
          x.strokeStyle = '#bfe0e6';
          x.lineWidth = 2;
          for (let i = 0; i < 26; i++) {
            const X = 540 + side * mix(far, 700, rnd(i));
            const y0 = 400 + ((t * (120 + 200 * rnd(i + 2)) + rnd(i + 5) * 1500) % 1500);
            x.beginPath();
            x.moveTo(X, y0);
            x.lineTo(X + side * 6, y0 + 130);
            x.stroke();
          }
          x.restore();
        }
        light(x, open * 0.6, 540, 1110, 420);
      } else water(x, t, 0.6, 1160, 'rgb(150,190,205)', 1.8);
      gusts(x, t, between(t, start(f, 2), parted + 0.6, 1.2) * 0.9);
    },
    shake: (t, [parted, back]) => blow(t, parted, 0.6) * 0.3 + blow(t, back + 0.4, 0.8) * 0.3,
  },

  wall: {
    under(x, t, f) {
      const [horns, shout, fell] = f.cues;
      const day = from(t, 0.5, 9);
      sky(x, [[0, '#141525'], [0.45, '#5b3a3a'], [0.72, '#d18b4a'], [0.8, '#3a2417'], [1, '#0e0805']], 0.35 + 0.6 * day);
      light(x, 0.5 * day + 0.5 * from(t, fell + 1, 2), 540, 1400, 1000);
      const down = Math.max(0, t - fell);
      const tremble = between(t, shout, fell, 0.4) * 5;
      for (let row = 0; row < 13; row++)
        for (let col = -1; col < 9; col++) {
          const s = row * 31 + col * 7 + 3;
          const wide = 150;
          const wait = rnd(s) * 0.5 + (12 - row) * 0.025;
          const f0 = Math.max(0, down - wait);
          const X = col * wide + (row % 2 ? 75 : 0) + (rnd(s + 2) - 0.5) * 520 * f0 + (rnd(Math.floor(t * 30) + s) - 0.5) * tremble;
          const y = 560 + row * 96 + 760 * f0 * f0 + (rnd(Math.floor(t * 30) + s + 5) - 0.5) * tremble;
          if (y > H + 100) continue;
          const k = 0.75 + 0.5 * rnd(s + 9);
          x.save();
          x.translate(X + wide / 2, y + 48);
          x.rotate((rnd(s + 4) - 0.5) * 3 * f0);
          x.fillStyle = `rgb(${66 * k},${47 * k},${32 * k})`;
          x.fillRect(-wide / 2 + 2, -46, wide - 4, 92);
          x.fillStyle = `rgba(255,205,140,${0.05 + 0.08 * rnd(s + 6)})`;
          x.fillRect(-wide / 2 + 2, -46, wide - 4, 7);
          x.restore();
        }
      if (down > 0) {
        for (let i = 0; i < 26; i++) {
          x.save();
          const grow = out(down / 3);
          x.globalAlpha = 0.4 * (1 - from(t, fell + 3.5, 3)) * Math.min(1, down * 3);
          const r = 200 + 520 * grow * rnd(i + 2);
          const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
          g.addColorStop(0, 'rgba(178,140,98,.55)');
          g.addColorStop(1, 'rgba(120,90,60,0)');
          x.translate(rnd(i) * W, 1650 - 700 * grow * rnd(i + 5));
          x.fillStyle = g;
          x.fillRect(-r, -r, r * 2, r * 2);
          x.restore();
        }
      }
      // The words stand before the stones.
      flash(x, 0.42 * (1 - from(t, fell, 1)), '#0a0604');
      for (const at of [horns, shout])
        for (let i = 0; i < 4; i++) {
          const d = t - at - i * 0.22;
          if (d < 0 || d > 2.2) continue;
          x.save();
          x.globalAlpha = (1 - d / 2.2) * 0.5;
          x.strokeStyle = '#f0bf62';
          x.lineWidth = 5;
          x.beginPath();
          x.arc(540, 960, 120 + out(d / 2.2) * 1100, 0, 7);
          x.stroke();
          x.restore();
        }
    },
    shake: (t, [, shout, fell]) => blow(t, fell, 1) * 0.75 + (t > shout ? blow(t, shout, 1.5) * 0.14 : 0),
  },

  whisper: {
    under(x, t, f) {
      const [gale, quake, fire, still] = f.cues;
      const all = 1 - from(t, start(f, 7) + 0.4, 1.2);
      sky(x, [[0, '#0c1016'], [0.6, '#1c2128'], [1, '#07080a']], all);
      ridge(x, 1560, 620, '#14161a', 5, all);
      ridge(x, 1780, 420, '#0b0c0f', 9, all);
      gusts(x, t, between(t, start(f, 2), start(f, 3), 1) * 1.1);
      const cracked = clamp((t - quake) / 0.7) * (1 - from(t, start(f, 5), 0.8));
      if (cracked > 0) {
        x.save();
        x.strokeStyle = '#ffb765';
        x.globalAlpha = 0.85 * cracked;
        for (let i = 0; i < 6; i++) {
          x.lineWidth = 9 - i;
          x.beginPath();
          let X = 160 + i * 150;
          x.moveTo(X, H);
          for (let k = 1; k <= 10 * cracked; k++) x.lineTo((X += (rnd(i * 20 + k) - 0.5) * 130), H - k * (60 + 50 * rnd(i)));
          x.stroke();
        }
        x.restore();
      }
      embers(x, t, between(t, fire - 0.5, start(f, 7), 0.7));
      // One small light, once everything has gone.
      const last = from(t, still - 1.5, 3);
      light(x, last * (0.5 + 0.06 * Math.sin(t * 2)), 540, 1330, 150 + 40 * last);
    },
    shake: (t, [gale, quake]) => (t > gale ? blow(t, gale, 1.4) * 0.12 : 0) + (t > quake ? blow(t, quake, 1.5) * 0.7 : 0),
    over: (x, t, f) => flash(x, blow(t, f.cues[2], 0.18) * 0.5, '#ffb35c'),
  },

  bones: {
    middle: 790,
    under(x, t, f) {
      const [shaking, breath, lived] = f.cues;
      const life = from(t, lived - 0.2, 2.5);
      sky(x, [[0, '#1a1512'], [0.5, '#3a2c20'], [0.72, '#6d5238'], [0.74, '#2a1f16'], [1, '#0c0806']], 0.9);
      sky(x, [[0, '#142033'], [0.45, '#8c5b48'], [0.7, '#f0b564'], [0.74, '#3b2415'], [1, '#120a06']], life);
      light(x, life * 0.65, 540, H * 0.75, 640);
      const up = from(t, shaking, 3.4);
      const standing = from(t, lived, 1.6);
      // Bones on the ground, which rise, and are people.
      for (let i = 0; i < 90; i++) {
        const deep = rnd(i + 3);
        const y0 = 1430 + deep * 470;
        const size = 0.5 + deep * 1.1;
        const man = i % 30;
        const X0 = rnd(i) * W;
        const X = mix(X0, 20 + man * 36, up * (i < 60 ? 1 : 0.2));
        const shake = between(t, shaking, breath, 0.5) * (rnd(Math.floor(t * 26) + i) - 0.5) * 16;
        x.save();
        x.globalAlpha = (0.85 - 0.3 * rnd(i + 8)) * (1 - standing * 0.75);
        x.translate(X + shake, mix(y0, 1470 + (i % 3) * 52 + deep * 30, up) + shake * 0.6);
        x.rotate(mix(rnd(i + 5) * 6.3, 1.57 + (rnd(i) - 0.5) * 0.3, up));
        x.fillStyle = '#d8c7a4';
        x.fillRect(-34 * size, -4 * size, 68 * size, 8 * size);
        for (const s of [-1, 1]) {
          x.beginPath();
          x.arc(s * 34 * size, -5 * size, 7 * size, 0, 7);
          x.arc(s * 34 * size, 5 * size, 7 * size, 0, 7);
          x.fill();
        }
        x.restore();
      }
      if (standing > 0)
        for (let r = 0; r < 4; r++)
          for (let i = 0; i < 16 + r * 2; i++) {
            const s = r * 40 + i;
            const k = 0.55 + r * 0.32;
            const X = ((i + 0.5 + (rnd(s) - 0.5) * 0.5) / (16 + r * 2)) * W;
            const y = 1440 + r * 130;
            const h = 150 * k * standing;
            x.save();
            x.fillStyle = `rgba(${28 - r * 6},${17 - r * 4},${10 - r * 2},${0.9 * standing})`;
            x.beginPath();
            x.arc(X, y - h - 15 * k, 15 * k, 0, 7);
            x.fill();
            x.beginPath();
            x.moveTo(X - 26 * k, y + 60);
            x.quadraticCurveTo(X - 28 * k, y - h * 0.9, X, y - h);
            x.quadraticCurveTo(X + 28 * k, y - h * 0.9, X + 26 * k, y + 60);
            x.fill();
            x.restore();
          }
      gusts(x, t, between(t, start(f, 7), lived + 1, 0.8) * 1.1, '240,214,170');
      dust(x, t, 0.4 + life * 0.5);
    },
    shake: (t, [shaking]) => blow(t, shaking, 1.2) * 0.3,
  },

  eagles: {
    under(x, t, f) {
      const [mount] = f.cues;
      const tired = between(t, start(f, 4) - 0.5, start(f, 5), 1.2);
      const up = from(t, mount - 0.4, 5);
      const rise = Math.max(0, t - mount + 0.4);
      sky(x, [[0, '#0a1020'], [0.6, '#24304a'], [0.85, '#7d5a50'], [1, '#2a1a14']]);
      sky(x, [[0, '#1c3560'], [0.4, '#3d4f74'], [0.62, '#7a6470'], [0.85, '#d2904f'], [1, '#8a5128']], up * 0.92);
      stars(x, t, 0.9 * (1 - up), 1100);
      ridge(x, 1660 + rise * 260, 520, '#1c2233', 3, 1 - tired * 0.3);
      ridge(x, 1850 + rise * 420, 460, '#0f1320', 7);
      flash(x, tired * 0.45, '#05060a');
      rays(x, t, up * 0.6, 540, 330);
      light(x, up * 0.7, 540, 330, 560);
      // Clouds going down past us.
      if (up > 0)
        for (let i = 0; i < 16; i++) {
          const z = 0.5 + rnd(i);
          const y = ((rnd(i + 4) * 2600 + rise * 420 * z) % 2700) - 380;
          x.save();
          x.globalAlpha = up * 0.13 * z;
          x.translate(rnd(i) * W, y);
          x.scale(2.3 * z, 0.62 * z);
          const g = x.createRadialGradient(0, 0, 0, 0, 0, 300);
          g.addColorStop(0, 'rgba(255,244,224,1)');
          g.addColorStop(1, 'rgba(255,240,215,0)');
          x.fillStyle = g;
          x.fillRect(-300, -300, 600, 600);
          x.restore();
        }
      // Wings, far off.
      for (let i = 0; i < 5; i++) {
        const a = from(t, mount + i * 0.35, 1);
        if (a <= 0) continue;
        const k = (0.5 + rnd(i) * 0.7) * mix(1.3, 0.8, up);
        const X = 540 + Math.sin(t * 0.35 + i * 2.1) * (260 + i * 45);
        const y = 1560 - rise * (70 + i * 14) + Math.cos(t * 0.5 + i) * 40;
        const beat = Math.sin(t * 2.2 + i * 1.4) * 26;
        x.save();
        x.globalAlpha = a * 0.85;
        x.translate(X, y);
        x.scale(k, k);
        x.strokeStyle = '#1a120c';
        x.lineWidth = 13;
        x.lineCap = 'round';
        x.beginPath();
        x.moveTo(-120, -beat);
        x.quadraticCurveTo(-50, -46 + beat * 0.4, 0, 0);
        x.quadraticCurveTo(50, -46 + beat * 0.4, 120, -beat);
        x.stroke();
        x.restore();
      }
    },
  },

  cross: {
    middle: 770,
    under(x, t, f) {
      const [dark, gone, rent, son] = f.cues;
      const day = 1 - from(t, dark - 0.3, 3);
      const black = from(t, gone, 1.2);
      const dawn = from(t, son - 1, 3);
      sky(x, [[0, '#2a1512'], [0.5, '#7a3524'], [0.74, '#c9753f'], [0.76, '#150b08'], [1, '#050302']], mix(0.28, 1, day) * (1 - black));
      light(x, day * 0.8, 540, 1400, 700);
      const seen = Math.max(1 - black, dawn * 0.9);
      sky(x, [[0, '#100c14'], [0.5, '#4a2d2a'], [0.75, '#d99a55'], [0.77, '#120a07'], [1, '#050302']], dawn);
      light(x, dawn, 540, 1420, 900);
      x.save();
      x.globalAlpha = seen;
      x.fillStyle = '#080403';
      for (const [X, k] of [[540, 1], [270, 0.68], [810, 0.68]]) {
        const y = 1500;
        x.fillRect(X - 9 * k, y - 330 * k, 18 * k, 340 * k);
        x.fillRect(X - 92 * k, y - 262 * k, 184 * k, 15 * k);
      }
      x.restore();
      ridge(x, 1560, 150, '#080403', 1.6, seen);
      // The veil, from the top to the bottom, and the light behind it.
      const cloth = between(t, start(f, 5) - 0.8, start(f, 6) - 0.2, 0.8);
      if (cloth > 0) {
        const f0 = Math.max(0, t - rent);
        const open = smooth(f0 / 2.2);
        const down = clamp(f0 / 1.1);
        light(x, cloth * down * 1.2, 540, 960 * down, 1100);
        x.save();
        x.globalAlpha = cloth;
        for (const side of [-1, 1]) {
          x.save();
          x.translate(540 + side * open * 105, 0);
          x.rotate(side * open * 0.035);
          for (let i = 0; i < 12; i++) {
            const a = i * 48;
            const g = x.createLinearGradient(side * a, 0, side * (a + 50), 0);
            g.addColorStop(0, '#2a0d1d');
            g.addColorStop(0.5, i % 3 === 0 ? '#28305c' : '#5a1a2b');
            g.addColorStop(1, '#1b0a15');
            x.fillStyle = g;
            x.fillRect(side > 0 ? a : -a - 49, -40, 49, H + 120);
          }
          x.restore();
        }
        x.restore();
      }
    },
    shake: (t, [, , rent]) => blow(t, rent, 0.9) * 0.4,
  },

  risen: {
    middle: 860,
    under(x, t, f) {
      const [quake, stone, risen] = f.cues;
      const dawn = from(t, 1, 14);
      const day = from(t, risen, 1.2);
      sky(x, [[0, '#0b0f1e'], [0.55, '#2b2a42'], [0.78, mix(0, 1, dawn) > 0.5 ? '#8c5a4c' : '#5a4148'], [0.82, '#17110f'], [1, '#060404']]);
      stars(x, t, 1 - dawn * 0.8, 1100);
      ridge(x, 1640, 520, '#15100e', 4);
      const rolled = smooth((t - stone + 1.2) / 3);
      const X = 540;
      const y = 1500;
      // The way in, the light inside it, and the round stone that goes aside.
      x.save();
      x.fillStyle = '#030202';
      x.beginPath();
      x.arc(X, y, 172, Math.PI, 0);
      x.lineTo(X + 172, y + 170);
      x.lineTo(X - 172, y + 170);
      x.fill();
      x.restore();
      light(x, rolled * (0.75 + day), X, y, mix(260, 1500, day));
      rays(x, t, rolled * 0.5 + day * 1.4, X, y, '#ffd58a');
      x.save();
      x.translate(X + rolled * 390, y + 6 + (rnd(Math.floor(t * 30)) - 0.5) * 12 * blow(t, quake, 1.4));
      x.rotate(rolled * 2.2);
      const g = x.createRadialGradient(-50, -60, 10, 0, 0, 205);
      g.addColorStop(0, '#6b5847');
      g.addColorStop(1, '#241a14');
      x.fillStyle = g;
      x.beginPath();
      x.arc(0, 0, 200, 0, 7);
      x.fill();
      x.strokeStyle = 'rgba(0,0,0,.35)';
      x.lineWidth = 6;
      for (let i = 0; i < 5; i++) {
        x.beginPath();
        x.moveTo((rnd(i) - 0.5) * 300, (rnd(i + 3) - 0.5) * 300);
        x.lineTo((rnd(i + 6) - 0.5) * 300, (rnd(i + 9) - 0.5) * 300);
        x.stroke();
      }
      x.restore();
      dust(x, t, 0.2 + day * 0.8);
    },
    shake: (t, [quake]) => blow(t, quake, 1.3) * 0.7,
    over: (x, t, f) => flash(x, blow(t, f.cues[2], 0.7) * 0.9),
  },

  new: {
    middle: 1000,
    ink: (w, t, f) => (w.start < start(f, 7) - 0.1 || t < f.cues[0] + 0.05 ? undefined : w.big === 2 ? '#8a4a08' : '#2e1c08'),
    under(x, t, f) {
      const [made] = f.cues;
      const old = 1 - from(t, start(f, 2) + 1, 4);
      const tears = between(t, start(f, 3), start(f, 5), 1);
      const day = from(t, made - 0.2, 1.6);
      sky(x, [[0, '#0b0e1c'], [0.7, '#1c1f36'], [1, '#07070c']]);
      stars(x, t, old, H);
      water(x, t, between(t, start(f, 2), f.lines[1].to, 1.2) * 0.7, 1420, 'rgb(150,180,210)');
      if (tears > 0) {
        x.save();
        for (let i = 0; i < 26; i++) {
          const y = ((t * (120 + 120 * rnd(i)) + rnd(i + 3) * 2100) % 2100) - 60;
          x.globalAlpha = tears * 0.55 * (1 - from(t, start(f, 4), 5));
          x.fillStyle = '#bcd3e6';
          x.beginPath();
          const X = rnd(i + 8) * W;
          x.moveTo(X, y - 26);
          x.quadraticCurveTo(X + 13, y, X, y + 8);
          x.quadraticCurveTo(X - 13, y, X, y - 26);
          x.fill();
        }
        x.restore();
      }
      const near = from(t, start(f, 6), made - start(f, 6));
      light(x, near * 0.6, 540, 380, 200 + 500 * near);
      sky(x, [[0, '#2c4a78'], [0.4, '#9fb0b8'], [0.66, '#f6d493'], [0.7, '#7d8a4c'], [1, '#233016']], day);
      rays(x, t, day * 1.3, 540, 380, '#fff0c4');
      light(x, day * 0.8, 540, 380, 900);
      // Green comes up out of the ground.
      if (day > 0) {
        x.save();
        x.lineCap = 'round';
        for (let i = 0; i < 90; i++) {
          const h = (60 + 200 * rnd(i)) * out((t - made - rnd(i + 2) * 1.6) / 2.4);
          if (h < 3) continue;
          const X = (i / 90) * W + (rnd(i + 5) - 0.5) * 30;
          const bend = Math.sin(t * 0.9 + i) * 14;
          x.strokeStyle = i % 4 ? '#2f4a1c' : '#4d6b2a';
          x.lineWidth = 5 + rnd(i) * 5;
          x.beginPath();
          x.moveTo(X, H + 10);
          x.quadraticCurveTo(X, H - h * 0.6, X + bend, H - h);
          x.stroke();
          if (i % 5 === 0) {
            x.fillStyle = i % 2 ? '#f6d27a' : '#f3ece0';
            x.beginPath();
            x.arc(X + bend, H - h, 13, 0, 7);
            x.fill();
          }
        }
        x.restore();
      }
      dust(x, t, 0.25 + day * 0.7);
    },
    over: (x, t, f) => flash(x, blow(t, f.cues[0], 0.5) * 0.9),
  },
};
