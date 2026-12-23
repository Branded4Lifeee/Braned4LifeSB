// English text to the sounds Siege's voice is made from: espeak's phonetic
// spelling, tidied the way the voice was trained, then one number per sound.
import VOCAB from './vocab.json';

const MARKS = /(\s*[;:,.!?¡¿—…"“”()]+\s*)+/g;

/** Writes out what espeak reads badly, and keeps the marks that shape a sentence. */
export function tidy(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/[–]/g, ' to ')
    .replace(/(?<=\d),(?=\d)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export type Phonemize = (text: string, lang: string) => Promise<string[]>;

export async function sounds(text: string, phonemize: Phonemize): Promise<string> {
  const s = tidy(text);
  const out: string[] = [];
  let at = 0;
  const words = async (part: string) => {
    if (part.trim()) out.push((await phonemize(part, 'en-us')).join(' '));
  };
  for (const m of s.matchAll(MARKS)) {
    await words(s.slice(at, m.index));
    out.push(m[0]);
    at = m.index + m[0].length;
  }
  await words(s.slice(at));
  return out
    .join('')
    .replace(/ʲ/g, 'j')
    .replace(/r/g, 'ɹ')
    .replace(/x/g, 'k')
    .replace(/ɬ/g, 'l')
    .replace(/(?<=[a-zɹː])(?=hˈʌndɹɪd)/g, ' ')
    .replace(/ z(?=[;:,.!?—…" ]|$)/g, 'z')
    .replace(/(?<=nˈaɪn)ti(?!ː)/g, 'di')
    .trim();
}

/** The most sounds the voice takes in one go. */
export const MOST_SOUNDS = 510;

export function ids(sound: string): number[] {
  const vocab = VOCAB as Record<string, number>;
  const list = [...sound].map((c) => vocab[c]).filter((n) => n !== undefined);
  return [0, ...list.slice(0, MOST_SOUNDS), 0];
}
