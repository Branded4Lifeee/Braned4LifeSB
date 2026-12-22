// A reading look made from a picture, and the short code that shares it
// (lib/page/look.dart in the app makes the same looks from the same codes).

export interface OwnLook {
  base: string;
  glow: string;
  surface: string;
  raised: string;
  line: string;
  text: string;
  muted: string;
  accent: string;
  dark: boolean;
}

const hsl = (h: number, s: number, l: number) => {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
};

/** A whole look from two hues (0 to 1), how strong they are, and dark or light. Text always stands out. */
export function lookFrom(page: number, light: number, strength: number, dark: boolean): OwnLook {
  const s = Math.max(0, Math.min(1, strength));
  return dark
    ? { base: hsl(page, 0.1 + s * 0.32, 0.05), glow: hsl(light, 0.35 + s * 0.4, 0.5), surface: hsl(page, 0.08 + s * 0.28, 0.08), raised: hsl(page, 0.08 + s * 0.26, 0.115), line: hsl(page, 0.08 + s * 0.2, 0.2), text: hsl(page, 0.12 + s * 0.14, 0.92), muted: hsl(page, 0.06 + s * 0.12, 0.68), accent: hsl(light, 0.4 + s * 0.35, 0.68), dark }
    : { base: hsl(page, 0.16 + s * 0.4, 0.955), glow: hsl(light, 0.3 + s * 0.4, 0.62), surface: hsl(page, 0.14 + s * 0.34, 0.915), raised: hsl(page, 0.16 + s * 0.4, 0.985), line: hsl(page, 0.1 + s * 0.24, 0.82), text: hsl(page, 0.16 + s * 0.2, 0.11), muted: hsl(page, 0.08 + s * 0.12, 0.35), accent: hsl(light, 0.4 + s * 0.35, 0.3), dark };
}

/** Four numbers as a code short enough to say: B4L-7K2M9X. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export interface Recipe {
  page: number;
  light: number;
  strength: number;
  dark: boolean;
}
export function lookCode({ page, light, strength, dark }: Recipe): string {
  let n = (((Math.round(page * 255) & 255) * 256 + (Math.round(light * 255) & 255)) * 64 + Math.min(63, Math.round(strength * 63))) * 2 + (dark ? 1 : 0);
  // The last letter checks the others, so a slip of the finger is noticed.
  let out = '';
  let sum = 0;
  for (let i = 0; i < 5; i++) {
    out = LETTERS[n % 32] + out;
    sum += (n % 32) * (i + 3);
    n = Math.floor(n / 32);
  }
  return `B4L-${out}${LETTERS[sum % 32]}`;
}
export function lookOf(code: string): Recipe | null {
  const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^B4L/, '');
  if (c.length !== 6 || [...c].some((x) => !LETTERS.includes(x))) return null;
  let n = 0;
  for (const x of c.slice(0, 5)) n = n * 32 + LETTERS.indexOf(x);
  const dark = n % 2 === 1;
  const recipe = { page: (Math.floor(n / 32768) & 255) / 255, light: (Math.floor(n / 128) & 255) / 255, strength: (Math.floor(n / 2) & 63) / 63, dark };
  return lookCode(recipe) === `B4L-${c}` ? recipe : null;
}

/** The two hues that matter in a picture (pixels as RGBA), and how strong and how dark it is. */
export function recipeOf(pixels: Uint8ClampedArray): Recipe {
  const bins = new Array(24).fill(0);
  let light = 0;
  let strong = 0;
  let count = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255];
    const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
    const c = max - min;
    count++;
    light += (max + min) / 2;
    strong += c;
    if (c < 0.08) continue;
    const h = max === r ? ((g - b) / c + 6) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
    bins[Math.floor((h / 6) * 24) % 24] += c;
  }
  const smooth = bins.map((n, i) => n + (bins[(i + 1) % 24] + bins[(i + 23) % 24]) / 2);
  const page = smooth.indexOf(Math.max(...smooth));
  // The second hue is the strongest one that is really another colour.
  let second = page;
  let best = 0;
  smooth.forEach((n, i) => {
    const away = Math.min((i - page + 24) % 24, (page - i + 24) % 24);
    if (away >= 4 && n > best) [best, second] = [n, i];
  });
  if (best < smooth[page] * 0.12) second = page;
  return { page: (page + 0.5) / 24, light: (second + 0.5) / 24, strength: Math.min(1, (strong / Math.max(1, count)) * 2.4), dark: light / Math.max(1, count) < 0.55 };
}
