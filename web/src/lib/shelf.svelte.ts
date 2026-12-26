// "My shelf": the pages someone pinned, and the last few they opened. Kept on
// this device only.
import { leaf } from './doors';

const KEY = 'b4l.shelf';
const LAST = 6;

function read(): { pins: string[]; last: string[] } {
  try {
    const got = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    const known = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string' && !!leaf(v)) : []);
    return { pins: known(got.pins), last: known(got.last) };
  } catch {
    return { pins: [], last: [] };
  }
}

export const shelf = $state(read());

function keep() {
  try {
    localStorage.setItem(KEY, JSON.stringify(shelf));
  } catch {
    // Storage is full or off: the shelf lasts as long as the page.
  }
}

export function pin(view: string) {
  shelf.pins = shelf.pins.includes(view) ? shelf.pins.filter((v) => v !== view) : [view, ...shelf.pins];
  keep();
}

/** Called with every page that is opened; pages behind no door are left out. */
export function opened(view: string) {
  if (!leaf(view) || shelf.last[0] === view) return;
  shelf.last = [view, ...shelf.last.filter((v) => v !== view)].slice(0, LAST);
  keep();
}

/** What the shelf shows: pins first, then what was open last. */
export const onShelf = () => [...shelf.pins, ...shelf.last.filter((v) => !shelf.pins.includes(v))].slice(0, Math.max(shelf.pins.length, LAST));
