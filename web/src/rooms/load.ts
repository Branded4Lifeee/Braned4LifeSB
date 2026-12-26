// Each room is its own small file, fetched when it is opened. The app has its
// own way of doing that (scripts/rooms.mjs), as it opens files, not addresses.
import type { Component } from 'svelte';
const FILES = import.meta.glob<{ default: Component }>('./pages/*.svelte');
const BY_KEY = Object.fromEntries(Object.entries(FILES).map(([path, get]) => [path.slice(8, -7).toLowerCase(), get]));
export const loadPage = async (key: string): Promise<Component | null> => (BY_KEY[key] ? (await BY_KEY[key]()).default : null);
