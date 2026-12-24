// Voices on verses (worker/said.ts): what this person may hear, fetched once
// and kept while the page is open, so the reader can light the verses.
import { accountState } from '../user/account.svelte';
import { ask } from './api';

export interface Voice { id: string; convo: string; group: string; by: string; colour: number; mine: boolean; lead: boolean; when: number; book: number; chapter: number; verse: number; secs: number; ok: boolean }
export const said = $state({ loaded: false, groups: [] as { id: string; title: string; lead: boolean }[], voices: [] as Voice[] });
let at = 0;

export async function loadSaid(now = false) {
  if (accountState.status !== 'in') return;
  if (!now && Date.now() - at < 5 * 60_000) return;
  at = Date.now();
  const r = await ask<{ groups: typeof said.groups; said: Voice[] }>('GET', 'said');
  said.groups = r.groups;
  said.voices = r.said;
  said.loaded = true;
}
/** The verses of a chapter that someone has spoken on. */
export const spokenOn = (book: number, chapter: number) => new Set(accountState.status === 'in' ? said.voices.filter((v) => v.ok && v.book === book && v.chapter === chapter).map((v) => v.verse) : []);
