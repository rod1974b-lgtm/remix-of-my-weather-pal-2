// Generated PWA Service Worker for My Weather Pal
// This file is auto-generated - do not edit manually

const CACHE_NAME = "weather-pal-v1";
const PRECACHE_URLS = ["/", "/favicon.ico", "/manifest.json"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_URLS);
    }),
  );
  // Skip waiting so the installed SW becomes the active SW
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        }),
      );
    }),
  );
  // Claim all clients so the SW controls the page immediately
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  // Skip non-GET requests
  if (event.request.method !== "GET") {
    return;
  }

  // Skip full device requests
  if (event.request.url.includes("__system_promise")) {
    return;
  }

  // For navigation requests, serve the shell
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() => {
        return caches.match("/");
      }),
    );
    return;
  }

  // For other requests, use cache-first for images, stale-while-revalidate for API
  const url = new URL(event.request.url);

  // Skip cross-origin requests we don't control
  if (!url.origin.startsWith("http")) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Images: cache-first
  if (url.pathname.match(/\.(?:png|jpe?g|svg|webp|avif)$/)) {
    event.respondWith(
      caches.match(event.request).then((response) => {
        if (response) {
          return response;
        }
        return fetch(event.request).then((fetchResponse) => {
          // Don't cache if not a valid response
          if (!fetchResponse || fetchResponse.status !== 200 || fetchResponse.type !== "basic") {
            return fetchResponse;
          }
          const responseToCache = fetchResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
          return fetchResponse;
        });
      }),
    );
    return;
  }

  // API requests: stale-while-revalidate
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/.well-known/")) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        const promiseFetch = fetch(event.request).then((fetchResponse) => {
          // Update the cache
          if (fetchResponse && fetchResponse.status === 200 && fetchResponse.type === "basic") {
            const responseToCache = fetchResponse.clone();
            const cacheDelete = caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
            return Promise.all([fetchResponse, cacheDelete]).then((tuple) => tuple[0]);
          }
          return fetchResponse;
        });

        return Promise.all([promiseFetch, cachedResponse]).then(
          ([fetchResponse, cachedResponse]) => {
            return fetchResponse || cachedResponse;
          },
        );
      }),
    );
    return;
  }

  // Default: network-first with cache fallback
  event.respondWith(
    fetch(event.request).catch(() => {
      return caches.match(event.request);
    }),
  );
});
