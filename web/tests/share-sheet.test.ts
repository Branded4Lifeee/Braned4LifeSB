import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { creationOf } from '../src/lib/share/creation';
import { LOOKS } from '../src/lib/share/looks';

describe('what a shared text becomes', () => {
  it('sets a verse with its reference', () => {
    expect(creationOf('Jesus wept.\n— John 11:35')).toMatchObject({ words: 'Jesus wept.', reference: 'John 11:35', link: undefined });
  });
  it('sets a title, with its link beside the picture', () => {
    expect(creationOf('Who then is this?\nhttps://branded4life.net/s/aB3')).toMatchObject({ words: 'Who then is this?', reference: '', link: 'https://branded4life.net/s/aB3' });
    expect(creationOf('Open it here: https://b.net/x')?.words).toBe('Open it here');
    expect(creationOf('Ruth\nListen to this one\nhttps://b.net/x')?.words).toBe('Ruth. Listen to this one');
  });
  it('leaves lists, codes, bare links, long letters and puzzles as they are', () => {
    for (const s of ['Milk\nBread', '4821-77', 'https://b.net/x', 'a\nb\nc\nhttps://b.net/x', `${'word '.repeat(80)}\nhttps://b.net/x`, 'Puzzle 4/6\n🟩⬛\nhttps://b.net/x', 'a https://b.net/x https://b.net/y']) expect(creationOf(s)).toBeNull();
  });
  it('offers the looks the app offers, in the same order', () => {
    const dart = readFileSync('../lib/share/share_sheet.dart', 'utf8');
    const app = [...dart.matchAll(/^  \(ArtBackdrop\.(\w+), ArtLayout\.(\w+), ArtFace\.(\w+)\)/gm)].map((m) => m.slice(1));
    expect(app).toEqual(LOOKS.map((l) => [l.backdrop, l.layout, l.face]));
  });
});
