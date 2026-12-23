// Keeps Siege's voice and ears (siege-engine.html) working with no connection,
// so a sermon can be written down in a church without signal. It minds that
// one page alone, which only the Android app opens (src/engine.svelte.ts).
const KEPT = 'siege-engine-1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

/** The page as it is now; when it changed, what the old one used goes. */
async function page(request) {
  const cache = await caches.open(KEPT);
  const old = await cache.match(request, { ignoreSearch: true });
  try {
    const now = await fetch(request);
    if (!now.ok) return old ?? now;
    const text = await now.clone().text();
    if (old && (await old.clone().text()) !== text) for (const key of await cache.keys()) await cache.delete(key);
    await cache.put(request, now.clone());
    return now;
  } catch {
    return old ?? Response.error();
  }
}

async function part(request) {
  const cache = await caches.open(KEPT);
  const old = await cache.match(request, { ignoreVary: true });
  if (old) return old;
  const now = await fetch(request);
  if (now.ok) await cache.put(request, now.clone()).catch(() => {});
  return now;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else if (/^\/StudyBible\/(assets\/|data\/books\.json)/.test(url.pathname)) event.respondWith(part(request));
});
