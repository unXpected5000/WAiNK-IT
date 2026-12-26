// Offline support. Models are cached by ml-worker.js itself, so this leaves /models/ alone.
const CACHE = 'shell-%BUILD%';
const FILES = %FILES%;
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('shell-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/models/') && !url.pathname.endsWith('manifest.json')) return;
  // Network first, so a new deploy shows up straight away; the cache covers being offline.
  e.respondWith(
    fetch(e.request).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) ?? (e.request.mode === 'navigate' ? caches.match('./') : Response.error())),
  );
});
