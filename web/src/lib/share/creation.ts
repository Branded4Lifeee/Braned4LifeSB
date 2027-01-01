// What goes on a shared picture, and what goes beside it. The app does the
// same in lib/share/creation.dart.
export interface Creation {
  /** The words on the picture. */
  words: string;
  /** Set under the words; empty where there is none. */
  reference: string;
  /** All of it as plain text, for "Just the words". */
  text: string;
  /** Goes along beside the picture, so that it can still be tapped. */
  link?: string;
}

/**
 * Reads a text that was going out by itself: a verse with its reference, or a
 * few words with a link. Null for what is better sent as it is: a list, a
 * code, a long letter, a puzzle's squares.
 */
export function creationOf(text: string): Creation | null {
  const links = text.match(/https?:\/\/\S+/g) ?? [];
  const lines = text.replace(/https?:\/\/\S+/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (!lines.length || links.length > 1 || /[\u{2B1B}\u{2B1C}\u{1F7E5}-\u{1F7EB}]/u.test(text)) return null;
  let reference = '';
  if (lines.length > 1 && lines.at(-1)!.startsWith('— ')) reference = lines.pop()!.slice(2);
  else if (!links.length) return null;
  if (lines.length > 2) return null;
  lines.push(lines.pop()!.replace(/\s*:$/, ''));
  const words = lines.map((l, i) => (i < lines.length - 1 && /[\p{L}\p{N}]$/u.test(l) ? `${l}.` : l)).join(' ');
  if (words.length > 320 || !/\p{L}/u.test(words)) return null;
  return { words, reference, text, link: links[0] };
}
