// Network first: online visitors always get the current version, the cache is used only without a connection.
const CACHE = 'reimaage-v1';
const LIMIT = 80;
// Readers of rare formats weigh several megabytes, so they are kept only after their first use.
const LARGE = /\/(pdf|wasm-bundle|libheif|corel|UTIF)/;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const page = await fetch('/', { cache: 'no-cache' });
    await cache.put('/', page.clone());
    // Follow the file names mentioned in the page, scripts and styles: this also covers fonts, the worker and lazy parts.
    const seen = new Set();
    const visit = async (text) => {
      const found = [...text.matchAll(/[\w-]+\.(?:js|css|woff2)\b/g)].map((m) => `/assets/${m[0]}`).filter((u) => !seen.has(u) && !LARGE.test(u));
      found.forEach((u) => seen.add(u));
      await Promise.all(found.map(async (url) => {
        const response = await fetch(url);
        // Names that only look like files of this site come back as a page or an error.
        if (!response.ok || (response.headers.get('content-type') ?? '').includes('text/html')) return;
        await cache.put(url, response.clone());
        if (!url.endsWith('.woff2')) await visit(await response.text());
      }));
    };
    await visit(await page.text());
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = request.mode === 'navigate' ? '/' : request;
    try {
      const response = await fetch(request);
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(cache.put(key, copy).then(async () => {
          const keys = (await cache.keys()).filter((k) => new URL(k.url).pathname !== '/');
          await Promise.all(keys.slice(0, Math.max(0, keys.length - LIMIT)).map((k) => cache.delete(k)));
        }));
      }
      return response;
    } catch (error) {
      const cached = await cache.match(key, { ignoreVary: true });
      if (cached) return cached;
      throw error;
    }
  })());
});
