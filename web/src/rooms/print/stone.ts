// A white stone with a new name on it (Revelation 2:17), to print and cut out.
import { letters, rows, sheetOf } from './poster';

export async function stone(w: number, name: string, ref: string): Promise<HTMLCanvasElement> {
  await letters();
  const h = Math.round(w * 0.74);
  const out = sheetOf(w, h), c = out.getContext('2d')!;
  // The edge of a river stone: a circle that is not quite one.
  const edge = (k: number) => { c.beginPath(); for (let i = 0; i <= 90; i++) { const a = (i / 90) * Math.PI * 2, r = 0.475 * k * (1 + 0.012 * Math.sin(a * 2 + 0.6) + 0.007 * Math.sin(a * 3 + 2) + 0.008 * Math.cos(a * 5)); c.lineTo(w / 2 + Math.cos(a) * w * r, h / 2 + Math.sin(a) * h * r); } c.closePath(); };
  const light = c.createRadialGradient(w * 0.36, h * 0.26, w * 0.03, w / 2, h / 2, w * 0.56);
  light.addColorStop(0, '#ffffff'); light.addColorStop(0.55, '#f3efe6'); light.addColorStop(0.86, '#d9d2c3'); light.addColorStop(1, '#a99f8d');
  edge(1); c.fillStyle = light; c.fill();
  c.save(); edge(1); c.clip();
  // Grain, the same each time.
  let seed = 7;
  const chance = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < w * 1.6; i++) { c.fillStyle = `rgba(${chance() > 0.5 ? '80,70,55' : '255,255,255'},${0.05 + chance() * 0.16})`; const s = w * (0.0008 + chance() * 0.0026); c.fillRect(chance() * w, chance() * h, s, s); }
  c.restore();
  let size = w * 0.15, lines: string[];
  do { c.font = `${size}px PressSlab`; lines = rows(c, name, w * 0.7); size *= 0.95; } while ((lines.length > 2 || lines.some((l) => c.measureText(l).width > w * 0.7)) && size > w * 0.04);
  size /= 0.95;
  c.textAlign = 'center';
  let y = h / 2 - ((lines.length - 1) * size * 1.02) / 2 + size * 0.24;
  // Cut into it: a light edge below, the dark inside.
  for (const l of lines) { c.fillStyle = '#ffffff'; c.fillText(l, w / 2 + w * 0.002, y + w * 0.003); c.fillStyle = '#4a4135'; c.fillText(l, w / 2, y); y += size * 1.02; }
  c.font = `${w * 0.032}px PressText`; c.fillStyle = '#6d6353';
  c.fillText(ref, w / 2, Math.max(y - size * 0.45, h * 0.72));
  return out;
}
/** One large and four small ones on a sheet. */
export async function stoneSheet(size: { w: number; h: number }, name: string, ref: string): Promise<HTMLCanvasElement> {
  const k = 3, out = sheetOf(size.w * k, size.h * k), c = out.getContext('2d')!;
  c.fillStyle = '#fff'; c.fillRect(0, 0, out.width, out.height);
  const big = await stone(size.w * k * 0.78, name, ref), small = await stone(size.w * k * 0.38, name, ref);
  c.drawImage(big, (out.width - big.width) / 2, out.height * 0.05);
  for (let i = 0; i < 4; i++) c.drawImage(small, out.width * (i % 2 ? 0.54 : 0.08), out.height * (i > 1 ? 0.78 : 0.55));
  return out;
}
