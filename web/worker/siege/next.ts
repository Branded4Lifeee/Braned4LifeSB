// The questions Siege suggests asking next. The answer ends with a line
// "NEXT: one | two | three"; it is cut off here, so the person never sees it,
// and the questions go to the page as tap-to-ask buttons.

const LINE = /\n?[ \t*_]*NEXT[ \t*_]*:[ \t*_]*([^\n]*)\s*$/i;

const CARD = /(?:^|\n)[ \t*_]*KEEP[ \t*_]*:[ \t*_]*([^\n]*)/i;

/** One thing worth remembering from an answer: a question to come back to, its answer, and the passage. */
export interface StudyCard {
  q: string;
  a: string;
  ref: string | null;
}

/** Takes the line "KEEP: question | answer | [[ref]]" out of an answer. */
export function splitCard(text: string, refOf: (tok: string) => string | null): { text: string; card: StudyCard | null } {
  const m = CARD.exec(text);
  if (!m) return { text, card: null };
  const parts = m[1].split('|').map((p) => p.trim());
  const clean = (s = '') => s.replace(/\[\[[^\]]*\]\]/g, '').replace(/[*_"“”]/g, '').replace(/\s+/g, ' ').trim();
  const tok = /\[\[(?:q:)?([^\]]+)\]\]/.exec(m[1])?.[1];
  const card = { q: clean(parts[0]), a: clean(parts[1]), ref: tok ? refOf(tok) : null };
  const rest = `${text.slice(0, m.index)}${text.slice(m.index + m[0].length)}`.trimEnd();
  return { text: rest, card: card.q.length >= 8 && card.q.length <= 160 && card.a.length >= 2 && card.a.length <= 240 ? card : null };
}

export function splitNext(text: string): { text: string; next: string[] } {
  const m = LINE.exec(text);
  if (!m) return { text, next: [] };
  const next = [
    ...new Set(
      m[1]
        .split('|')
        .map((q) => q.replace(/\[\[[^\]]*\]\]/g, '').replace(/[*_"“”]/g, '').trim())
        .filter((q) => q.length >= 3 && q.length <= 90),
    ),
  ].slice(0, 3);
  return { text: text.slice(0, m.index).trimEnd(), next };
}
