// The verse a clip was asked for from, handed from the reader to the page.
import type { Place } from '../settings.svelte';

let asked: Place | null = null;
export const clipOf = (p: Place) => {
  asked = p;
};
export function takeClip(): Place | null {
  const p = asked;
  asked = null;
  return p;
}
