declare module 'virtual:room-words' {
  /** Chooses the language of the app's copy of the rooms (scripts/rooms.mjs). */
  export function setWords(code: string): Promise<void>;
}
