// Siege lite (lib/siege/siege_lite.dart): when there is no connection, a
// question is answered from what is already on this device: the passages it
// names with their study notes, the person it is about, and the verses
// closest in meaning. Nothing is sent anywhere, and it is not the AI: the
// answer says so, and asking again online gives the full one.
import { t } from '../i18n/index.svelte';
import { books as allBooks, type Book } from '../data';
import { findRefs } from '../sermons';
import { notesAt, articles, plainOf, type Article } from '../tyndale';
import { meaningIndex, meaningKept } from '../meaning';
import { profileOf } from '../profile';

const MOST_NOTE = 420;

/** The token for a place, as Siege writes it: ROM.8.28 or ROM.8.28-30. */
export function tokenOf(code: string, chapter: number, first: number, last = first): string {
  if (!first) return `${code}.${chapter}`;
  return last > first ? `${code}.${chapter}.${first}-${last}` : `${code}.${chapter}.${first}`;
}

const clip = (s: string, most: number) => (s.length > most ? `${s.slice(0, s.lastIndexOf(' ', most))}…` : s);

/** The person a question is about: the longest name it says as a whole word. */
export function personIn(question: string, people: Pick<Article, 'title' | 'kind'>[]): string | null {
  const q = ` ${question.toLowerCase().replace(/[^\p{L}\s]/gu, ' ')} `;
  let best: string | null = null;
  for (const a of people) {
    if (a.kind !== 'person') continue;
    const name = a.title.toLowerCase();
    if (q.includes(` ${name} `) && (!best || name.length > best.length)) best = a.title;
  }
  return best;
}

export async function liteAnswer(question: string): Promise<{ text: string; refs: string[] }> {
  const list: Book[] = await allBooks().catch(() => []);
  const byId = new Map(list.map((b) => [b.id, b]));
  const out: string[] = [];
  const refs: string[] = [];
  const add = (tok: string) => {
    if (!refs.includes(tok)) refs.push(tok);
  };

  // 1. The passages the question names, each with its first study notes.
  for (const f of findRefs(question, list).slice(0, 3)) {
    const b = byId.get(f.book);
    if (!b) continue;
    const tok = tokenOf(b.code, f.chapter, f.first, f.last);
    add(tok);
    out.push(`## ${f.text}`, `[[q:${tok}]]`);
    const notes = await notesAt(f.book, f.chapter, f.first || 1).catch(() => []);
    for (const n of notes.slice(0, 2)) out.push(clip(plainOf(n.body.split('\n')[0] ?? ''), MOST_NOTE));
  }

  // 2. The person it is about.
  const people = await articles().catch(() => [] as Article[]);
  const name = personIn(question, people);
  const person = name ? people.find((a) => a.title === name) : undefined;
  if (person) {
    const p = profileOf(person.body);
    out.push(`## ${person.title}`);
    if (p.who) out.push(p.who);
    const chips = p.moments
      .slice(0, 6)
      .map((m) => byId.get(m.book) && tokenOf(byId.get(m.book)!.code, m.chapter, m.verse))
      .filter((x): x is string => !!x);
    chips.forEach(add);
    if (chips.length) out.push(`${t('Where to read:')} ${chips.map((c) => `[[${c}]]`).join(' ')}`);
  }

  // 3. The verses closest in meaning, if that search is kept on this device.
  if (meaningKept() || navigator.onLine) {
    const index = await meaningIndex();
    const hits = index?.find(question, 5) ?? [];
    const toks = hits
      .map((h) => byId.get(h.book) && tokenOf(byId.get(h.book)!.code, h.chapter, h.verse))
      .filter((x): x is string => !!x && !refs.includes(x));
    if (toks.length) {
      out.push(`## ${t('Verses close to your question')}`);
      for (const tok of toks) {
        add(tok);
        out.push(`[[q:${tok}]]`);
      }
    }
  }

  if (!out.length) out.push(t('Nothing on this device answers that yet. Name a passage or a person, or ask again when you are online.'));
  out.push(`*${t('Siege lite: found on this device in the Bible and its study notes, without a connection. Ask again when you are online for a full answer.')}*`);
  return { text: out.join('\n\n'), refs };
}
