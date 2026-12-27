// Numbers as words: Gravel trips on digits. lib/siege/voice/spoken.dart does
// the same in the app.
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const ODD: Record<string, string> = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };

export function numberWords(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` ${numberWords(n % 100)}` : ''}`;
  for (const [size, name] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']] as const)
    if (n >= size) return `${numberWords(Math.floor(n / size))} ${name}${n % size ? ` ${numberWords(n % size)}` : ''}`;
  return String(n);
}

/** 1611 as sixteen eleven, 1905 as nineteen oh five. */
function yearWords(n: number): string {
  const [a, b] = [Math.floor(n / 100), n % 100];
  return `${numberWords(a)} ${b === 0 ? 'hundred' : b < 10 ? `oh ${ONES[b]}` : numberWords(b)}`;
}

function orderWords(n: number): string {
  const words = numberWords(n);
  const last = words.split(/[ -]/).pop()!;
  return words.slice(0, words.length - last.length) + (ODD[last] ?? (last.endsWith('y') ? `${last.slice(0, -1)}ieth` : `${last}th`));
}

export function inWords(s: string): string {
  return s
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/\d{13,}/g, (d) => [...d].map((x) => ONES[+x]).join(' '))
    .replace(/(\d+)(st|nd|rd|th)\b/g, (_, n) => orderWords(+n))
    .replace(/(\d+)%/g, '$1 percent')
    .replace(/(\d+)\.(\d+)/g, (_, a, b) => `${numberWords(+a)} point ${[...b].map((x: string) => ONES[+x]).join(' ')}`)
    .replace(/(\d+)\s*[–-]\s*(?=\d)/g, '$1 to ')
    .replace(/\b1[1-9]\d\d\b(?! (?:years|people|men|cubits|talents|shekels))/g, (y) => yearWords(+y))
    .replace(/(\d+)(?=\p{L})/gu, '$1 ')
    .replace(/\d+/g, (n) => numberWords(+n));
}
