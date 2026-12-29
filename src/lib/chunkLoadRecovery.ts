// src/lib/chunkLoadRecovery.ts
//
// 2026-12-29 — recovery for "Failed to fetch dynamically imported module".
//
// WHY THIS EXISTS
//   The console report showed:
//       GET /assets/ForecastDetailModal-Cr8rPcWt.js  -> 404
//       TypeError: Failed to fetch dynamically imported module: .../ForecastDetailModal-…
//       "React will try to recreate this component tree … using the error boundary"
//   i.e. tapping a 7-day forecast card produced the "Something went wrong" card instead
//   of the modal, with no path back except the user guessing at a refresh.
//
//   The 404 is not a typo in the import — Vite/rolldown always emits the file the import
//   references. It happens because the HTML that booted the app is a SUPERSEDED build.
//   public/sw.js caches the shell (SHELL_CACHE) and is network-first for navigations, so
//   a deploy that renames chunks leaves a device holding an old shell whose
//   `import()` targets no longer exist on the host. The Dec-28 round fixed the *other*
//   half of that failure mode (chunks evicted from an unprotected cache while the shell
//   survived, and a mid-load reload aborting in-flight fetches) and bumped SHELL_CACHE to
//   v5 so poisoned shells are dropped. This file covers what remains: a chunk fetch that
//   fails anyway, for any reason — the host asleep, a network blip, a shell that predates
//   the v5 bump and is still in the cache.
//
// WHAT IT DOES
//   1. importWithRecovery() wraps each lazy modal import. On failure it drops the cached
//      shell entries and retries the import once. Because the retry resolves the same
//      hashed URL again, a chunk that was merely aborted (rather than missing) succeeds
//      the second time, and the user never sees the error boundary.
//   2. Dropping the shell entries is what makes a genuinely superseded shell recoverable:
//      navigation is network-first, so the next load gets the CURRENT HTML and therefore
//      the CURRENT chunk names. The cache names are matched by prefix rather than hardcoded
//      so this cannot drift out of step with the version numbers in public/sw.js — the same
//      "spelled it twice" defect class as cardStyleState.ts / wallpaperState.ts.
//   3. If the retry fails too, it reloads the page ONCE. The one-shot guard is persisted,
//      because a reload creates a fresh JS context and a module-level flag would reset —
//      which turns "one reload" into a refresh loop. At most one reload per cooldown window.
//   4. installPreloadErrorWatch() does the same for chunks the browser preloads rather
//      than imports (Vite emits <link rel="modulepreload"> for entry chunks and, per its
//      async-chunk optimisation, for the common chunks an async chunk needs). Chrome
//      fires `preloaderror` on those; it is checked for existence so unsupported browsers
//      simply never take this path.
//
// What this deliberately does NOT do: it never retries a failure more than once per
// window, and it never rewrites the import URL (a hashed filename is immutable; adding a
// query would only teach the service worker's cache-first branch to store a second copy of
// the same bytes).

import { logError } from "@/lib/errorHandling";
import { safeGetItem, safeSetItem } from "@/lib/storage";

/** Persisted stamp key. Namespaced like every other storage key in this app. */
export const CHUNK_RELOAD_STAMP_KEY = "weather:chunk-reload-attempt";

/** Minimum gap between two recovery reloads, so a broken build cannot loop the page. */
export const CHUNK_RELOAD_COOLDOWN_MS = 60_000;

/** Prefix of the shell caches declared in public/sw.js (weather-pal-shell-v5). */
const SHELL_CACHE_PREFIX = "weather-pal-shell";

/**
 * Drop cached shell documents so the next navigation must come from the network.
 *
 * Resolves with the number of cache entries deleted; it never rejects, because a
 * recovery path that can throw is worse than no recovery path. IndexedDB-backed
 * service workers, private-mode storage restrictions and a missing caches API all
 * end up as "nothing deleted", which the caller treats as best-effort.
 */
