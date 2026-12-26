// What someone said to the one-button Bible, as something to do. Speech is
// written down by a machine, so numbers may be words, and a book's name may be
// a little off.
import type { BookName, Place } from './host';

export type Wish =
  | { do: 'read'; place: Place }
  | { do: 'next' | 'back' | 'go' | 'stop' | 'again' | 'radio' | 'story' | 'pray' | 'help' }
  | { do: 'call'; name: string }
  | null;

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = '_ _ twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const FIRST: Record<string, string> = { first: '1', second: '2', third: '3', '1st': '1', '2nd': '2', '3rd': '3' };
const UNOS = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve'.split(' ');
const DIEZ = '_ _ _ treinta cuarenta cincuenta sesenta setenta ochenta noventa'.split(' ');
const PRIMERO: Record<string, string> = { primera: '1', primero: '1', primer: '1', segunda: '2', segundo: '2', tercera: '3', tercero: '3', tercer: '3' };
/** "ciento diecinueve" to "119". */
export function cifras(text: string): string {
  const out: string[] = [];
  let sum = 0;
  let had = false;
  const end = () => { if (had) out.push(String(sum)); sum = 0; had = false; };
  const words = text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[-–]/g, ' ').replace(/[.,;:?!¿¡]+/g, ' ').split(/\s+/).filter(Boolean);
  words.forEach((w, i) => {
    const one = UNOS.indexOf(w);
    const ten = DIEZ.indexOf(w);
    if (w === 'cien' || w === 'ciento') { end(); sum = 100; had = true; }
    else if (one >= 0) { if (had && !(sum === 100 || (words[i - 1] === 'y' && one < 10))) end(); sum += one; had = true; }
    else if (ten > 2) { if (had && sum !== 100) end(); sum += ten * 10; had = true; }
    else if (w === 'y' && had && sum % 100 >= 30 && UNOS.indexOf(words[i + 1]) > 0) return;
    else { end(); out.push(PRIMERO[w] ?? w); }
  });
  end();
  return out.join(' ').replace(/\b([123]) (?:de|a los|carta a los) /g, '$1 ');
}

/** "one hundred and nineteen" to "119", wherever it stands in [text]. */
export function digits(text: string): string {
  const out: string[] = [];
  let sum = 0;
  let had = false;
  const end = () => { if (had) out.push(String(sum)); sum = 0; had = false; };
  const words = text.toLowerCase().replace(/[-–]/g, ' ').replace(/[.,;:?!]+(?=\s|$)/g, '').split(/\s+/).filter(Boolean);
  for (const [i, w] of words.entries()) {
    const one = ONES.indexOf(w);
    const ten = TENS.indexOf(w);
    if (one >= 0) { if (had && sum % 100 && !(one < 10 && sum % 100 >= 20 && sum % 10 === 0)) end(); sum += one; had = true; }
    else if (ten > 1) { if (had && sum % 100) end(); sum += ten * 10; had = true; }
    else if (w === 'hundred') { sum = (sum || 1) * 100; had = true; }
    else if (w === 'and' && had && sum % 100 === 0 && (ONES.includes(words[i + 1]) || TENS.includes(words[i + 1]))) continue;
    else { end(); out.push(FIRST[w] ?? w); }
  }
  end();
  return out.join(' ');
}

