export interface Checked {
  claim: string;
  verdict: 'scripture' | 'context' | 'absent' | 'debated' | 'unsure';
  why: string;
  refs: string[];
}
/** "JHN.3.16-18", as Siege names a passage, in its parts. */
export function partsOf(token: string) {
  const m = /^(\w+)\.(\d+)(?:\.(\d+))?(?:-(\d+)(?:\.(\d+))?)?$/.exec(token);
  if (!m) return null;
  const from = m[3] ? Number(m[3]) : undefined;
  return { code: m[1], chapter: Number(m[2]), from, to: from && m[4] && !m[5] ? Number(m[4]) : from };
}
