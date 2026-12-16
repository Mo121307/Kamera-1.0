const SHELL_CACHE = 'vogelbuch-shell-v29';
const RUNTIME_CACHE = 'vogelbuch-runtime-v1';
const IMAGE_CACHE = 'vogelbuch-images-v1';
const SHELL = ['./','./index.html','./manifest.json','./album.css?v=28','./familie.css?v=5','./design.css?v=22','./vogelbuch-revolut.css?v=3','./vogelbuch-plus.js?v=1','./album.js?v=53','./vogeldetektor.js?v=5','./vogelerkennung.js?v=17','./img/feder.svg','./img/app-icon.svg','./img/app-icon-192.png','./img/app-icon-512.png','./img/waldvogel.webp'];
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(SHELL_CACHE);
  await cache.addAll(SHELL.map(path => new URL(path, self.registration.scope)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith('vogelbuch-') && ![SHELL_CACHE, IMAGE_CACHE, RUNTIME_CACHE].includes(name)).map(name => caches.delete(name)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const runtimePrefix = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
  if (url.href.startsWith(runtimePrefix)) {
    event.respondWith((async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && response.type !== 'opaque') { try { await cache.put(request, response.clone()); } catch {} }
      return response;
    })());
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const index = new URL('./index.html', self.registration.scope);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(index, response.clone());
        return response;
      } catch {
        return await cache.match(request) || await cache.match(index) || Response.error();
      }
    })());
    return;
  }
  if (/\/assets\/[^/]+\.(?:png|webp)$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(IMAGE_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) {
          await cache.put(request, response.clone());
          const keys = await cache.keys();
          for (const old of keys.slice(0, Math.max(0, keys.length - 28))) await cache.delete(old);
        }
        return response;
      } catch { return Response.error(); }
    })());
    return;
  }
  if (SHELL.some(path => url.href === new URL(path, self.registration.scope).href)) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      } catch { return await cache.match(request) || Response.error(); }
    })());
  }
});
