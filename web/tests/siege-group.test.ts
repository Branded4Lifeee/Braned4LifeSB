import { describe, expect, it } from 'vitest';
import { groupNote } from '../worker/siege/prompt';
import { readSermon } from '../worker/siege/index';

describe('small group guides', () => {
  it('are asked for by kind', () => {
    expect(readSermon({ topic: 'hope', kind: 'group' })?.ask.kind).toBe('group');
    expect(readSermon({ topic: 'hope' })?.ask.kind).toBe('sermon');
  });
  it('ask for a session a leader can run', () => {
    const note = groupNote({ lang: 'es', settings: { tradition: null }, ask: { topic: 'hope', passage: 'Romans 5:1-5', audience: 'youth', minutes: 60, kind: 'group' }, today: '2026-12-16' });
    expect(note).toContain('Spanish');
    expect(note).toContain('## Welcome');
    expect(note).toContain('*Leader:*');
    expect(note).toContain('The group: youth.');
    expect(note).toContain('Passage: Romans 5:1-5.');
  });
});
