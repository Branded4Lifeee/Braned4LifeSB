import { describe, expect, it } from 'vitest';
import type { BookName } from '../src/rooms/host';
import { digits, passageIn, personIn, wishOf } from '../src/rooms/spoken';
import { openUp, packUp } from '../src/rooms/easy';
import { readPlain } from '../worker/siege/daily';

const B = (id: number, code: string, name: string, chapters: number) => ({ id, code, name, chapters, section: '' }) as BookName;
const books = [B(1, 'GEN', 'Genesis', 50), B(18, 'JOB', 'Job', 42), B(19, 'PSA', 'Psalms', 150), B(43, 'JHN', 'John', 21), B(45, 'ROM', 'Romans', 16), B(46, '1CO', '1 Corinthians', 16), B(47, '2CO', '2 Corinthians', 13), B(50, 'PHP', 'Philippians', 4), B(62, '1JN', '1 John', 5), B(66, 'REV', 'Revelation', 22)];

describe('the one-button Bible', () => {
  it('knows spoken numbers', () => {
    expect(digits('psalm one hundred and nineteen')).toBe('psalm 119');
    expect(digits('Psalm twenty-three')).toBe('psalm 23');
    expect(digits('john three sixteen')).toBe('john 3 16');
    expect(digits('first corinthians thirteen')).toBe('1 corinthians 13');
  });
  it.each([
    ['Read Psalm 23.', 'PSA 23'],
    ['read me psalm twenty three please', 'PSA 23'],
    ['John 3:16', 'JHN 3 16'],
    ['First John chapter four', '1JN 4'],
    ['second corinthians five', '2CO 5'],
    ['Can you read Philipians 4?', 'PHP 4'],
    ['open revelations', 'REV 1'],
    ['Romans eight', 'ROM 8'],
  ])('%s', (said, want) => {
    const p = passageIn(said, books)!;
    expect([books.find((b) => b.id === p.book)!.code, p.chapter, ...(p.verse ? [p.verse] : [])].join(' ')).toBe(want);
  });
  it('does what was said', () => {
    const go = (x: string) => wishOf(x, books);
    expect(go('Next chapter')).toEqual({ do: 'next' });
    expect(go('Stop.')).toEqual({ do: 'stop' });
    expect(go('Play the radio')).toEqual({ do: 'radio' });
    expect(go('Keep reading')).toEqual({ do: 'go' });
    expect(go('Call my son Mike.')).toEqual({ do: 'call', name: 'son mike' });
    expect(go('What is the weather')).toBeNull();
    expect(passageIn('psalm two hundred', books)).toBeNull();
  });
  it('finds the person', () => {
    const people = [{ name: 'Michael' }, { name: 'Ana Lucía' }];
    expect(personIn('micheal', people)?.name).toBe('Michael');
    expect(personIn('ana', people)?.name).toBe('Ana Lucía');
    expect(personIn('the doctor', people)).toBeUndefined();
  });
});

it('sets up another phone from a link, and takes nothing odd from it', () => {
  const x = { from: 'José', ease: { big: true, start: 'pictures', speed: 0.8, goOn: true }, people: [{ name: 'Ñora', tel: '+1 555 010 0199' }] };
  expect(openUp(packUp(x))).toEqual(x);
  expect(packUp(x)).toMatch(/^[\w-]+$/);
  expect(openUp('zzz')).toBeNull();
  expect(openUp(packUp({ from: '', ease: { start: 'admin', speed: 9 } as never, people: [] }))).toEqual({ from: '', ease: {}, people: [] });
});

it('takes plain words only as short lines', () => {
  expect(readPlain('SAY: David says God takes care of him.\nSAY: He is like a sheep with a good shepherd.\nSAY: He is not afraid.')).toHaveLength(3);
  expect(readPlain('Here is a summary of the chapter.')).toBeNull();
});

it('takes a week’s study only when every part is there', async () => {
  const { readWeek } = await import('../worker/siege/daily');
  const good = 'SUM: God met him on the road.\nSUM: He was not looking for God.\nASK: What did he see on the road?\nASK 2: What does it show about God?\n**ASK**: Where does it touch your week?\nASK: What is hard about it?\nPRAY: Lord, meet us too. Amen.';
  expect(readWeek(good)).toMatchObject({ pray: 'Lord, meet us too. Amen.', ask: { length: 4 } });
  expect(readWeek(good.replace(/PRAY.*/, ''))).toBeNull();
});

it('understands the one-button Bible in Spanish', async () => {
  const { LIBROS } = await import('../src/lib/i18n/libros');
  const libros = Object.entries(LIBROS).map(([code, name], i) => ({ id: i + 1, code, name, chapters: 150 })) as never;
  expect(wishOf('Léeme el salmo veintitrés', libros, true)).toEqual({ do: 'read', place: { book: 19, chapter: 23 } });
  expect(wishOf('Juan tres dieciséis', libros, true)).toEqual({ do: 'read', place: { book: 43, chapter: 3, verse: 16 } });
  expect(wishOf('primera de Corintios trece', libros, true)).toEqual({ do: 'read', place: { book: 46, chapter: 13 } });
  expect(wishOf('salmo ciento diecinueve versículo ciento cinco', libros, true)).toEqual({ do: 'read', place: { book: 19, chapter: 119, verse: 105 } });
  expect(wishOf('Llama a mi hijo', libros, true)).toEqual({ do: 'call', name: 'hijo' });
  expect(wishOf('¡Basta!', libros, true)).toEqual({ do: 'stop' });
  expect(wishOf('sigue leyendo', libros, true)).toEqual({ do: 'go' });
  expect(wishOf('pon la radio', libros, true)).toEqual({ do: 'radio' });
});

it('takes only the letter from the family bridge', async () => {
  const { readBridge } = await import('../worker/siege/daily');
  expect(readBridge('Here it is:\n<letter>\nMija, <b>te quiero</b>.\nPapá\n</letter> I hope this helps')).toBe('Mija, te quiero.\nPapá');
  expect(readBridge('I cannot do that.')).toBeNull();
});

it('has the rooms’ words in Spanish, by the same number the tool uses', async () => {
  const { mark } = await import('../src/rooms/words');
  const { default: es } = await import('../src/rooms/content/es.json');
  const { default: battles } = await import('../src/rooms/content/battles.json');
  expect(mark('Jericho')).toBe('1h3jtpv');
  expect(Object.keys(es)).toContain(mark(battles[0].t));
});
