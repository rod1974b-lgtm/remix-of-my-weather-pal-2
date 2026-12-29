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

// =============================================================================
// FOUR caches, not one. (P1 fix)
//
// This file previously used a single CACHE_NAME for the offline shell, images
// and API payloads alike, capped it with MAX_IMAGE_ENTRIES = 120, and trimmed it
// oldest-first. The precached '/', '/manifest.json', '/favicon.ico' and the four
// icons were written at install, so they were the OLDEST entries in the cache and
// were the first things trimCache() deleted. After ~120 images the app had a
// phone full of cached artwork and no offline shell at all — and the offline
// fallback below (caches.match('/') ) then had nothing to serve. That is precisely
// the installed-offline cold start this worker was written to support.
//
// Verified in a Node vm sandbox with a faithful Cache stub: 130 image requests
// left 120 entries, '/' survived = false, manifest survived = false, 0 of 4
// precached icons survived.
//
// The caches are now separated so image pressure can never touch the shell, and
// each cache has its own ceiling so none of them can grow without bound.
// =============================================================================
// ASSET_CACHE (added 2026-12-28) and the two version bumps: content-hashed
// /assets chunks used to fall through to the network-first default branch, which
// is the direct cause of the "503 (Offline)" console storm on a stale shell. See
// isImmutableAsset() below.
//   STATIC_CACHE v3 -> v4 because its routing changed: v3 holds the chunk entries the
//   old network-first branch wrote there, and nothing reads them any more.
//   SHELL_CACHE v4 -> v5 because the shell that is cached RIGHT NOW on affected devices
//   is a superseded build whose HTML references chunk names no longer on the host. That
//   poisoned shell is what produced the storm; leaving it cached would keep serving it.
const SHELL_CACHE = "weather-pal-shell-v5";
const IMAGE_CACHE = "weather-pal-images-v3";
const API_CACHE = "weather-pal-api-v3";
const STATIC_CACHE = "weather-pal-static-v4";
const ASSET_CACHE = "weather-pal-assets-v1";

// activate() deletes every cache that is not in this list. Bump the version in
// each name whenever precached assets or the strategies below change — that is
// enough to invalidate everything an old install left behind.
const CURRENT_CACHES = [SHELL_CACHE, IMAGE_CACHE, API_CACHE, STATIC_CACHE, ASSET_CACHE];

const PRECACHE_URLS = [
  "/",
  "/favicon.ico",
  "/manifest.json",
  // Previously only one 512px icon was precached, so an installed-but-offline
  // cold start had no 192px icon and no maskable icon available at all.
  "/icons/any-192.png",
  "/icons/any-512.png",
  "/icons/maskable-192.png",
  "/icons/maskable-512.png",
  // Tier plan animations REMOVED 2026-12-29. Nothing in src/ requests them any more
  // (grep "lottie_and_gifs" over both trees: zero hits; RootBeerThankYou renders the
  // static_transparent_deeper_amber images + the animated_videos_no_price MP4s), so
  // every install was precaching 1,446 KB of artwork the app never shows, in the cache
  // that holds the app shell. The shell ceiling is 16 entries, so 13 precached entries
  // left only 3 for deep navigations — which meant trimCache() ran on virtually every
  // visit. The files are still on disk; only the precache is gone.
];

// Ceilings. The shell ceiling is generous but finite: a TanStack navigation can
// carry a query string, so deep routes must not accumulate forever. trimCache()
// is given PRECACHE_URLS as a protected set, so trimming the shell can drop an
// old deep route but can NEVER drop the app shell itself.
const MAX_SHELL_ENTRIES = 16;
const MAX_IMAGE_ENTRIES = 120;
const MAX_API_ENTRIES = 60;
const MAX_STATIC_ENTRIES = 80;
// A production build emits ~17 JS chunks (~3.5 MB in .output/public/assets), so 200
// is a wide margin that still bounds the cache against an unexpected burst. The
// ceiling is generous because eviction here is what the 503 storm was: entries are
// keyed by content hash, so they only become garbage when a deploy replaces them,
// and activate() already drops the whole cache when the version is bumped.
const MAX_ASSET_ENTRIES = 200;

// Responses for these paths are weather data: caching a stale one is better
// than showing nothing offline, but it must never be served for long.
const API_MAX_AGE_MS = 10 * 60 * 1000;