export async function dropCachedShells(): Promise<number> {
  if (typeof caches === "undefined" || typeof location === "undefined") return 0;

  let names: string[];
  try {
    names = await caches.keys();
  } catch {
    return 0;
  }

  const targets = [location.href, new URL("/", location.origin).href];
  let removed = 0;

  for (const name of names) {
    if (!name.startsWith(SHELL_CACHE_PREFIX)) continue;
    for (const target of targets) {
      try {
        const cache = await caches.open(name);
        const hit = await cache.match(target);
        if (!hit) continue;
        await cache.delete(target);
        removed += 1;
      } catch {
        /* one cache being unreadable must not stop the others */
      }
    }
  }

  return removed;
}

/**
 * Has a recovery reload already happened recently?
 *
 * Reads the stamp, and only claims "already tried" when the stamp is a plausible
 * number inside the cooldown. A corrupt or non-numeric value counts as "not tried",
 * which is the safer direction: the user gets one reload rather than none.
 */
export function reloadRecentlyAttempted(now: number = Date.now()): boolean {
  const raw = safeGetItem<string>(CHUNK_RELOAD_STAMP_KEY);
  if (raw === null) return false;
  const stamp = Number.parseInt(raw, 10);
  if (!Number.isFinite(stamp)) return false;
  return now - stamp < CHUNK_RELOAD_COOLDOWN_MS;
}

/**
 * Attempt one reload. Returns true only when the reload was actually allowed.
 *
 * The stamp is written BEFORE the reload is triggered: the point of the guard is to
 * bound the number of reloads, and a reload tears down this context immediately.
 */
export function requestRecoveryReload(source: string, now: number = Date.now()): boolean {
  if (reloadRecentlyAttempted(now)) {
    logError("chunkLoadRecovery:reloadSuppressed", new Error(`cooldown active for ${source}`), {
      cooldownMs: CHUNK_RELOAD_COOLDOWN_MS,
    });
    return false;
  }

  safeSetItem(CHUNK_RELOAD_STAMP_KEY, String(now));

  if (typeof window === "undefined") return false;
  window.location.reload();
  return true;
}

/**
 * Wrap a `lazy()` loader: drop the stale shell, then try the import once more.
 *
 * The retry is the whole point for the common case. A chunk request that failed because
 * the page was torn down mid-load (a service-worker swap, a navigation) leaves the chunk
 * on the host and perfectly fetchable; the first attempt only failed because nothing was
 * asking for it any more. The 404 case is covered by dropCachedShells() + the reload
 * inside the catch: the next load gets current HTML.
 */
export async function importWithRecovery<T>(loader: () => Promise<T>, source: string): Promise<T> {
  try {
    return await loader();
  } catch (firstError) {
    logError("chunkLoadRecovery:retry", firstError, { source });

    const dropped = await dropCachedShells();

    try {
      return await loader();
    } catch (secondError) {
      logError("chunkLoadRecovery:reload", secondError, { source, droppedShells: dropped });
      requestRecoveryReload(source);
      // Re-throw so React's error boundary still gets a real error if the reload
      // has not swapped the page out from under us.
      throw secondError;
    }
  }
}

let preloadWatchInstalled = false;

/**
 * Watch for failed module preloads (Chrome 120+, Safari 18+).
 *
 * Vite emits <link rel="modulepreload"> for the entry chunk and, for an async chunk,
 * preloads its direct dependencies too. A failure there is the same defect seen from the
 * other side — the browser tried to fetch a chunk the current HTML references and could
 * not — and it happens BEFORE any component renders, so it is the earliest signal we get.
 *
 * Only module/script preloads are acted on. An image preload failure (the
 * preloadCriticalAssets list) is not worth reloading a page for.
 */
export function installPreloadErrorWatch(): void {
  if (typeof window === "undefined") return;
  if (preloadWatchInstalled) return;
  if (!("addEventListener" in window)) return;

  preloadWatchInstalled = true;

  window.addEventListener("preloaderror", (event) => {
    const link = (event as Event & { element?: Element | null }).element;
    const as = link instanceof HTMLLinkElement ? link.as : "";
    const href = link instanceof HTMLLinkElement ? link.href : "";
    if (as !== "script" && as !== "module") return;
    logError("chunkLoadRecovery:preloaderror", new Error(`preload failed: ${href}`), {
      href,
      as,
    });
    void dropCachedShells();
  });
}

/** Test-only: let a harness re-arm the watch between cases. */
export function resetPreloadErrorWatchForTests(): void {
  preloadWatchInstalled = false;
}