const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '').trim();
function off(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const ALSO: Record<string, string> = { psalms: 'PSA', psalm: 'PSA', songs: 'PSA', revelations: 'REV', acts: 'ACT', 'the acts': 'ACT', 'song of songs': 'SNG', 'song of solomon': 'SNG', salmo: 'PSA', cantar: 'SNG', 'cantar de los cantares': 'SNG', 'los hechos': 'ACT', mateo: 'MAT', revelacion: 'REV', 'san juan': 'JHN', 'san mateo': 'MAT', 'san marcos': 'MRK', 'san lucas': 'LUK', job: 'JOB', jobe: 'JOB', phillipians: 'PHP' };

/** The passage named in [text]: "read me psalm 23", "john three sixteen". */
export function passageIn(text: string, books: BookName[], es = false): Place | null {
  const words = flat((es ? cifras : digits)(text).replace(/[:.,]/g, ' ')).split(/\s+/);
  let best: { at: number; long: number; book: BookName; miss: number } | null = null;
  for (let i = 0; i < words.length; i++)
    for (let n = Math.min(4, words.length - i); n; n--) {
      const said = words.slice(i, i + n).join(' ');
      if (said.length < 3) continue;
      for (const b of books) {
        const name = flat(b.name);
        const miss = ALSO[said] === b.code || said === name ? 0 : off(said, name);
        if (miss > (name.length > 8 ? 2 : name.length > 5 ? 1 : 0) || /^\d/.test(said) !== /^\d/.test(name) || (/^\d/.test(said) && said[0] !== name[0])) continue;
        if (!best || miss < best.miss || (miss === best.miss && n > best.long)) best = { at: i, long: n, book: b, miss };
      }
    }
  if (!best) return null;
  const rest = words.slice(best.at + best.long).filter((w) => w !== 'chapter' && w !== 'verse' && !/^(number|capitulo|versiculo|numero|el|y)$/.test(w));
  const chapter = /^\d+$/.test(rest[0] ?? '') ? Number(rest[0]) : 1;
  if (chapter < 1 || chapter > best.book.chapters) return null;
  return { book: best.book.id, chapter, ...(/^\d+$/.test(rest[1] ?? '') ? { verse: Number(rest[1]) } : {}) };
}

export function wishOf(text: string, books: BookName[], es = false): Wish {
  const s = ` ${flat(text)} `;
  if (es) {
    const call = /\b(?:llama|llamar|llame|marca|marcar|telefonea)(?: a| al)?(?: mi| la| el)? ([a-z ]+?) *$/.exec(s.trim());
    if (call) return { do: 'call', name: call[1] };
    const place = passageIn(text, books, true);
    if (place) return { do: 'read', place };
    const has = (r: RegExp) => r.test(s);
    if (has(/ (para|parar|alto|basta|silencio|callate|detente|pausa) /)) return { do: 'stop' };
    if (has(/ (siguiente|proximo|adelante|salta) /)) return { do: 'next' };
    if (has(/ (atras|anterior|antes) /)) return { do: 'back' };
    if (has(/ (otra vez|de nuevo|repite|desde el principio|desde el comienzo) /)) return { do: 'again' };
    if (has(/ (radio|musica|estacion|emisora|cancion|canciones) /)) return { do: 'radio' };
    if (has(/ (historia|historias|cuento) /)) return { do: 'story' };
    if (has(/ (ora|orar|oracion|reza|rezar|padre nuestro) /)) return { do: 'pray' };
    if (has(/ (sigue|seguir|continua|continuar|lee|leer|leeme|empieza|biblia|donde ibamos) /)) return { do: 'go' };
    if (has(/ (ayuda|que puedo) /)) return { do: 'help' };
    return null;
  }
  const call = /\b(?:call|phone|ring|dial) (?:up )?(?:my )?([a-z ]+?) *$/.exec(s.trim());
  if (call) return { do: 'call', name: call[1] };
  const place = passageIn(text, books);
  if (place) return { do: 'read', place };
  const has = (r: RegExp) => r.test(s);
  if (has(/ (stop|quiet|enough|pause|be quiet|shut up) /)) return { do: 'stop' };
  if (has(/ (next|skip) /)) return { do: 'next' };
  if (has(/ (back|before|previous|last chapter) /)) return { do: 'back' };
  if (has(/ (again|repeat|start over|from the beginning|from the start) /)) return { do: 'again' };
  if (has(/ (radio|music|station|songs?) /)) return { do: 'radio' };
  if (has(/ (story|stories) /)) return { do: 'story' };
  if (has(/ (pray|prayer|lords prayer|our father) /)) return { do: 'pray' };
  if (has(/ (go on|continue|keep going|carry on|read|play|start|bible|keep reading|where we were) /)) return { do: 'go' };
  if (has(/ (help|what can) /)) return { do: 'help' };
  return null;
}

/** Whom "call my son" means among [people]. */
export function personIn<T extends { name: string }>(said: string, people: T[]): T | undefined {
  const a = flat(said);
  return people.find((p) => flat(p.name) === a) ?? people.find((p) => a.split(' ').some((w) => w.length > 1 && flat(p.name).split(' ').some((x) => off(w, x) <= (x.length > 5 ? 2 : x.length > 3 ? 1 : 0))));
}