// Last-resort offline screen (P2 fix, 2026-12-24).
//
// The navigation fallback below used to end in `cache.match(request)` then
// `cache.match(scopeUrl("/"))`. When BOTH missed, the promise resolved
// `undefined` and `respondWith(undefined)` is not a Response — the browser then
// falls back to a plain network attempt, which offline means its own
// connection-error page. So "offline" was a browser error rather than a screen
// this app controls.
//
// How often both miss: `"/"` is in PRECACHE_URLS and PROTECTED_SHELL_URLS keeps
// trimCache from evicting it, so this needs install's precache to have failed
// (offline at first install — install still succeeds because cache.add is
// opportunistic) or the user to have cleared site data. Narrow, but it is
// exactly the first-launch-offline case a PWA is supposed to survive.
//
// Status 503 rather than 200: the body still renders, but the status stays
// honest so this page can never be mistaken for a real copy of the route.
// It is deliberately NOT written to any cache.
const OFFLINE_FALLBACK_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>My Weather Pal - Offline</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
        background: #0f172a;
        color: #e2e8f0;
      }
      main {
        max-width: 24rem;
        padding: 2rem 1.5rem;
        text-align: center;
      }
      h1 {
        font-size: 1.15rem;
        margin: 0 0 0.5rem;
      }
      p {
        font-size: 0.875rem;
        line-height: 1.5;
        color: #94a3b8;
        margin: 0;
      }
    </style>
  </head>
  <body>
    <main>
      <h1>My Weather Pal is offline</h1>
      <p>This page is not in the cache yet. Reconnect, then pull to refresh.</p>
    </main>
  </body>
