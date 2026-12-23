// The map the rooms draw on: the same lines and shape as lib/visual/map.ts,
// with the lines thinned to fit the app's one file (tool/rooms/build_rooms.py).
import { project } from '../lib/visual/map';
import land from './content/land.json';

export { project };
const path = (lines: number[][]) =>
  lines
    .map((l) => {
      let d = '';
      for (let i = 0; i < l.length; i += 2) {
        const [x, y] = project(l[i + 1], l[i]);
        d += `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
      }
      return d;
    })
    .join('');
export const LAND = { coast: path(land.coast), river: path(land.river), lake: path(land.lake) };

/** A square view that holds every point, with some land around them. */
export function around(points: [number, number][], least = 2.4, room = 1.35): { x: number; y: number; span: number } {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, span: Math.max(least, Math.max(x1 - x0, (y1 - y0) * 1.25) * room) };
}
export const year = (y: number) => (y < 0 ? `${-y} BC` : `AD ${y}`);
