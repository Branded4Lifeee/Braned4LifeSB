import { untrack } from 'svelte';
import { put, recall } from './host';

/** Something a room keeps on this device. Change it like any object; it saves itself. */
export function keep<T extends object>(key: string, first: T): T {
  const was = recall<Partial<T>>(key, {});
  const s = $state({ ...first, ...was }) as T;
  let last = untrack(() => JSON.stringify(s));
  $effect(() => {
    const now = JSON.stringify(s);
    if (now === last) return;
    last = now;
    put(key, JSON.parse(now));
  });
  return s;
}
