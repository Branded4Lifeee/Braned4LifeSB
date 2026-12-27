// The rooms' own words in Spanish. What the pages say from content/*.json is
// written in English; content/es.json holds the same words in Spanish, by a
// short number made from the English (tool/rooms/spanish.py). They are put in
// place before a room is shown, so the pages know nothing of it. In any other
// language a page brings only the words it uses itself.
const FILES = import.meta.glob<{ default: unknown }>(['./content/*.json', '!./content/es.json']);
/** Said aloud in English recordings, or holding every language already. */
const LEFT = new Set(['es', 'world', 'films', 'tracks', 'psalms', 'scenes3d', 'street', 'land', 'store', 'tongues', 'chords']);

/** The number a text is kept by (FNV-1a), the same as in tool/rooms/spanish.py. */
export function mark(text: string): string {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(text)) h = Math.imul(h ^ b, 0x01000193);
  return (h >>> 0).toString(36);
}
let now = 'en';
/** The language the rooms' words and verses are in. */
export const tongue = () => now;

let said: Record<string, string> = {};
/** One text of content/*.json in the rooms' language, for a name that is a key there. */
export const inTongue = (text: string) => (now === 'es' && said[mark(text)]) || text;

let undo: (() => void)[] = [];
export async function setWordsOf(lang: string) {
  const want = lang === 'es' ? 'es' : 'en';
  if (want === now) return;
  for (const back of undo) back();
  undo = [];
  now = 'en';
  if (want === 'en') return;
  const wanted = Object.entries(FILES).filter(([name]) => !LEFT.has(/([^/]+)\.json$/.exec(name)![1]));
  const [{ default: words }, ...all] = await Promise.all([import('./content/es.json') as Promise<{ default: Record<string, string> }>, ...wanted.map(([, get]) => get())]);
  const walk = (at: any) => {
    for (const k of Object.keys(at)) {
      const v = at[k];
      if (typeof v === 'string') {
        const other = words[mark(v)];
        if (other) { undo.push(() => (at[k] = v)); at[k] = other; }
      } else if (v && typeof v === 'object') walk(v);
    }
  };
  for (const file of all) walk(file.default);
  said = words;
  now = want;
}
