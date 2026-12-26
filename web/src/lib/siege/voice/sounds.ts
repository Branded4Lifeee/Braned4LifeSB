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

const TIENS = 'x diez veinte treinta cuarenta cincuenta sesenta setenta ochenta noventa'.split(' ');
const UNOS = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' ');
const CIENS = 'x ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos'.split(' ');
/** A number below a million in Spanish words. */
export function numero(n: number): string {
  if (n < 30) return UNOS[n];
  if (n < 100) return TIENS[Math.floor(n / 10)] + (n % 10 ? ` y ${UNOS[n % 10]}` : '');
  if (n === 100) return 'cien';
  if (n < 1000) return CIENS[Math.floor(n / 100)] + (n % 100 ? ` ${numero(n % 100)}` : '');
  const k = Math.floor(n / 1000);
  return (k === 1 ? 'mil' : `${numero(k)} mil`) + (n % 1000 ? ` ${numero(n % 1000)}` : '');
}
/** Little words that are said without weight. */
const LIGHT = new Set('el la los las un de del al a en y e o u que me mi te tu se su sus mis tus lo le les nos os por con sin si como para porque pero ni mas'.split(' '));
const V = 'aeiouáéíóúü';
/** One Spanish word, as Latin America says it, in the signs the voice was trained on. */
function palabra(word: string, before: string): string {
  const w = [...word];
  // Where the weight falls: the written accent, or by the last letter.
  const beats: number[] = [];
  const weak = (c: string) => c === 'i' || c === 'u' || c === 'ü';
  const silent = (i: number) => w[i] === 'u' && (w[i - 1] === 'q' || (w[i - 1] === 'g' && 'eiéí'.includes(w[i + 1] ?? '-')));
  const vowel = (i: number) => i >= 0 && i < w.length && V.includes(w[i]) && !silent(i);
  const glide = (i: number): boolean => weak(w[i]) && !silent(i) && ((vowel(i + 1) && !(weak(w[i + 1]) && w[i] === w[i + 1])) || (vowel(i - 1) && !glide(i - 1)));
  w.forEach((_, i) => { if (vowel(i) && !glide(i)) beats.push(i); });
  const marked = w.findIndex((c) => 'áéíóú'.includes(c));
  const stress = marked >= 0 ? marked : LIGHT.has(word) ? -1 : beats.length < 2 ? beats[0] ?? -1 : /[aeiouns]$/.test(word) ? beats[beats.length - 2] : beats[beats.length - 1];
  let out = '';
  for (let i = 0; i < w.length; i++) {
    const c = w[i];
    const n = w[i + 1] ?? '';
    const soft = 'eiéí'.includes(n || '-');
    const last = (out || before).replace(/[ˈˌ]/g, '').slice(-1);
    const open = /[aeiouWIAYjw]/.test(last);
    if (vowel(i)) {
      if (glide(i)) { out += c === 'i' ? 'j' : 'w'; continue; }
      const plain = 'áéíóú'.includes(c) ? 'aeiou'['áéíóú'.indexOf(c)] : c === 'ü' ? 'u' : c;
      out += (i === stress ? 'ˈ' : '') + plain;
      const pair = plain + n;
      const joined = glide(i + 1) && !vowel(i + 2) ? ({ au: 'W', ai: 'I', ei: 'A', oi: 'Y' } as Record<string, string>)[pair] : undefined;
      if (joined) { out = out.slice(0, -1) + joined; i++; }
      continue;
    }
    if (silent(i) || c === 'h') continue;
    if (c === 'c' && n === 'h') { out += 'ʧ'; i++; }
    else if (c === 'l' && n === 'l') { out += 'ʝ'; i++; }
    else if (c === 'r') { const strong = n === 'r' || !i || 'nls'.includes(w[i - 1]); out += strong ? 'r' : 'ɾ'; if (n === 'r') i++; }
    else if (c === 'c') out += soft ? 's' : 'k';
    else if (c === 'q') out += 'k';
    else if (c === 'z') out += 's';
    else if (c === 'j' || (c === 'g' && soft && n !== 'u')) out += 'x';
    else if (c === 'g') out += open || /[ɾlrs]/.test(last) ? 'ɣ' : 'ɡ';
    else if (c === 'b' || c === 'v') out += open || /[ɾlrs]/.test(last) ? 'β' : 'b';
    else if (c === 'd') out += open || /[ɾrs]/.test(last) ? 'ð' : 'd';
    else if (c === 'ñ') out += 'ɲ';
    else if (c === 'x') out += word === 'méxico' ? 'x' : 'ks';
    else if (c === 'y') out += word === 'y' ? 'i' : !n ? 'j' : 'ʝ';
    else if (/[a-z]/.test(c)) out += c;
  }
  return out;
}
/** Spanish is said as it is written, so its sounds are worked out here: no list to fetch. */
export function sonidos(text: string): string {
  const s = tidy(text.replace(/[–]/g, ' a ')).toLowerCase().normalize('NFC').replace(/\d{1,6}/g, (n) => numero(Number(n)));
  let out = '';
  for (const m of s.matchAll(/[a-zñáéíóúü]+|[;:,.!?¡¿—…"()]+|\s+/g)) {
    if (/^\s/.test(m[0])) out += ' ';
    else if (/^[a-zñáéíóúü]/.test(m[0])) out += palabra(m[0], out.trimEnd());
    else out += m[0];
  }
  return out.replace(/\s+/g, ' ').trim();
}

/** The most sounds the voice takes in one go. */
export const MOST_SOUNDS = 510;

export function ids(sound: string): number[] {
  const vocab = VOCAB as Record<string, number>;
  const list = [...sound].map((c) => vocab[c]).filter((n) => n !== undefined);
  return [0, ...list.slice(0, MOST_SOUNDS), 0];
}
