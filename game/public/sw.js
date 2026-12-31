/* Offline play for the web build. Registered as sw.js?v=<bundle hash>, so every build installs its own
   complete cache. A new worker waits until no page of the old build is open; pages always try the network first. */
const CACHE = `oozle-${new URL(location.href).searchParams.get('v') || 'dev'}`;
const ROOT = new URL('./', location.href).href;
const EXTRA = ['manifest.webmanifest', 'favicon.svg', 'icon-192.png', 'apple-touch-icon.png'];

/** Follows every hashed asset named by the page, its scripts and its styles. */
async function crawl(cache) {
  const seen = new Set([ROOT]);
  const queue = [ROOT];
  while (queue.length) {
    const url = queue.shift();
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    await cache.put(url, res.clone());
    if (url !== ROOT && !/\.(js|css)$/.test(url)) continue;
    const text = await res.text();
    const found = [...text.matchAll(/assets\/[\w.@-]+\.\w+/g)].map((m) => new URL(m[0], ROOT).href);
    const siblings = [...text.matchAll(/["'`(]\.\/([\w.@-]+\.(?:js|css|woff2?|png|svg|webp))["'`)]/g)].map((m) => new URL(m[1], url).href);
    for (const next of [...found, ...(url === ROOT ? [] : siblings)]) if (!seen.has(next)) { seen.add(next); queue.push(next); }
  }
  await Promise.all(EXTRA.map((f) => cache.add(ROOT + f).catch(() => {})));
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(crawl).catch(async (err) => { await caches.delete(CACHE); throw err; }));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('oozle-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function page(request) {
  const saved = (await caches.open(CACHE)).match(ROOT);
  const live = fetch(request);
  live.catch(() => {});
  try {
    const slow = new Promise((r) => setTimeout(r, 4000)).then(() => saved);
    return (await Promise.race([live, slow])) || (await live);
  } catch (err) {
    const hit = await saved;
    if (hit) return hit;
    throw err;
  }
}
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(ROOT) || request.url.includes('/sw.js')) return;
  if (request.mode === 'navigate') { e.respondWith(page(request)); return; }
  e.respondWith(caches.match(request, { cacheName: CACHE, ignoreSearch: true }).then((hit) => hit || fetch(request)));
});
