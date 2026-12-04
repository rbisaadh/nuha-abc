// Offline support. precache.json lists every file the app needs, with a short
// hash of each. A new version only downloads the files whose hash changed;
// everything else is copied from the saved copy of the old version. If the
// download is cut off (the iPad closes the app), the next try carries on
// where it stopped.
//
// VERSION is written by tools/build-precache.js — run it before publishing.
const VERSION = '2026-12-04.9079b1ca';
const PREFIX = 'nuha-phonics-';
const CACHE = PREFIX + VERSION;
const HASHES = 'sw-hashes.json'; // stored in each cache: { path: hash } of what it holds
const PARALLEL = 6;

async function readHashes(cache) {
  const r = await cache.match(HASHES);
  try { return r ? await r.json() : {}; } catch { return {}; }
}
const saveHashes = (cache, h) => cache.put(HASHES, new Response(JSON.stringify(h), { headers: { 'Content-Type': 'application/json' } }));

async function tell(msg) {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(msg);
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const m = await (await fetch('precache.json', { cache: 'no-store' })).json();
    // The list must belong to this version of sw.js (both are published together).
    if (m.version !== VERSION) throw new Error(`precache.json is ${m.version}, sw.js is ${VERSION}`);
    const cache = await caches.open(CACHE);
    const have = await readHashes(cache);
    const olds = [];
    for (const k of await caches.keys()) {
      if (k === CACHE || !k.startsWith(PREFIX)) continue;
      const c = await caches.open(k);
      olds.push({ c, h: await readHashes(c) });
    }
    const todo = Object.entries(m.files);
    let done = 0, fetched = 0, sinceSave = 0;
    const one = async ([path, hash]) => {
      if (have[path] !== hash || !(await cache.match(path))) {
        let res = null, net = false;
        for (const o of olds) if (o.h[path] === hash && (res = await o.c.match(path))) break;
        if (!res) {
          res = await fetch(new Request(path, { cache: 'reload' }));
          if (!res.ok) throw new Error(`${path}: ${res.status}`);
          fetched++; net = true;
        }
        await cache.put(path, res);
        have[path] = hash;
        // Note what is saved: after every download (so a cut-off update never
        // downloads it twice), and every 20 copies.
        if (net || ++sinceSave >= 20) { sinceSave = 0; await saveHashes(cache, have); }
      }
      done++;
      if (done % 10 === 0 || done === todo.length) tell({ type: 'sw-progress', version: VERSION, done, total: todo.length });
    };
    const queue = todo.slice();
    await Promise.all(Array.from({ length: PARALLEL }, async () => { while (queue.length) await one(queue.shift()); }))
      .finally(() => saveHashes(cache, have));
    tell({ type: 'sw-ready', version: VERSION, fetched });
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'version') e.source?.postMessage({ type: 'sw-version', version: VERSION });
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || url.pathname.endsWith('/sw.js')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      return await fetch(e.request);
    } catch (err) {
      return new Response('', { status: 504 });
    }
  })());
});
