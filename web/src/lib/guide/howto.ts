// "How do I print a book?" asked of Siege: a question about the app itself is
// answered by opening the right page, not by the Bible teacher.
import help from '../../../../assets/guide/help.json';
import { PAGES, plain } from '../menu';

/** How such a question begins, in the site's languages. */
const ASKS = /^(how (do|can|would|to|could)|where (is|are|do|can|would)|show me (how|where)|take me to|i want to (print|record|make|set|turn|find|lock|save|back)|como (puedo|hago|se|puede)|donde (esta|estan|puedo|encuentro)|wie (kann|mache|drucke|finde)|wo (ist|finde|kann)|comment|ou (est|sont|puis|trouver)|come (posso|faccio|si)|dove|lam sao|o dau|cach)\b/;
const EMPTY = new Set('how do can would to could where is are show me take i want the a an my in on of for it this app site page here you your make use find get see open turn start and with up from does como puedo hago se puede donde esta estan encuentro un una el la los las mi en de para wie kann mache finde ich ist ein eine das der die wo comment est sont puis je trouver le les mon ma dans du des come posso faccio si dove il lo gli un uno lam sao dau cach toi co the mot'.split(' '));
/** Questions for the teacher, even when a page has the word in its name. */
const DEEP = new Set('pray know love forgive believe trust god jesus saved heaven sin hear find live'.split(' '));
const stem = (w: string) => w.replace(/(ings?|ers?|es|s)$/, (end) => (w.length - end.length > 2 ? '' : end));
const words = (s: string) => plain(s).replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** The page that a question about the app is asking for, or null. */
export function howTo(question: string, said: (line: string) => string = (x) => x): string | null {
  const q = plain(question).trim().replace(/^[¿¡]+/, '');
  if (!ASKS.test(q) || q.length > 90) return null;
  if (/\b(my|mis|meine|mes|miei) (notes|notas|notizen|note)\b/.test(q)) return 'mine';
  const asked = [...new Set(words(q.replace(/back up/g, 'backup')).filter((w) => !EMPTY.has(w)))];
  if (!asked.length || asked.every((w) => DEEP.has(w))) return null;
  let best = 0;
  let view: string | null = null;
  for (const p of PAGES) {
    const title = new Set([...words(p.title.replace(/^\w+\|/, '')), ...words(said(p.title))].map(stem));
    const also = new Set(words(p.also ?? '').map(stem));
    const about = new Set(words((help as Record<string, string[]>)[p.view]?.join(' ') ?? '').map(stem));
    let sum = 0;
    for (const w of asked.map(stem)) sum += title.has(w) ? 1 : also.has(w) ? 0.8 : about.has(w) ? 0.45 : 0;
    const score = sum / asked.length + (sum / Math.max(3, title.size)) * 0.1;
    if (score > best) [best, view] = [score, p.view];
  }
  return best >= 0.7 ? view : null;
}
