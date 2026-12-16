import { describe, expect, it } from 'vitest';
import { momentsOf, profileOf, whoOf, treesNaming } from '../src/lib/profile';

const body =
  'Moses’ older brother, Aaron (see <a r="2.6.20">Exod 6:20</a>; <a r="2.7.7">7:7</a>), played a crucial role. He first appears later.\n# Priest\nIn <a r="3.8.1">Lev 8:1</a> and <a r="58.5.4">Heb 5:4</a>, and <a r="2.6.2">Exod 6:2</a>.';

describe('profiles', () => {
  it('keeps one passage per chapter, earliest verse, in Bible order', () => {
    expect(momentsOf(body)).toEqual([
      { book: 2, chapter: 6, verse: 2 },
      { book: 2, chapter: 7, verse: 7 },
      { book: 3, chapter: 8, verse: 1 },
      { book: 58, chapter: 5, verse: 4 },
    ]);
  });
  it('takes the first sentence without its references', () => {
    expect(whoOf(body)).toBe('Moses’ older brother, Aaron, played a crucial role.');
  });
  it('counts books and testaments', () => {
    const p = profileOf(body);
    expect(p.books).toEqual([2, 3, 58]);
    expect(p.testaments).toBe('both');
  });
  it('finds the trees that name them', () => {
    const trees = [{ title: 'Levi', rows: [{ n: 'Aaron', t: 'The first high priest.' }] }, { title: 'Adam', rows: [{ n: 'Seth' }] }];
    expect(treesNaming('Aaron', trees).map((x) => [x.tree.title, x.note])).toEqual([['Levi', 'The first high priest.']]);
  });
});
