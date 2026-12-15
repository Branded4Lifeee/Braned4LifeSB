import { describe, expect, it } from 'vitest';
import { blocks, plainText, parseToken } from '../src/lib/siege/answer';

describe('Siege answers on the page', () => {
  it('splits paragraphs, list items, headings and quotes', () => {
    const b = blocks('## Love\n\nGod is love [[1JN.4.8]].\n\n[[q:JHN.3.16]]\n\n- first\n- **second**');
    expect(b.map((x) => x.kind)).toEqual(['h', 'p', 'quote', 'li', 'li']);
    expect(b[2]).toEqual({ kind: 'quote', ref: 'JHN.3.16' });
    const p = b[1] as { parts: unknown[] };
    expect(p.parts).toContainEqual({ t: 'ref', ref: '1JN.4.8' });
    expect((b[4] as { parts: unknown[] }).parts).toContainEqual({ t: 'text', s: 'second', b: true });
  });

  it('keeps words as text, never HTML', () => {
    const b = blocks('<img src=x onerror=alert(1)> [[w:G26]]');
    const parts = (b[0] as { parts: { t: string; s?: string; strong?: string }[] }).parts;
    expect(parts[0]).toEqual({ t: 'text', s: '<img src=x onerror=alert(1)> ' });
    expect(parts[1]).toEqual({ t: 'word', strong: 'G26' });
  });

  it('reads tokens and ranges', () => {
    expect(parseToken('ROM.8.28-30')).toEqual({ code: 'ROM', c1: 8, v1: 28, c2: 8, v2: 30 });
    expect(parseToken('PSA.23')).toEqual({ code: 'PSA', c1: 23, v1: null, c2: 23, v2: null });
    expect(parseToken('nonsense')).toBeNull();
  });

  it('copies as plain text with names', () => {
    expect(plainText('See [[ROM.8.28]].', () => 'Romans 8:28')).toContain('See Romans 8:28.');
  });
});
