// Offline support: on install, save every file listed in precache.json.
// After that, files come from the saved copy first (so it works with no internet).
// Bump VERSION when publishing a new version of the app.
const VERSION = 'v6';
const CACHE = `nuha-phonics-${VERSION}`;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const list = await (await fetch('precache.json', { cache: 'no-store' })).json();
    // Add one by one so a single missing file doesn't stop the rest.
    // cache: 'reload' skips the browser's own cache, so the new version
    // never saves old copies of the files.
    await Promise.all(list.map(u => cache.add(new Request(u, { cache: 'reload' })).catch(() => null)));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(e.request);
      if (res.ok && new URL(e.request.url).origin === location.origin) cache.put(e.request, res.clone());
      return res;
    } catch (err) {
      return new Response('', { status: 504 });
    }
  })());
});
