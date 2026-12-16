import { describe, expect, it } from 'vitest';
import { parsePath, readPathBody } from '../worker/siege/path';

const books = [
  { id: 43, code: 'JHN', name: 'John', section: 'NT', chapters: 21, canon: 'protestant' as const },
  { id: 45, code: 'ROM', name: 'Romans', section: 'NT', chapters: 16, canon: 'protestant' as const },
];

describe('paths built by Siege', () => {
  it('reads the request', () => {
    expect(readPathBody({ topic: ' grace ', steps: 50 })).toEqual({ topic: 'grace', steps: 12, lang: 'en' });
    expect(readPathBody({ topic: 'x' })).toBeNull();
    expect(readPathBody({ topic: 'hope', steps: 'a', lang: 'es' })?.steps).toBe(7);
  });
  it('reads the lines and leaves out passages that are not there', () => {
    const p = parsePath(
      [
        '**TITLE:** Born again',
        'INTRO: What Jesus told Nicodemus.',
        '- STEP: [[JHN.3.1-21]] | Night visit | Nicodemus comes at night. | What do you need to ask Jesus?',
        'STEP: [[JHN.3.1-21]] | again | dup | dup',
        'STEP: [[XYZ.1.1]] | bad | bad | bad',
        'STEP: [[JHN.30.1]] | bad | bad | bad',
        'STEP: [[ROM.8.28-39]] | Held | Nothing separates us. | Where do you need this today?',
      ].join('\n'),
      books,
    );
    expect(p.title).toBe('Born again');
    expect(p.intro).toBe('What Jesus told Nicodemus.');
    expect(p.steps.map((s) => s.ref)).toEqual(['JHN.3.1-21', 'ROM.8.28-39']);
    expect(p.steps[0]).toEqual({ ref: 'JHN.3.1-21', title: 'Night visit', note: 'Nicodemus comes at night.', question: 'What do you need to ask Jesus?' });
  });
});
