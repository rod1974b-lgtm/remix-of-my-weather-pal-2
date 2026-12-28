import { FEATURE_FLAGS } from "@/lib/constants";

/**
 * Reload the page once, when a NEW service worker actually takes over.
 *
 * public/sw.js calls skipWaiting() and clients.claim(), so an updated worker
 * replaces the old one immediately rather than waiting for every tab to close.
 * With no listener here the user is left on a page that was built by the previous
 * bundle while a different worker answers its requests — usually harmless, but it
 * is precisely the state where a stale precached shell can be served against new
 * app code.
 *
 * Guarded on purpose:
 *  - only ONE reload per page load (reloadLoopGuard), so a worker that keeps
 *    re-activating cannot trap the user in a refresh loop;
 *  - only when this page was already controlled (an update), never on the first
 *    install in a fresh tab — reloading a page the user just opened would look
 *    like a crash;
 *  - never while the page is still loading (readyStateUntilLoaded below). This is
 *    the one that was missing, and it is why a console full of
 *    "Failed to load resource: 503 (Offline)" could appear on a healthy host.
 *    public/sw.js calls skipWaiting() + clients.claim(), so the new worker takes
 *    over mid-load; this handler then reloaded the page *during* that load, which
 *    aborts every chunk request still in flight. sw.js's offline fallback answers
 *    an aborted fetch that is also not yet cached, so each aborted chunk printed a
 *    503 minted by the worker — and the names appeared twice because the retry hit
 *    the same branch. Deferring the reload until the document is complete lets the
 *    chunks finish loading first, and they are in cache by the time the reload runs.
 */
let reloadLoopGuard = false;
let controllerWasAlreadyActive = false;

/**
 * Run `fn` once the document has finished loading — immediately if it already has.
 * Kept as a named function so the behaviour is testable and the intent survives.
 */
function readyStateUntilLoaded(fn: () => void): void {
  if (typeof document === "undefined") {
    fn();
    return;
  }
  if (document.readyState === "complete") {
    fn();
    return;
  }
  window.addEventListener("load", fn, { once: true });
}

function watchForControllerChange() {
  if (reloadLoopGuard) return;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloadLoopGuard) return;
    if (!controllerWasAlreadyActive) return;
    reloadLoopGuard = true;
    readyStateUntilLoaded(() => {
      console.log("SW updated — reloading once so the page matches the new worker.");
      window.location.reload();
    });
  });
}

function registerSW(swUrl: string) {
  // Only register SW if PWA is enabled
  if (!FEATURE_FLAGS.ENABLE_PWA) {
    return;
  }

  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return;
  }

  // A controller already exists on every visit after the first, so this is the
  // "was this page served by a worker before?" flag the reload guard uses.
  controllerWasAlreadyActive = navigator.serviceWorker.controller !== null;

  navigator.serviceWorker.getRegistration().then((registration) => {
    if (registration) {
      // A previous visit already installed the worker — but that is exactly when
      // an UPDATE has to be checked for, and the old code returned here instead.
      // register() is only called on the first visit in a browser's life of that
      // registration, so every later visit skipped the check entirely and the
      // installed worker stayed whatever version was first cached, no matter how
      // many deploys landed after it. update() asks the browser to re-fetch the
      // worker script and honour its update cycle.
      //
      // This matters more here than in a typical app: public/sw.js declares four
      // caches keyed by version (-v3) and its activate() deletes caches that are
      // not current. Without update(), a device that installed the single-cache
      // v2 worker keeps serving from weather-pal-v2 indefinitely.
      // update() returns a Promise, so a try/catch around it catches nothing —
      // the rejection has to be handled on the chain.
      registration.update().catch((updateError) => {
        console.warn("SW update check failed: ", updateError);
      });
      watchForControllerChange();
      return;
    }

    // Register the service worker
    navigator.serviceWorker
      .register(swUrl)
      .then((registration) => {
        console.log("SW registered: ", registration);

        // Update found event
        registration.onupdatefound = () => {
          const installingWorker = registration.installing;
          if (installingWorker == null) {
            return;
          }
          installingWorker.onstatechange = () => {
            if (installingWorker.state === "installed") {
              if (navigator.serviceWorker.controller) {
                // Update found new content!
                console.log("New content is available and will be used.");
              } else {
                // At this point, the newly cached content has been read,
                // but the previous content is still cached, so the log
                // and display will NOT be updated until the page is
                // reloaded.
                console.log("Content is cached for offline use.");
              }
            }
          };
        };
      })
      .catch((error) => {
        console.error("SW registration failed: ", error);
      });
  });
}

export default registerSW;
