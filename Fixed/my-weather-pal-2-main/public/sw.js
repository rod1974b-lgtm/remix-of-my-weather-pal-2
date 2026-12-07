// PWA Service Worker for My Weather Pal
//
// NOTE (2026-12-07): this used to say "auto-generated - do not edit manually".
// No generator for it exists anywhere in this repo (checked package.json scripts,
// scripts/, .github/, and both trees), so that comment only discouraged fixes.
// It is maintained by hand from here on.
//
// Registering is gated on FEATURE_FLAGS.ENABLE_PWA (src/lib/constants.ts) via
// src/register-sw.ts. That flag is ON unless VITE_ENABLE_PWA is explicitly
// "false" — previously it required VITE_ENABLE_PWA === "true", which no host
// ever set, so this file was never registered at all.

// Bump the version whenever precached assets or the strategies below change.
// activate() deletes every cache that is not CACHE_NAME, so a bump is enough
// to invalidate everything old.
const CACHE_NAME = 'weather-pal-v2';

const PRECACHE_URLS = [
  '/',
  '/favicon.ico',
  '/manifest.json',
  // Previously only one 512px icon was precached, so an installed-but-offline
  // cold start had no 192px icon and no maskable icon available at all.
  '/icons/any-192.png',
  '/icons/any-512.png',
  '/icons/maskable-192.png',
  '/icons/maskable-512.png',
];

// Responses for these paths are weather data: caching a stale one is better
// than showing nothing offline, but it must never be served for long.
const API_MAX_AGE_MS = 10 * 60 * 1000;
// Cap the caches so a long-lived install cannot grow without bound.
const MAX_API_ENTRIES = 60;
const MAX_IMAGE_ENTRIES = 120;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // addAll() rejects if ANY entry fails, which would abort the install and
      // leave the app with no service worker at all. Precache opportunistically
      // instead: whatever is reachable gets cached, the SW still installs.
      return Promise.all(
        PRECACHE_URLS.map((url) =>
          cache.add(url).catch(() => {
            /* non-fatal: the runtime strategies below still cover these URLs */
          })
        )
      );
    })
  );
  // Skip waiting so the installed SW becomes the active SW
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    })
  );
  // Claim all clients so the SW controls the page immediately
  self.clients.claim();
});

function isImage(pathname) {
  return /\.(?:png|jpe?g|svg|webp|avif|gif|ico)$/.test(pathname);
}

function isApi(pathname) {
  return pathname.startsWith('/api/') || pathname.startsWith('/.well-known/');
}

// Stale-while-revalidate with an age ceiling — for weather data.
// A cached payload younger than maxAgeMs is served immediately and refreshed in
// the background; an older one (or one with no stamp) waits for the network and
// only falls back to the stale copy if the network fails.
function staleWhileRevalidate(request, cache, maxAgeMs, maxEntries) {
  return cache.match(request).then((cached) => {
    const age = cached ? Date.now() - readTimestamp(cached) : Infinity;

    const refresh = fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const toCache = tagResponse(response.clone());
          return cache.put(request, toCache).then(() => countEntries(cache)).then((n) => {
            if (n > maxEntries) trimCache(cache, maxEntries);
            return response;
          });
        }
        return response;
      })
      .catch(() => null);

    if (cached && age < maxAgeMs) {
      // Fresh enough: serve it now, kick off the refresh, don't block on it.
      refresh.catch(() => null);
      return cached;
    }
    return refresh.then((fresh) => fresh || cached);
  });
}

// Cache-first — for images, icons and wallpapers.
// Artwork is effectively immutable; a network round-trip for every icon on every
// page view is the whole point of caching it. A stale image is replaced when the
// cache version is bumped in CACHE_NAME (activate() drops the old cache), not by
// revalidation.
function cacheFirst(request, cache, maxEntries) {
  return cache.match(request).then((cached) => {
    if (cached) return cached;
    return fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const toCache = tagResponse(response.clone());
          return cache.put(request, toCache).then(() => countEntries(cache)).then((n) => {
            if (n > maxEntries) trimCache(cache, maxEntries);
            return response;
          });
        }
        return response;
      })
      .catch(() => cached);
  });
}

function readTimestamp(response) {
  const raw = response.headers.get('x-cache-ts');
  const n = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(n) ? n : 0;
}

function tagResponse(response) {
  const headers = new Headers(response.headers);
  headers.set('x-cache-ts', String(Date.now()));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function countEntries(cache) {
  return cache.keys().then((keys) => keys.length);
}

function trimCache(cache, maxEntries) {
  return cache.keys().then((keys) => {
    const excess = keys.length - maxEntries;
    if (excess <= 0) return;
    // keys() comes back oldest-first, so dropping the head keeps the newest.
    return Promise.all(keys.slice(0, excess).map((key) => cache.delete(key)));
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Skip full device requests
  if (request.url.includes('__system_promise')) {
    return;
  }

  const url = new URL(request.url);

  // Only same-origin requests get a cache strategy. Cross-origin calls (weather
  // API, CDN hosts, artwork) are passed straight through — the old code could
  // hand a cross-origin opaque response to cache.put() and silently grow a
  // cache it never served from.
  if (url.origin !== self.location.origin) {
    return;
  }

  // Navigations: network-first so a deployed build is picked up on the next
  // visit; fall back to the cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            caches.open(CACHE_NAME).then((cache) => cache.put(request, tagResponse(response.clone())));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('/')))
    );
    return;
  }

  // Images: cache-first (see cacheFirst above)
  if (isImage(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) => cacheFirst(request, cache, MAX_IMAGE_ENTRIES))
    );
    return;
  }

  // API requests: stale-while-revalidate
  if (isApi(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) => staleWhileRevalidate(request, cache, API_MAX_AGE_MS, MAX_API_ENTRIES))
    );
    return;
  }

  // Default: network-first with cache fallback
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          caches.open(CACHE_NAME).then((cache) => cache.put(request, tagResponse(response.clone())));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});
