// The memory house: photos of a home in order, each holding a verse. The
// photos are kept by name on this device and are never sent anywhere.
import { host, placeOf, type Place } from './host';

export interface Room {
  /** The photo's name among the kept files. */
  photo: string;
  /** Where the verse stands, from 0 to 1 across and down. */
  x: number;
  y: number;
  /** "PSA 23:1", and the verse it ends on when it holds more than one. */
  ref: string;
  to: number;
}
export interface House {
  rooms: Room[];
}
export const MOST_ROOMS = 10;

export const placesOf = (r: Room): Place[] => {
  const p = placeOf(r.ref);
  return p?.verse ? Array.from({ length: Math.max(1, r.to - p.verse + 1) }, (_, i) => ({ ...p, verse: p.verse! + i })) : [];
};
/** The words a room holds. */
export async function wordsIn(r: Room): Promise<string> {
  const ps = placesOf(r);
  if (!ps.length) return '';
  const all = await host.verses(ps[0].book, ps[0].chapter);
  return all.filter((v) => ps.some((p) => p.verse === v.n)).map((v) => v.text).join(' ');
}
/** A passage shared out over so many rooms, in order and as evenly as it goes. */
export function shareOut(from: number, to: number, rooms: number): [number, number][] {
  const verses = to - from + 1;
  const n = Math.min(rooms, verses);
  return Array.from({ length: n }, (_, i) => [from + Math.floor((i * verses) / n), from + Math.floor(((i + 1) * verses) / n) - 1]);
}

/** A photo made small enough to keep; the place it was taken is left behind. */
export async function small(file: Blob, most = 1280): Promise<Blob> {
  const full = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, most / Math.max(full.width, full.height));
  const c = document.createElement('canvas');
  c.width = Math.round(full.width * k);
  c.height = Math.round(full.height * k);
  c.getContext('2d')!.drawImage(full, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('picture'))), 'image/jpeg', 0.82));
}
