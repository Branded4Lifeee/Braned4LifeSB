// When the sun rises and sets, to a minute or two (the NOAA equations).
import type { Spot } from './road';

const rad = Math.PI / 180;
/** Sunrise and sunset on the local day of [d], in milliseconds. Where it never sets, six and six. */
export function sun(d: Date, p: Spot): { up: number; down: number } {
  const noon = new Date(d); noon.setHours(12, 0, 0, 0);
  // Days since the start of 2000, at the sun's own noon here.
  const day = Math.round((+noon - Date.UTC(2000, 0, 1, 12)) / 864e5) - p.lon / 360;
  const m = (357.5291 + 0.98560028 * day) % 360;
  const c = 1.9148 * Math.sin(m * rad) + 0.02 * Math.sin(2 * m * rad) + 0.0003 * Math.sin(3 * m * rad);
  const l = (m + c + 180 + 102.9372) % 360;
  const mid = day + 0.0053 * Math.sin(m * rad) - 0.0069 * Math.sin(2 * l * rad);
  const tilt = Math.asin(Math.sin(l * rad) * Math.sin(23.44 * rad));
  const cos = (Math.sin(-0.833 * rad) - Math.sin(p.lat * rad) * Math.sin(tilt)) / (Math.cos(p.lat * rad) * Math.cos(tilt));
  const at = (x: number) => Date.UTC(2000, 0, 1, 12) + x * 864e5;
  if (Math.abs(cos) > 1) return { up: at(mid - 0.25), down: at(mid + 0.25) };
  const w = Math.acos(cos) / rad / 360;
  return { up: at(mid - w), down: at(mid + w) };
}
