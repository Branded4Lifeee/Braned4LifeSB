// The questions Siege suggests asking next. The answer ends with a line
// "NEXT: one | two | three"; it is cut off here, so the person never sees it,
// and the questions go to the page as tap-to-ask buttons.

const LINE = /\n?[ \t*_]*NEXT[ \t*_]*:[ \t*_]*([^\n]*)\s*$/i;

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
