// What every Share button calls. The sheet with the pictures is fetched when
// it is first opened.
import { mount, unmount } from 'svelte';
import type { Place } from '../settings.svelte';
import { creationOf, type Creation } from './creation';

export interface More {
  /** Chooses the engraving. */
  place?: Place | null;
  /** Makes a video of the verse. */
  onclip?: () => void;
}

/** Offers the words as a picture, a video or plain words; done when the sheet closes. */
export async function shareCreation(creation: Creation, more: More = {}): Promise<void> {
  const Sheet = (await import('./ShareSheet.svelte')).default;
  await new Promise<void>((done) => {
    const sheet = mount(Sheet, { target: document.body, props: { creation, ...more, onclose: () => { void unmount(sheet); done(); } } });
  });
}

/** Sends the words by themselves, or copies them. True when copied. */
export async function shareWords(text: string): Promise<boolean> {
  try {
    if (navigator.share) return await navigator.share({ text }), false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Shares [text]: on a picture where it suits one, else as it is. True when copied. */
export async function shareText(text: string): Promise<boolean> {
  const creation = creationOf(text);
  if (!creation) return shareWords(text);
  await shareCreation(creation);
  return false;
}

/** Shares a link under its title. */
export const shareLink = (title: string, link: string, text = `${title}\n${link}`) => shareCreation({ words: title, reference: '', text, link });
