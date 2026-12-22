// The Hebrew letters: the picture each began as, its form in the days of the
// kings, and the letter printed today. Lines are drawn by hand on a 100 by 100
// square after the usual sign lists; the first stage is partly guesswork by
// scholars, and the page says so.
type Line = number[];
export interface Letter {
  char: string;
  name: string;
  say: string;
  picture: string;
  first: Line[];
  kings: Line[];
}
const circle = (x: number, y: number, r: number, from = 0, to = 360, ry = r): Line => Array.from({ length: 21 }, (_, i) => ((from + ((to - from) * i) / 20) * Math.PI) / 180).flatMap((a) => [x + Math.cos(a) * r, y + Math.sin(a) * ry]);
const L = (char: string, name: string, say: string, picture: string, first: Line[], kings: Line[]): Letter => ({ char, name, say, picture, first, kings });

export const LETTERS: Letter[] = [
  L('א', 'Alef', 'silent', 'An ox’s head', [[30, 42, 50, 82, 70, 42, 30, 42], [30, 42, 16, 30, 18, 12], [70, 42, 84, 30, 82, 12], circle(42, 52, 2)], [[82, 24, 18, 50, 82, 76], [58, 12, 58, 88]]),
  L('ב', 'Bet', 'b or v', 'A house', [[30, 80, 14, 80, 14, 20, 86, 20, 86, 80, 52, 80, 52, 52]], [[66, 48, 34, 44, 42, 16, 70, 18, 64, 70, 24, 88]]),
  L('ג', 'Gimel', 'g', 'A throwing stick', [[22, 84, 50, 18, 84, 40]], [[72, 88, 60, 14, 26, 46]]),
  L('ד', 'Dalet', 'd', 'A door', [[28, 14, 28, 88, 74, 88, 74, 14, 28, 14], [28, 38, 74, 38]], [[60, 18, 22, 78, 78, 78, 60, 18], [60, 18, 78, 78]]),
  L('ה', 'He', 'h', 'A man with his arms up', [circle(50, 20, 10), [50, 30, 50, 62, 34, 92], [50, 62, 66, 92], [18, 16, 26, 42, 74, 42, 82, 16]], [[70, 90, 62, 14, 20, 24], [64, 34, 24, 44], [66, 54, 28, 64], [70, 90, 70, 88]]),
  L('ו', 'Vav', 'v', 'A hook or peg', [circle(50, 24, 13), [50, 37, 50, 90]], [[28, 14, 50, 44, 74, 14], [50, 44, 50, 90]]),
  L('ז', 'Zayin', 'z', 'A blade', [[24, 36, 76, 36], [24, 62, 76, 62]], [[24, 22, 76, 22], [50, 22, 50, 78], [24, 78, 76, 78]]),
  L('ח', 'Het', 'kh, as in Bach', 'A fence', [[28, 12, 28, 88], [72, 12, 72, 88], [28, 32, 72, 32], [28, 66, 72, 66]], [[30, 12, 26, 88], [74, 12, 70, 88], [29, 28, 73, 24], [28, 50, 72, 46], [27, 72, 71, 68]]),
  L('ט', 'Tet', 't', 'Perhaps a wheel', [circle(50, 50, 34), [26, 26, 74, 74], [74, 26, 26, 74]], [circle(50, 50, 34), [50, 16, 50, 84], [16, 50, 84, 50]]),
  L('י', 'Yod', 'y', 'An arm and hand', [[88, 78, 52, 70, 34, 34], [34, 34, 14, 22], [34, 34, 30, 12], [34, 34, 48, 16]], [[28, 20, 66, 14, 52, 84, 82, 74], [60, 46, 26, 52]]),
  L('כ', 'Kaf', 'k or kh', 'An open hand', [[50, 90, 50, 56], [50, 56, 20, 34], [50, 56, 36, 14], [50, 56, 62, 14], [50, 56, 82, 34]], [[26, 18, 48, 46], [72, 12, 48, 46], [66, 24, 60, 90]]),
  L('ל', 'Lamed', 'l', 'A shepherd’s staff', [[46, 90, 46, 34, 54, 18, 70, 20, 72, 36, 62, 42]], [[66, 12, 34, 74, 48, 86, 70, 72]]),
  L('מ', 'Mem', 'm', 'Water', [[10, 50, 24, 32, 38, 60, 52, 32, 66, 60, 80, 32, 92, 50]], [[18, 32, 32, 14, 42, 36, 56, 14, 66, 34, 76, 90]]),
  L('נ', 'Nun', 'n', 'A snake', [[20, 34, 34, 22, 46, 34, 38, 52, 52, 66, 80, 60, 88, 78]], [[26, 40, 42, 16, 56, 42, 72, 90]]),
  L('ס', 'Samekh', 's', 'A backbone or a prop', [[50, 10, 50, 90], [28, 24, 72, 24], [28, 42, 72, 42], [28, 60, 72, 60]], [[24, 18, 76, 14], [24, 34, 76, 30], [24, 50, 76, 46], [50, 32, 52, 90]]),
  L('ע', 'Ayin', 'silent', 'An eye', [circle(50, 50, 38, 0, 360, 22), circle(50, 50, 9)], [circle(50, 50, 28), circle(50, 50, 28)]),
  L('פ', 'Pe', 'p or f', 'A mouth', [[12, 48, 34, 34, 50, 42, 66, 34, 88, 48, 66, 66, 50, 70, 34, 66, 12, 48], [12, 48, 50, 52, 88, 48]], [[28, 34, 46, 14, 66, 22, 70, 52, 58, 88], [66, 22, 70, 52]]),
  L('צ', 'Tsade', 'ts', 'A plant', [[50, 90, 50, 14], [50, 62, 24, 40, 24, 22], [50, 62, 76, 40, 76, 22]], [[72, 12, 66, 88], [70, 34, 46, 18, 40, 44, 20, 28], [46, 18, 40, 44]]),
  L('ק', 'Qof', 'k', 'Perhaps the back of a head', [circle(50, 34, 20), [50, 14, 50, 90]], [circle(50, 32, 21), [50, 12, 50, 90]]),
  L('ר', 'Resh', 'r', 'A head', [[66, 90, 64, 66, 34, 66, 30, 50, 20, 46, 32, 34, 40, 16, 66, 14, 80, 34, 74, 62, 78, 90]], [[66, 50, 28, 44, 40, 14, 68, 18, 62, 90]]),
  L('ש', 'Shin', 'sh or s', 'Teeth, or a bow', [[14, 28, 26, 70, 42, 74, 50, 40, 58, 74, 74, 70, 86, 28]], [[14, 26, 32, 74, 50, 30, 68, 74, 86, 26]]),
  L('ת', 'Tav', 't', 'A mark', [[50, 16, 50, 84], [16, 50, 84, 50]], [[24, 24, 76, 76], [76, 24, 24, 76]]),
];

/** A line as [n] points an equal way apart, so that one can turn into another. */
export function even(line: Line, n = 40): Line {
  const pts: [number, number][] = [];
  for (let i = 0; i < line.length; i += 2) pts.push([line[i], line[i + 1]]);
  const long = [0];
  for (let i = 1; i < pts.length; i++) long.push(long[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const out: Line = [];
  for (let k = 0, i = 1; k < n; k++) {
    const at = (long[long.length - 1] * k) / (n - 1);
    while (i < pts.length - 1 && long[i] < at) i++;
    const p = long[i] === long[i - 1] ? 0 : (at - long[i - 1]) / (long[i] - long[i - 1]);
    out.push(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * p, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * p);
  }
  return out;
}
/** The letter on its way from the first picture (0) to the days of the kings (1). */
export function between(l: Letter, p: number): Line[] {
  const n = Math.max(l.first.length, l.kings.length);
  return Array.from({ length: n }, (_, i) => {
    const [a, b] = [even(l.first[i] ?? l.first[l.first.length - 1]), even(l.kings[i] ?? l.kings[l.kings.length - 1])];
    return a.map((x, j) => x + (b[j] - x) * p);
  });
}
