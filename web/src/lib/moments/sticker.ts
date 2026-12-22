// Draws one verse sticker: words cut out with an edge on a clear ground.
import { msg } from '../i18n/msg';

export const STYLES = [
  { id: 'gold', name: msg('Gold') },
  { id: 'ember', name: msg('Ember') },
  { id: 'ink', name: msg('Ink') },
] as const;
export type StyleId = (typeof STYLES)[number]['id'];

const FILL: Record<StyleId, [string, string, string]> = {
  gold: ['#fff0c4', '#dcb36a', '#9a6a24'],
  ember: ['#ffd98a', '#f0812d', '#a82d0c'],
  ink: ['#3a2a1c', '#2a1d10', '#1a0f0a'],
};

/** Words on lines as even as they can be: as many lines as gives the largest letters. */
export function lay(words: string, measure: (s: string) => number, width: number, height: number): { lines: string[]; size: number } {
  const list = words.split(' ');
  let best = { lines: [words], size: 0 };
  // Every way of breaking up to seven words is few enough to try them all.
  for (let cut = 0; cut < 1 << (list.length - 1); cut++) {
    const lines = [list[0]];
    for (let i = 1; i < list.length; i++) {
      if (cut & (1 << (i - 1))) lines.push(list[i]);
      else lines[lines.length - 1] += ` ${list[i]}`;
    }
    const size = Math.min(width / Math.max(...lines.map(measure)), height / (lines.length * 1.05));
    if (size > best.size) best = { lines, size };
  }
  return best;
}

export function sticker(canvas: HTMLCanvasElement, words: string, ref: string, id: StyleId) {
  const c = canvas.getContext('2d');
  if (!c) return;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, 512, 512);
  const font = (px: number) => `600 ${px}px Spectral, Georgia, serif`;
  c.font = font(100);
  const { lines, size } = lay(words, (s) => c.measureText(s).width / 100, 420, 330);
  const px = Math.min(size, 150);
  const step = px * 1.05;
  const top = 236 - ((lines.length - 1) * step) / 2;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.translate(256, 0);
  c.rotate(-0.035);
  const small = '600 30px "Atkinson Hyperlegible", sans-serif';
  const under = top + (lines.length - 1) * step + px * 0.62 + 32;
  const each = (draw: (s: string, y: number) => void) => {
    c.font = font(px);
    lines.forEach((l, i) => draw(l, top + i * step));
    c.font = small;
    draw(ref, under);
  };
  // The cut paper edge, then the letters in it.
  c.strokeStyle = id === 'ink' ? '#fffaf0' : '#1a0f0a';
  c.lineWidth = 40;
  each((s, y) => c.strokeText(s, 0, y));
  const [a, b, d] = FILL[id];
  const g = c.createLinearGradient(0, top - px / 2, 0, under);
  g.addColorStop(0, a);
  g.addColorStop(0.5, b);
  g.addColorStop(1, d);
  c.shadowColor = id === 'ember' ? '#f0812d' : 'transparent';
  c.shadowBlur = 18;
  c.fillStyle = g;
  c.font = font(px);
  lines.forEach((l, i) => c.fillText(l, 0, top + i * step));
  c.shadowColor = 'transparent';
  c.fillStyle = id === 'ink' ? '#8a4a17' : '#f6eee2';
  c.font = small;
  c.fillText(ref, 0, under);
}