</html>`;

/**
 * A Response you can hand to respondWith() no matter what the caches held.
 * Used only as the final link of the navigation fallback chain.
 */
function offlineFallbackResponse() {
  return new Response(OFFLINE_FALLBACK_HTML, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "x-offline-fallback": "1" },
  });
}

/**
 * The navigation fallback chain: this exact route from the shell cache, then the
 * precached app shell, then the offline screen. Every link is a Response, so the
 * promise can never resolve undefined — which is what turned "offline" into a
 * browser connection-error page. The trailing catch covers a cache.match() that
 * throws (quota, corrupted cache entry) rather than merely missing.
 */
function offlineNavigationFallback(request, cache) {
  return cache
    .match(request)
    .then((cached) => cached || cache.match(scopeUrl("/")))
    .then((found) => found || offlineFallbackResponse())
    .catch(() => offlineFallbackResponse());
}

// The app shell is a single HTML document, but the shell alone is not the app: it
// boots by loading /assets/index-<hash>.js, which then imports the rest of the chunks.
// The worker used to cache the shell at install and nothing else, so an installed PWA
// launched offline got the HTML, requested its entry chunk, found nothing cached, failed
// the network, and answered 503 — the "offline white screen" that this file was written
// to prevent.
//
// Deriving the entry chunk from the shell HTML at install time is the only way to know
// its hashed name: the name is produced by the build, so it cannot be listed statically
// here, and hardcoding one would rot on the very next deploy. This runs opportunistically
// (see install) — if it fails, the runtime strategies still cover everything online.
// Populated at install (see precacheShellChunks). Entries the shell itself references
// are the ones an offline launch needs first, so trimCache must never evict them — the
// same protection PROTECTED_SHELL_URLS gives '/'. It cannot be a static constant because
// the names only exist after the build and after the shell has been read.
const PROTECTED_ASSET_URLS = [];

function precacheShellChunks() {
  // The chunk list is read out of the cached shell rather than the live network so a
  // device installing on a flaky connection still gets whatever shell it managed to save.
  return caches
    .open(SHELL_CACHE)
    .then((shellCache) => shellCache.match(scopeUrl("/")))
    .then((shell) => (shell ? shell.text() : ""))
    .then((html) => {
      const paths = [
        ...new Set(
          [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]),
        ),
      ];
      return caches.open(ASSET_CACHE).then((assetCache) =>
        Promise.all(
          paths.map((path) =>
            fetch(scopeUrl(path))
              .then((response) => {
                if (response && response.status === 200 && response.type === "basic") {
                  return assetCache.put(scopeUrl(path), tagResponse(response)).then(() => {
                    PROTECTED_ASSET_URLS.push(scopeUrl(path));
                  });
                }
                return undefined;
              })
              .catch(() => {
                /* non-fatal, same rule as the shell precache below */
              }),
          ),
        ),
      );
    });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => {
      // addAll() rejects if ANY entry fails, which would abort the install and
      // leave the app with no service worker at all. Precache opportunistically
      // instead: whatever is reachable gets cached, the SW still installs.
      return Promise.all(
        PRECACHE_URLS.map((url) =>
          cache.add(url).catch(() => {
            /* non-fatal: the runtime strategies below still cover these URLs */
          }),
        ),
      )
        .then(() => precacheShellChunks())
        .catch(() => {
          /* non-fatal: an offline first install still installs the worker */
        });
    }),
  );
  // Skip waiting so the installed SW becomes the active worker
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (!CURRENT_CACHES.includes(name)) {
            return caches.delete(name);
          }
        }),
      );
    }),
  );
  // Claim all clients so the SW controls the page immediately
  self.clients.claim();
});

function isImage(pathname) {
  return /\.(?:png|jpe?g|svg|webp|avif|gif|ico)$/.test(pathname);
}

// Content-hashed build chunks: /assets/index-D_Vy-F_X.js, /assets/i18n-Cjhs-7hb.js,
// /assets/index-DdxLzMHe.css … Vite writes the hash into the FILENAME, so a URL that
// resolves today is immutable forever — a new build always produces new names and
// never reuses an old one. That makes cache-first strictly correct: a hit can never
// be stale, because "stale" would require the same URL to mean different bytes.
//
// Why this branch exists (the 2026-12-28 "503 (Offline)" report). These chunk
// requests used to fall through to the default branch, which is NETWORK-FIRST and
// capped at MAX_STATIC_ENTRIES = 80 entries with no protected set. Two failures
// followed from that:
//
//  1. Eviction race. The navigations that boot the app live in SHELL_CACHE, where
//     '/' is protected by PROTECTED_SHELL_URLS; the JS that shell needs lived in the
//     unprotected STATIC_CACHE. Enough distinct same-origin URLs could therefore
//     evict every chunk while leaving the old shell HTML cached. Loading that shell
//     offline then requested chunks nobody had cached, the network-first fetch
//     failed, and the canned `new Response("Offline", { status: 503 })` answered for
//     all of them — exactly the storm in the report, with the same four names printed
//     twice because the page retried.
//  2. Any transient origin failure (Lovable's preview container asleep, a mid-load SW
//     swap aborting in-flight fetches via skipWaiting + clients.claim + the
//     controllerchange reload in src/register-sw.ts) turned into a 503 for a file the
//     browser already had a valid copy of.
//
// Cache-first fixes both: after the first online load, the chunks that shell needs are
// served from ASSET_CACHE without touching the network at all.
//
// The hash is matched as "-<8+ base64url chars>.<ext>" rather than "does not look
// like a route" so a same-origin path that happens to start with /assets/ but is NOT
// build output (a user-uploaded wallpaper, say) is left on the network-first branch.
function isImmutableAsset(pathname) {
  return pathname.startsWith("/assets/") && /-[A-Za-z0-9_-]{8,}\.[A-Za-z0-9]+$/.test(pathname);
}

// TanStack Start server functions are fetched from /_serverFn/<id>, and a GET
// server function serialises its payload into that URL's query string — so every
// call is a DISTINCT cacheable URL. The old isApi() matched only the /api/ prefix
// and /.well-known/, and this app has no such route, which made MAX_API_ENTRIES
// and API_MAX_AGE_MS
// dead code: server-function traffic fell through to the unbounded default branch.
function isApi(pathname) {
  return (
    pathname.startsWith("/_serverFn/") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/.well-known/")
  );
}

// Stale-while-revalidate with an age ceiling — for weather data.
// A cached payload younger than maxAgeMs is served immediately and refreshed in
// the background; an older one (or one with no stamp) waits for the network and
// only falls back to the stale copy if the network fails.
function staleWhileRevalidate(request, cache, maxAgeMs, maxEntries, protectedUrls) {
  return cache.match(request).then((cached) => {
    const age = cached ? Date.now() - readTimestamp(cached) : Infinity;

    const refresh = fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === "basic") {
          const toCache = tagResponse(response.clone());
          return cache
            .put(request, toCache)
            .then(() => countEntries(cache))
            .then((n) => {
              if (n > maxEntries) return trimCache(cache, maxEntries, protectedUrls);
            })
            .then(() => response);
        }
        return response;
      })
      .catch(() => null);

    if (cached && age < maxAgeMs) {
      // Fresh enough: serve it now, kick off the refresh, don't block on it.
      refresh.catch(() => null);
      return cached;
    }
    return refresh.then((fresh) => {
      if (fresh) return fresh;
      if (cached) return cached;
      // Fallback for API/data: 503 Service Unavailable
      return new Response(JSON.stringify({ error: "offline" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    });
  });
}

// Cache-first — for images, icons and wallpapers.
// Artwork is effectively immutable; a network round-trip for every icon on every
// page view is the whole point of caching it. A stale image is replaced when the
// cache version is bumped (activate() drops the old cache), not by revalidation.
function cacheFirst(request, cache, maxEntries, protectedUrls) {
  return cache.match(request).then((cached) => {
    if (cached) return cached;
    return fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === "basic") {
          const toCache = tagResponse(response.clone());
          return cache
            .put(request, toCache)
            .then(() => countEntries(cache))
            .then((n) => {
              if (n > maxEntries) return trimCache(cache, maxEntries, protectedUrls);
            })
            .then(() => response);
        }
        return response;
      })
      .catch(() => {
        if (cached) return cached;
        // Fallback for images/assets: empty 404 response
        return new Response(null, { status: 404 });
      });
  });
}

function readTimestamp(response) {
  const raw = response.headers.get("x-cache-ts");
  const n = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(n) ? n : 0;
}

function tagResponse(response) {
  const headers = new Headers(response.headers);
  headers.set("x-cache-ts", String(Date.now()));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function countEntries(cache) {
  return cache.keys().then((keys) => keys.length);
}

// Absolute URL for a path, resolved against the SW scope — browsers do the same
// when a precached path is looked up, so the protected set must be built the
// same way or the comparison never matches.
function scopeUrl(pathOrUrl) {
  try {
    return new URL(pathOrUrl, self.location.href).href;
  } catch {
    return String(pathOrUrl);
  }
}

const PROTECTED_SHELL_URLS = PRECACHE_URLS.map(scopeUrl);

function trimCache(cache, maxEntries, protectedUrls = []) {
  return cache.keys().then((keys) => {
    const excess = keys.length - maxEntries;
    if (excess <= 0) return;
    // keys() comes back oldest-first, so dropping from the head keeps the newest.
    // Protected entries are skipped entirely rather than just reordered: an
    // entry that can never be deleted must not consume part of the budget.
    const deletable = protectedUrls.length
      ? keys.filter((key) => !protectedUrls.includes(urlOf(key)))
      : keys;
    const toDelete = deletable.slice(0, excess);
    return Promise.all(toDelete.map((key) => cache.delete(key)));
  });
}

function urlOf(key) {
  return typeof key === "string" ? key : key.url;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;

  // Skip non-GET requests
  if (request.method !== "GET") {
    return;
  }

  // Skip full device requests
  if (request.url.includes("__system_promise")) {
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
  // visit; fall back to the cached copy of this route, then to the precached
  // app shell. Shell entries are protected, so this fallback can never be
  // starved by image caching.
  if (request.mode === "navigate") {
    event.respondWith(
      caches.open(SHELL_CACHE).then((cache) =>
        fetch(request)
          .then((response) => {
            if (response && response.status === 200 && response.type === "basic") {
              return cache
                .put(request, tagResponse(response.clone()))
                .then(() => countEntries(cache))
                .then((n) => {
                  if (n > MAX_SHELL_ENTRIES)
                    return trimCache(cache, MAX_SHELL_ENTRIES, PROTECTED_SHELL_URLS);
                })
                .then(() => response);
            }
            return response;
          })
          .catch(() => offlineNavigationFallback(request, cache)),
      ),
    );
    return;
  }

  // Images: cache-first, in their own cache (see cacheFirst above)
  if (isImage(url.pathname)) {
    event.respondWith(
      caches.open(IMAGE_CACHE).then((cache) => cacheFirst(request, cache, MAX_IMAGE_ENTRIES)),
    );
    return;
  }

  // Build chunks: cache-first, in their own cache (see isImmutableAsset above).
  // Kept out of STATIC_CACHE deliberately — that one is network-first, so sharing it
  // would reintroduce the failed-fetch path this branch exists to avoid.
  if (isImmutableAsset(url.pathname)) {
    event.respondWith(
      caches
        .open(ASSET_CACHE)
        .then((cache) => cacheFirst(request, cache, MAX_ASSET_ENTRIES, PROTECTED_ASSET_URLS)),
    );
    return;
  }

  // Server functions / API requests: stale-while-revalidate, own cache
  if (isApi(url.pathname)) {
    event.respondWith(
      caches
        .open(API_CACHE)
        .then((cache) => staleWhileRevalidate(request, cache, API_MAX_AGE_MS, MAX_API_ENTRIES)),
    );
    return;
  }

  // Default: network-first with cache fallback, in its own capped cache so an
  // unexpected burst of same-origin URLs cannot inflate the shell.
  event.respondWith(
    caches.open(STATIC_CACHE).then((cache) =>
      fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            return cache
              .put(request, tagResponse(response.clone()))
              .then(() => countEntries(cache))
              .then((n) => {
                if (n > MAX_STATIC_ENTRIES) return trimCache(cache, MAX_STATIC_ENTRIES);
              })
              .then(() => response);
          }
          return response;
        })
        .catch(() =>
          cache.match(request).then((cached) => {
            if (cached) return cached;
            return new Response("Offline", { status: 503, statusText: "Offline" });
          }),
        ),
    ),
  );
});
