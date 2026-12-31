const CACHE_NAME = 'markdown-studio-shell-v39';
// Auth chain (vendor/supabase.js + js/auth.js) is deliberately absent:
// guests never download it; the fetch handler runtime-caches it after
// the first real sign-in load, so offline sign-in still works after.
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
  'vendor/react.production.min.js',
  'vendor/react-dom.production.min.js',
  'vendor/marked.js',
  'vendor/purify.min.js',
  'vendor/highlight.min.js',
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
      .then((cache) => Promise.all(APP_SHELL.map((url) =>
        // A plain cache-add would happily store an SPA-fallback index.html
        // (200 text/html) as js/app.js; SWR then serves HTML to the
        // script tag forever. Validate like the runtime handler, bypass
        // a stale HTTP cache, and never store a redirected response
        // (a sign-in page) under a shell/asset URL.
        fetch(url, { cache: 'reload' }).then((response) => {
          const contentType = (response && response.headers.get('content-type')) || '';
          const isPage = url === './' || url === 'index.html' || url === '404.html';
          const htmlForAsset = /text\/html/i.test(contentType) && !/\.md$/i.test(url) && !isPage;
          // Pages must BE html too: a 200 text/plain deploy error stored
          // as index.html became the offline shell (GSpace parity).
          if (response && response.ok && response.status === 200 && !response.redirected && !htmlForAsset && (!isPage || /text\/html/i.test(contentType))) {
            return cache.put(url, response).then(() => true);
          }
          return false;
        }).catch(() => false))))
      .then((stored) => {
        // If the shell itself could not be precached (deploy mid-flight,
        // flaky network), fail this install instead of activating: the
        // old SW + its good cache stay in charge, and activate() below
        // would otherwise delete that cache and strand offline launches.
        // Critical assets too: index alone activating deletes the old
        // cache that still had a working app.js (deploy mid-flight).
        const critical = ['index.html', 'js/app.js', 'js/inkforge.js', 'vendor/react.production.min.js', 'vendor/react-dom.production.min.js', 'vendor/marked.js', 'vendor/purify.min.js', 'styles/inkforge.css'];
        if (!critical.every((u) => stored[APP_SHELL.indexOf(u)])) throw new Error('shell precache failed');
        return self.skipWaiting();
      })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    // CacheStorage is origin-wide and github.io is shared with every
    // other project site: only ever delete our own shell caches.
    caches.keys().then((keys) => Promise.allSettled(
      keys.filter((key) => key.startsWith('markdown-studio-shell-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key))
    )).catch(() => undefined).then(() => self.clients.claim())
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
    // Only this app's own shell path counts: any trailing-slash path
    // (docs/, another folder) used to overwrite the offline shell with
    // that page, and unknown folders served the app offline, not 404.
    var scopePath = new URL(self.registration.scope).pathname;
    var shellPath = url.pathname === scopePath || url.pathname === scopePath + 'index.html';
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          // A 5xx (or a missing-shell 404) on the shell path must not
          // strand the installed app on a deploy error page when a good
          // shell is cached (GSpace v15 parity).
          if (shellPath && (response.status >= 500 || response.status === 404)) {
            const own = await caches.open(CACHE_NAME);
            const shell = (await own.match('index.html')) || (await own.match('./'));
            if (shell) return shell;
          }
          // A 5xx on an unknown path is a deploy error, not content:
          // the styled 404 (real 404 status) beats the raw error page.
          if (!shellPath && response.status >= 500) {
            const own = await caches.open(CACHE_NAME);
            const notFound = await own.match('404.html');
            if (notFound) return new Response(notFound.body, { status: 404, headers: notFound.headers });
          }
          // Never cache an error page as the offline shell, and only the
          // shell path itself may become it: navigating to sample.md or an
          // OAuth return (?code=) must not overwrite / leak into the shell.
          if (response && response.ok && response.status === 200 && !response.redirected && shellPath && !url.search && /text\/html/i.test(response.headers.get('content-type') || '')) {
            const copy = response.clone();
            try {
              const cache = await caches.open(CACHE_NAME);
              await cache.put('index.html', copy);
            } catch (error) { /* offline shell refresh is best-effort */ }
          }
          return response;
        })
        .catch(async () => {
          // Offline: the shell only for shell paths; other navigations
          // (sample.md, unknown paths) get the styled 404, not the app.
          const own = await caches.open(CACHE_NAME);
          if (shellPath) return (await own.match('index.html')) || (await own.match('./')) || Response.error();
          // Direct navigation to 404.html itself is that page (200),
          // not an unknown path replayed with a 404 status.
          if (url.pathname === scopePath + '404.html') return (await own.match('404.html')) || Response.error();
          const notFound = await own.match('404.html');
          // The cached 404 page was stored with status 200; replaying it
          // as-is told the browser (and any checker) the path exists.
          return notFound
            ? new Response(notFound.body, { status: 404, headers: notFound.headers })
            : Response.error();
        })
    );
    return;
  }

  // Runtime-cache static assets only (incl. the lazy auth chain): a
  // same-origin data GET must never be stored and replayed stale.
  if (!/\.(?:js|css|png|svg|ico|woff2?|webmanifest|md)$/i.test(url.pathname)) return;
  // Range requests go to the network untouched: a cached full response
  // must not answer one (media seeking breaks), and a 206 must not be
  // stored as if it were the whole asset.
  if (request.headers.has('range')) return;
  // An explicit no-cache/no-store/reload fetch must not be answered
  // with the stale-while-revalidate copy.
  if (request.cache === 'no-store' || request.cache === 'no-cache' || request.cache === 'reload') return;
  event.respondWith(
    // Own cache only: caches.match() searches every cache on this shared
    // github.io origin. Key by pathname so ?v= variants cannot grow the
    // cache unboundedly with copies of the same asset.
    caches.open(CACHE_NAME).then((cache) => cache.match(url.pathname)).then((cached) => {
      // only-if-cached means cache-or-fail (GSpace parity): never fall
      // through to a network fetch the caller explicitly ruled out.
      if (!cached && request.cache === 'only-if-cached') return Response.error();
      const network = fetch(request).then((response) => {
        // A host SPA-fallback answering a missing .js/.css with
        // index.html (200, text/html) must not be cached as that asset:
        // SWR would keep serving HTML to a <script> tag.
        const contentType = (response && response.headers.get('content-type')) || '';
        const htmlForAsset = /text\/html/i.test(contentType) && !/\.md$/i.test(url.pathname);
        // A ?v= variant must not poison the canonical pathname entry,
        // and a redirected response belongs to a different URL than
        // the pathname key it would be stored under.
        if (response && response.status === 200 && !response.redirected && !htmlForAsset && !url.search) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then(async (cache) => {
            await cache.put(url.pathname, copy);
            // Runtime entries otherwise grow forever under one SW
            // version; keep the newest ~120 non-shell entries.
            const keys = await cache.keys();
            const shellPaths = APP_SHELL.map((u) => new URL(u, self.registration.scope).pathname);
            const runtime = keys.filter((req) => !shellPaths.includes(new URL(req.url).pathname));
            for (const req of runtime.slice(0, Math.max(0, runtime.length - 120))) {
              await cache.delete(req).catch(() => undefined);
            }
          }).catch(() => undefined));
        }
        return response;
      });
      if (cached && !url.search) {
        // Serve instantly, refresh in background: shell fixes reach users
        // on the next load instead of waiting for a cache-version bump.
        event.waitUntil(network.catch(() => undefined));
        return cached;
      }
      // A ?v= variant asked for a specific version: answering with the
      // canonical pathname copy served the stale asset the variant was
      // meant to bypass (and the variant never refreshed the cache).
      // Network first, canonical copy only as the offline fallback.
      return network.catch(() => cached || Response.error());
    })
  );
});
