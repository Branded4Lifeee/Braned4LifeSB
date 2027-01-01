// From the churches by squares of the map (public/churches/<tile>.txt) makes
// what the directory reads by state, public/churches/in/<state>.txt, and how
// many lie in each quarter degree, all.txt, for the map from far away, and
// by/<n>.txt for the search by name. Run with
// the other copies (copy-assets.mjs); not committed.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COMMON, shard, wordsOf } from '../worker/churchwords.mjs';

export function churches(dir) {
  const states = new Map(), cells = new Map(), by = new Map();
  for (const f of readdirSync(dir).filter((n) => /^-?\d+_-?\d+\.txt$/.test(n)).sort()) {
    for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) {
      if (!line) continue;
      const [id, name, lat, lon, kind, , town, state, zip = ''] = line.split('|', 9);
      if (!states.has(state)) states.set(state, []);
      states.get(state).push(line);
      const short = [id, name, lat, lon, kind, '', town, state, zip].join('|');
      for (const n of new Set(wordsOf(name).filter((w) => !COMMON.has(w)).map(shard))) by.has(n) ? by.get(n).push(short) : by.set(n, [short]);
      const c = `${Math.floor(+lat * 4)},${Math.floor(+lon * 4)}`;
      // The middle of those in it, not of the square, so that the rings do not stand in rows.
      const was = cells.get(c) ?? [0, 0, 0];
      cells.set(c, [was[0] + +lat, was[1] + +lon, was[2] + 1]);
    }
  }
  for (const d of ['in', 'by']) {
    rmSync(join(dir, d), { recursive: true, force: true });
    mkdirSync(join(dir, d), { recursive: true });
  }
  for (const [n, lines] of by) writeFileSync(join(dir, 'by', `${n}.txt`), `${lines.join('\n')}\n`);
  for (const [s, lines] of states) writeFileSync(join(dir, 'in', `${s}.txt`), `${lines.join('\n')}\n`);
  writeFileSync(join(dir, 'all.txt'), [...cells.values()].map(([a, b, n]) => `${(a / n).toFixed(2)},${(b / n).toFixed(2)},${n}`).join('\n'));
  return states;
}
