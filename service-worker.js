const CACHE_NAME = 'markdown-studio-shell-v19';
const APP_SHELL = [
  './',
  'index.html',
  '404.html',
  'manifest.webmanifest',
  'styles/tailwind.generated.css',
  'styles/app.css',
  'styles/highlight-light.css',
  'styles/highlight-dark.css',
  'styles/auth.css',
  'styles/inkforge.css',
  'js/inkforge.js',
  'js/app.js',
  'js/supabase-config.js',
  'js/auth.js',
  'vendor/react.production.min.js',
  'vendor/react-dom.production.min.js',
  'vendor/marked.js',
  'vendor/purify.min.js',
  'vendor/highlight.min.js',
  'vendor/supabase.js',
  'assets/icon.svg',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/apple-touch-icon.png',
  'sample.md'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // One failed precache entry must not block the whole offline shell
      // (addAll is all-or-nothing and used to fail silently).
      .then((cache) => Promise.all(APP_SHELL.map((url) => cache.add(url).catch(() => undefined))))
      .then(() => self.skipWaiting())
      .catch(() => undefined)
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.map((key) => key !== CACHE_NAME ? caches.delete(key) : Promise.resolve())
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          // Never cache an error page as the offline shell.
          if (response && response.ok) {
            const copy = response.clone();
            try {
              const cache = await caches.open(CACHE_NAME);
              await cache.put('index.html', copy);
            } catch (error) { /* offline shell refresh is best-effort */ }
          }
          return response;
        })
        .catch(() => caches.match('index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request).then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined));
        }
        return response;
      });
      if (cached) {
        // Serve instantly, refresh in background: shell fixes reach users
        // on the next load instead of waiting for a cache-version bump.
        event.waitUntil(network.catch(() => undefined));
        return cached;
      }
      return network.catch(() => Response.error());
    })
  );
});
