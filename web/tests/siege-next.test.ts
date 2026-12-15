import { describe, expect, it } from 'vitest';
import { splitNext } from '../worker/siege/next';

describe('splitNext', () => {
  it('cuts the last NEXT line off and keeps up to three questions', () => {
    const r = splitNext('Grace is a gift [[EPH.2.8]].\n\nNEXT: What is faith? | How do I receive grace? | Is grace earned? | Extra?');
    expect(r.text).toBe('Grace is a gift [[EPH.2.8]].');
    expect(r.next).toEqual(['What is faith?', 'How do I receive grace?', 'Is grace earned?']);
  });
  it('accepts bold markers and drops verse tokens and empty items', () => {
    const r = splitNext('Answer.\n**Next:** Read [[ROM.8]] next? |  | What about Romans 9?');
    expect(r.text).toBe('Answer.');
    expect(r.next).toEqual(['Read  next?', 'What about Romans 9?']);
  });
  it('leaves an answer without the line alone', () => {
    expect(splitNext('Just an answer.')).toEqual({ text: 'Just an answer.', next: [] });
  });
});
