// One of Siege's answers as it is said out loud: verse chips become spoken
// names, quoted verses are read in full, and the whole is cut into pieces
// short enough to be made while the one before is heard.
import { blocks } from '../answer';

export interface Piece {
  text: string;
  /** Seconds of quiet after it. */
  rest: number;
}

/** "1 Corinthians 13:4–7" the way a person says it. */
export function spokenName(name: string, es = false): string {
  if (es)
    return name
      .replace(/^([123]) /, (_, n) => `${['Primera', 'Segunda', 'Tercera'][n - 1]} de `)
      .replace(/(\d+):(\d+)/g, '$1, $2')
      .replace(/\s*[–-]\s*/g, ' al ');
  return name
    .replace(/^1 /, 'First ')
    .replace(/^2 /, 'Second ')
    .replace(/^3 /, 'Third ')
    .replace(/^4 /, 'Fourth ')
    .replace(/(\d+):(\d+)/g, '$1 $2')
    .replace(/\s*–\s*/g, ' to ');
}

const MOST = 170;
/** The first piece is short, so the voice starts soon. */
const FIRST = 50;

function cut(s: string, most: number): string[] {
  const out: string[] = [];
  let rest = s.trim();
  while (rest.length > most) {
    const part = rest.slice(0, most + 1);
    const at = Math.max(part.lastIndexOf('; '), part.lastIndexOf(', '), part.lastIndexOf(': '), part.lastIndexOf('— '));
    const end = at > most * 0.3 ? at + 1 : part.lastIndexOf(' ') > 0 ? part.lastIndexOf(' ') : most;
    out.push(rest.slice(0, end).trim());
    rest = rest.slice(end).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/** Sentences, not broken after "St." or an initial. */
export function sentences(s: string): string[] {
  const parts = s.split(/(?<=[.!?…]["”’')]*)\s+(?=["“‘'(¿¡]*[A-ZÁÉÍÓÚÑ0-9])/);
  const out: string[] = [];
  for (const p of parts) {
    if (out.length && /(^|\s)(?:[A-Z]|St|Dr|Mr|Mrs|Ms|vs|cf|ch|v)\.$/.test(out[out.length - 1])) out[out.length - 1] += ` ${p}`;
    else out.push(p);
  }
  return out.map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x));
}

export interface Lookups {
  name: (ref: string) => string;
  /** In Spanish. */
  es?: boolean;
  /** The words of a passage. */
  verse: (ref: string) => Promise<string>;
  /** How an original word sounds, or ''. */
  word: (strong: string) => Promise<string>;
}

export async function pieces(answer: string, look: Lookups): Promise<Piece[]> {
  const out: Piece[] = [];
  const add = (text: string, after: number) => {
    const list = sentences(text).flatMap((s, i) => cut(s, !out.length && i === 0 ? FIRST : MOST));
    list.forEach((s, i) => out.push({ text: s, rest: i === list.length - 1 ? after : /[.!?…]["”’')]*$/.test(s) ? 0.28 : 0.08 }));
  };
  for (const b of blocks(answer)) {
    if (b.kind === 'quote') {
      const words = (await look.verse(b.ref).catch(() => '')).trim();
      add(`${spokenName(look.name(b.ref), look.es)}.`, 0.35);
      if (words) add(words, 0.7);
      continue;
    }
    let s = '';
    for (const p of b.parts) {
      if (p.t === 'text') s += p.s;
      else if (p.t === 'ref') s += spokenName(look.name(p.ref), look.es);
      else s += (await look.word(p.strong).catch(() => '')) || '';
    }
    s = s.replace(/\(\s*\)/g, '').replace(/\s+([.,;:!?])/g, '$1').replace(/\s+/g, ' ').trim();
    if (s && !/[.!?…:"”’')]$/.test(s)) s += '.';
    add(s, b.kind === 'h' ? 0.55 : 0.5);
  }
  return out;
}
