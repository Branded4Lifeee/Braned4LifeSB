// The thank you jar: one good thing at a time, kept on this device.
import { getValue, setValue } from '../user/store';

export interface Thanks {
  at: number;
  text: string;
}
const KEY = 'thanks';
export const thanks = async () => (await getValue<Thanks[]>(KEY)) ?? [];
export async function addThanks(text: string, at = Date.now()): Promise<Thanks[]> {
  const all = [...(await thanks()), { at, text: text.trim().slice(0, 300) }];
  await setValue(KEY, all);
  return all;
}
export async function dropThanks(at: number): Promise<Thanks[]> {
  const all = (await thanks()).filter((x) => x.at !== at);
  await setValue(KEY, all);
  return all;
}
/** One from the jar, not the one just shown when there is another. */
export function shake(all: Thanks[], last: number | null, random = Math.random): Thanks | null {
  const others = all.length > 1 ? all.filter((x) => x.at !== last) : all;
  return others[Math.floor(random() * others.length)] ?? null;
}
