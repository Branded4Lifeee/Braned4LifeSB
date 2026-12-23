// What the games ask of whatever shows them: the website's page
// (lib/Games.svelte) or the app's window (app.ts, inside lib/games/).
export interface Place {
  book: number;
  chapter: number;
  verse?: number;
}
export interface Host {
  t(text: string, vars?: Record<string, string | number>): string;
  /** An engraving's address. */
  art(n: number, large: boolean): string;
  /** One of the app's recordings (assets/sounds), as its mp3. */
  sound(name: string): Promise<ArrayBuffer>;
  /** What was saved, as text; null at first. */
  state: string | null;
  save(state: string): void;
  /** Chapters read, as "book.chapter" and when. */
  read: Record<string, number>;
  /** Whether a prayer was written or a verse learned in the last week. */
  prayed: boolean;
  learned: boolean;
  open(place: Place): void;
  close(): void;
  /** The address changed to this game, or to the hall. */
  went(key: string | null): void;
  say(text: string, lang: string, rate: number): Promise<void>;
  hush(): void;
  share(text: string): Promise<boolean>;
  buzz(ms: number): void;
  calm: boolean;
}

export let host: Host;
export const setHost = (h: Host) => void (host = h);
export const t = (text: string, vars?: Record<string, string | number>) => host.t(text, vars);
/** Marks a text for translation where it is written, to be shown with t() later. */
export const msg = (text: string) => text;
