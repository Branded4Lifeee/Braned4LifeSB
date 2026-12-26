// When each letter of a verse is heard in a recording (tool/voices).
export interface Said { o: number; at: number[]; end: number }

export async function timesOf(file: Blob): Promise<Said[]> {
  const text = await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).text();
  const data = JSON.parse(text) as { v: number; verses: { o: number; s: number; d: number[]; e: number }[] };
  if (data.v !== 1) return [];
  return data.verses.filter((v) => v.d.length).map((v) => {
    let t = v.s / 100;
    return { o: v.o, at: v.d.map((d) => (t += d / 100)), end: v.e / 100 };
  });
}
export interface Word { text: string; from: number; to: number }
/** The words of a verse, with the letters each begins and ends at. */
export function wordsIn(text: string): Word[] {
  const out: Word[] = [];
  let at = 0;
  for (const part of text.split(/(\s+)/)) {
    const long = [...part].length;
    if (part.trim()) out.push({ text: part, from: at, to: at + long });
    at += long;
  }
  return out;
}
/** When a word begins: its share of the letters, should the two texts differ by a space or two. */
export const heardAt = (s: Said, w: Word, letters: number) => s.at[Math.min(s.at.length - 1, Math.round((w.from / Math.max(1, letters)) * s.at.length))];
