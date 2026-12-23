// The service worker: the study Bible keeps working with no connection.
// Made at build time (vite.config.ts fills in the version and the file list).
//
// - The app itself (scripts, styles, fonts, icons) is kept when this version
//   is installed, and swapped for the next version only when the reader agrees.
// - Pages: the network first, else the kept app page, so every address opens.
// - Data (chapters, plans, the lexicon...): the kept copy at once, refreshed in
//   the background, so a chapter read once opens instantly and offline.
// - Nothing is kept from the server's checks (api/) or from failed answers.

const VERSION = __VERSION__;
const APP_FILES = __APP_FILES__;
const SHELL = `shell-${VERSION}`;
const DATA = 'data-1';
const BASE = '/StudyBible/';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll([BASE, ...APP_FILES.map((f) => BASE + f)])));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key.startsWith('shell-') && key !== SHELL) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'update') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
  const path = url.pathname.slice(BASE.length);
  if (path.startsWith('api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(BASE, { cacheName: SHELL, ignoreVary: true })) ?? Response.error()),
    );
    return;
  }

  if (path.startsWith('data/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(DATA);
        const kept = await cache.match(request, { ignoreVary: true });
        const fresh = fetch(request)
          .then((r) => {
            if (r.ok) void cache.put(request, r.clone());
            return r;
          })
          .catch(() => null);
        if (kept) {
          event.waitUntil(fresh);
          return kept;
        }
        return (await fresh) ?? Response.error();
      })(),
    );
    return;
  }

  // What makes Siege's voice: kept the first time it is used.
  if (/^assets\/(ort-wasm|speaker\.worker)/.test(path)) {
    event.respondWith(
      (async () => {
        const kept = await caches.match(request, { ignoreVary: true });
        if (kept) return kept;
        const r = await fetch(request);
        if (r.ok) {
          const copy = r.clone();
          event.waitUntil(caches.open(SHELL).then((c) => c.put(request, copy)).catch(() => {}));
        }
        return r;
      })(),
    );
    return;
  }

  // ignoreVary: a module script asks with an Origin header the kept copy lacks.
  event.respondWith(caches.match(request, { ignoreVary: true }).then((kept) => kept ?? fetch(request)));
});

// Notifications (worker/push.ts). Nothing is shown for a conversation that is
// open in front of the reader already.
self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let note = {};
      try {
        note = event.data.json();
      } catch {
        /* Shown without words below: a browser wants something for every push. */
      }
      const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (note.open && open.some((c) => c.focused && new URL(c.url).pathname === BASE + note.open)) return;
      await self.registration.showNotification(note.title || 'Branded 4 Life', {
        body: note.body || '',
        tag: note.tag,
        renotify: !!note.tag,
        icon: `${BASE}icons/icon-192.png`,
        data: { open: note.open || '' },
      });
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(BASE + (event.notification.data?.open ?? ''), location.origin);
  // Only ever a page of this site.
  if (url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const here = open.find((c) => new URL(c.url).pathname.startsWith(BASE));
      if (here) {
        await here.focus();
        here.postMessage({ open: url.pathname });
      } else await self.clients.openWindow(url.href);
    })(),
  );
});
