// Ask a real person: a Siege answer sent to someone in Messages, and what they
// said, pinned beside the answer (notes/BESIDE.md).
import { myAsks, type Asked } from '../messages.svelte';

/** Marks one answer: its conversation and when it was given, the same on every device of the account. */
export const askKey = (conversation: string, at: number) => `${conversation}:${at}`;

const KEY = 'b4l.siege.asks';
function kept(): Record<string, Asked[]> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}
export const asked = $state({ byKey: kept() });

let last = 0;
export async function loadAsks(fresh = false) {
  if (!fresh && Date.now() - last < 20_000) return;
  last = Date.now();
  const got = await myAsks().catch(() => null);
  if (!got) return;
  // Replies stay beside the answer even after the newest forty.
  const next = { ...asked.byKey };
  for (const key of new Set(got.asks.map((a) => a.key))) next[key] = got.asks.filter((a) => a.key === key);
  asked.byKey = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* No storage. */
  }
}
