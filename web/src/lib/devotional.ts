// Today's devotional (worker/siege/devotional.ts): written once a day by Siege
// from the day's passage and read by everyone. The last few are kept on this
// device, so one opened once can be read again without a connection.
import { at } from './base';
import { getValue, setQuiet } from './user/store';
import { dayOf } from './streak';

export interface Devotional {
  day: string;
  lang: string;
  passage: string;
  title: string;
  text: string;
  credits: string[];
}

const KEY = 'devotionals';

export async function devotional(lang: string, day = dayOf(new Date())): Promise<Devotional | null> {
  const kept = ((await getValue<Devotional[]>(KEY)) ?? []).find((d) => d.day === day && d.lang === lang);
  if (kept) return kept;
  try {
    const r = await fetch(at(`api/siege/devotional?day=${day}&lang=${lang}`));
    if (!r.ok) return null;
    const d = (await r.json()) as Devotional;
    if (typeof d.text !== 'string' || !d.text.trim()) return null;
    const all = ((await getValue<Devotional[]>(KEY)) ?? []).filter((x) => !(x.day === day && x.lang === lang));
    await setQuiet(KEY, [d, ...all].slice(0, 14));
    return d;
  } catch {
    return null;
  }
}

/** The first plain sentence or two, for a card. */
export function teaser(text: string, most = 150): string {
  const plain = text
    .split('\n')
    .filter((l) => l.trim() && !/^\s*(#|\[\[q:)/.test(l))
    .join(' ')
    .replace(/\[\[[^\]]*\]\]/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > most ? `${plain.slice(0, plain.lastIndexOf(' ', most))}…` : plain;
}

/** Our Daily Bread's own site, for readers who also read theirs (a link only: their text is theirs). */
export const ODB = 'https://odb.org/';
