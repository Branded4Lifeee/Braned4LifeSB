// One of Siege's answers as it is said out loud: verse chips become spoken
// names, quoted verses are read in full, and the whole is cut into pieces
// short enough to be made while the one before is heard.
import { blocks } from '../answer';
import { inWords } from './numbers';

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

/** The same for Gravel: "First Corinthians thirteen, verses four to seven". */
export function gravelName(name: string): string {
  return inWords(
    spokenName(
      name
        .replace(/(\d+):(\d+)\s*–\s*(\d+):(\d+)/, '$1, verse $2, to $3, verse $4')
        .replace(/(\d+):(\d+)\s*–\s*(\d+)/, '$1, verses $2 to $3')
        .replace(/(\d+):(\d+)/, '$1, verse $2'),
    ),
  );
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
  /** Said by Gravel. */
  gravel?: boolean;
  /** The words of a passage. */
  verse: (ref: string) => Promise<string>;
  /** How an original word sounds, or ''. */
  word: (strong: string) => Promise<string>;
}

/** Quiet after a sentence of Gravel's, and where one had to be cut: the owner's choice by ear. */
const STOP = 0.6;
const PART = 0.26;

/** One of Gravel's sentences the way he says it best: words only, a capital first and a stop at the end. */
function whole(s: string): string {
  const plain = inWords(s.replace(/[“”"‘*_#()[\]]/g, ' ').replace(/’/g, "'").replace(/\s*[—–]\s*/g, ', ').replace(/…/g, '.'))
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/([,;:])[,;:.]+/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:.]+/, '')
    .trim();
  if (!/\p{L}/u.test(plain)) return '';
  return (plain[0].toUpperCase() + plain.slice(1)).replace(/[,;:]?$/, (end) => (/[.!?]$/.test(plain) ? end : '.'));
}

export async function pieces(answer: string, look: Lookups): Promise<Piece[]> {
  const out: Piece[] = [];
  const says = (ref: string) => (look.gravel ? gravelName(look.name(ref)) : spokenName(look.name(ref), look.es));
  const add = (text: string, after: number) => {
    if (look.gravel) {
      // Each sentence is made alone and whole, or he runs them together.
      for (const s of sentences(text)) {
        const list = cut(s, MOST).map(whole).filter(Boolean);
        list.forEach((x, i) => out.push({ text: x, rest: i < list.length - 1 ? PART : STOP }));
      }
      if (out.length) out[out.length - 1].rest = Math.max(STOP, after);
      return;
    }
    const list = sentences(text).flatMap((s, i) => cut(s, !out.length && i === 0 ? FIRST : MOST));
    list.forEach((s, i) => out.push({ text: s, rest: i === list.length - 1 ? after : /[.!?…]["”’')]*$/.test(s) ? 0.28 : 0.08 }));
  };
  for (const b of blocks(answer)) {
    if (b.kind === 'quote') {
      const words = (await look.verse(b.ref).catch(() => '')).trim();
      add(`${says(b.ref)}.`, 0.35);
      if (words) add(words, 0.7);
      continue;
    }
    let s = '';
    for (const p of b.parts) {
      if (p.t === 'text') s += p.s;
      else if (p.t === 'ref') s += says(p.ref);
      else s += (await look.word(p.strong).catch(() => '')) || '';
    }
    s = s.replace(/\(\s*\)/g, '').replace(/\s+([.,;:!?])/g, '$1').replace(/\s+/g, ' ').trim();
    if (s && !/[.!?…:"”’')]$/.test(s)) s += '.';
    add(s, b.kind === 'h' ? 0.55 : 0.5);
  }
  return out;
}
