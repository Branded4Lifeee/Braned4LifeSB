// Siege's answers as the page shows them: paragraphs, list items and headings,
// each a run of plain text, bold and italic, verse chips ([[ROM.8.28]]), quoted
// verses ([[q:JHN.3.16]]) and original words ([[w:G26]]). Nothing is ever
// inserted as HTML.

export type Part =
  | { t: 'text'; s: string; b?: boolean; i?: boolean }
  | { t: 'ref'; ref: string }
  | { t: 'word'; strong: string };

export type Block =
  | { kind: 'p' | 'li' | 'h'; parts: Part[] }
  | { kind: 'quote'; ref: string };

const TOKEN = /\[\[(q:|w:)?([^\]\n]{1,40})\]\]/g;

function inline(line: string): Part[] {
  const out: Part[] = [];
  let at = 0;
  const text = (s: string) => {
    // **bold** and *italic*, not nested.
    let j = 0;
    for (const m of s.matchAll(/\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/g)) {
      if (m.index! > j) out.push({ t: 'text', s: s.slice(j, m.index) });
      out.push(m[1] !== undefined ? { t: 'text', s: m[1], b: true } : { t: 'text', s: m[2], i: true });
      j = m.index! + m[0].length;
    }
    if (j < s.length) out.push({ t: 'text', s: s.slice(j) });
  };
  for (const m of line.matchAll(TOKEN)) {
    if (m.index! > at) text(line.slice(at, m.index));
    if (m[1] === 'w:') out.push({ t: 'word', strong: m[2] });
    else out.push({ t: 'ref', ref: m[2] });
    at = m.index! + m[0].length;
  }
  if (at < line.length) text(line.slice(at));
  return out;
}

export function blocks(text: string): Block[] {
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    const s = para.join(' ').trim();
    if (s) out.push({ kind: 'p', parts: inline(s) });
    para = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const quotes = [...line.matchAll(/\[\[q:([^\]\n]{1,40})\]\]/g)];
    if (quotes.length && line.replace(/\[\[q:[^\]\n]{1,40}\]\]/g, '').trim() === '') {
      flush();
      for (const q of quotes) out.push({ kind: 'quote', ref: q[1] });
      continue;
    }
    if (!line) {
      flush();
      continue;
    }
    const li = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    const h = /^#{1,4}\s+(.*)$/.exec(line);
    if (li || h) {
      flush();
      // A quote inside a list item or heading shows as a chip.
      const body = (li ?? h)![1].replace(/\[\[q:/g, '[[');
      out.push({ kind: li ? 'li' : 'h', parts: inline(body) });
      continue;
    }
    // A quote in the middle of a sentence: the sentence goes on, the verse follows it.
    if (quotes.length) {
      para.push(line.replace(/\[\[q:([^\]\n]{1,40})\]\]/g, '[[$1]]'));
      flush();
      for (const q of quotes) out.push({ kind: 'quote', ref: q[1] });
      continue;
    }
    para.push(line);
  }
  flush();
  return out;
}

/** The answer as plain words, for copying: references as names, quotes as names. */
export function plainText(text: string, name: (ref: string) => string): string {
  return text
    .replace(/\[\[q:([^\]\n]{1,40})\]\]/g, (_, r) => name(r))
    .replace(/\[\[w:([^\]\n]{1,40})\]\]/g, (_, s) => s)
    .replace(/\[\[([^\]\n]{1,40})\]\]/g, (_, r) => name(r))
    .replace(/\*\*([^*]+)\*\*/g, '$1');
}

/** "ROM.8.28-30" or "ROM.8.38-9.2" to its parts. */
export function parseToken(tok: string): { code: string; c1: number; v1: number | null; c2: number; v2: number | null } | null {
  const m = /^([1-4]?[A-Z][A-Z0-9]{1,6})\.(\d+)(?:\.(\d+))?(?:-(\d+)(?:\.(\d+))?)?$/.exec(tok);
  if (!m) return null;
  const c1 = Number(m[2]);
  const v1 = m[3] ? Number(m[3]) : null;
  let c2 = c1;
  let v2 = v1;
  if (m[4] && m[5]) [c2, v2] = [Number(m[4]), Number(m[5])];
  else if (m[4]) {
    if (v1 === null) c2 = Number(m[4]);
    else v2 = Number(m[4]);
  }
  return { code: m[1], c1, v1, c2, v2 };
}

/** "Romans 8:28–30" for a token, "Jude 3", "Psalm 23"; the token itself when it names no book here. */
export function tokenName(tok: string, books: Map<string, { code: string; name: string; chapters: number }>, psalm = 'Psalm'): string {
  const p = parseToken(tok);
  const b = p && books.get(p.code);
  if (!p || !b) return tok;
  const one = b.chapters === 1;
  const place = (c: number, v: number | null) => (v === null ? `${c}` : one ? `${v}` : `${c}:${v}`);
  let s = `${b.code === 'PSA' && p.c1 === p.c2 ? psalm : b.name} ${place(p.c1, p.v1)}`;
  if (p.c2 !== p.c1) s += `–${place(p.c2, p.v2)}`;
  else if (p.v2 !== null && p.v2 !== p.v1) s += `–${p.v2}`;
  return s;
}
