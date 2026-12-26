// What the pages of "Easy for everyone" share (notes/EASY.md).
import type { Ease } from './host';
import { keep } from './keep.svelte';

export interface Friend { name: string; tel: string }
export interface Easy {
  /** People to call with one tap, at most six. */
  people: Friend[];
  /** The chapter the one-button Bible was last asked for, as "PSA 23". */
  at: string;
}
export const easy = () => keep<Easy>('easy', { people: [], at: '' });
export const dial = (n: string) => n.replace(/[^\d+*#]/g, '');

/** What travels in the link. It stands after the #, so the site is never sent it. */
export interface SetUp { ease: Partial<Ease>; people: Friend[]; from: string }
export function packUp(x: SetUp): string {
  const bytes = new TextEncoder().encode(JSON.stringify([x.from, x.ease, x.people.map((p) => [p.name, p.tel])]));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function openUp(text: string): SetUp | null {
  try {
    const [from, ease, people] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    if (typeof ease !== 'object' || !ease || !Array.isArray(people)) return null;
    const on = (k: string) => (typeof ease[k] === 'boolean' ? { [k]: ease[k] } : {});
    return {
      from: String(from ?? '').slice(0, 40),
      ease: { ...on('big'), ...on('contrast'), ...on('calm'), ...on('goOn'), ...(Number(ease.speed) >= 0.5 && Number(ease.speed) <= 1.5 ? { speed: Number(ease.speed) } : {}), ...(['', 'onebutton', 'pictures'].includes(ease.start) ? { start: ease.start } : {}) },
      people: people.slice(0, 6).filter((p) => Array.isArray(p) && p[0] && dial(String(p[1]))).map((p) => ({ name: String(p[0]).slice(0, 40), tel: String(p[1]).slice(0, 24) })),
    };
  } catch {
    return null;
  }
}
