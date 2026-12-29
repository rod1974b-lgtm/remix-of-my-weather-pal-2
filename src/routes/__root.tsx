// src/routes/__root.tsx
//   intent, 404 "404" number, error layout / classes, export default RootComponent.
import {
  Outlet,
  createRootRouteWithContext,
  HeadContent,
  Scripts,
  Link,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { useEffect, useRef, type ReactNode } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import i18n from "@/lib/i18n";
import { logError } from "@/lib/errorHandling";
import { revokeUnsupportedProState } from "@/lib/monetization";
import { resolveAssetUrl } from "@/lib/cdn";
import { buildCspMeta } from "@/lib/securityHeaders";
import { readFontSize } from "@/lib/storageSchema";
import registerSW from "@/register-sw";
import { FEATURE_FLAGS } from "@/lib/constants";
import { installPreloadErrorWatch } from "@/lib/chunkLoadRecovery";

import "@/styles.css";

interface MyRouterContext {
  queryClient: QueryClient;
}

// FIXED BUG 1: dir helper — only ar is RTL among the 14 shipped languages.
// he / fa / ur included for future, so a future locale does not stay LTR.
function getDir(lang: string): "rtl" | "ltr" {
  const code = (lang || "en").toLowerCase().split("-")[0];
  return code === "ar" || code === "he" || code === "fa" || code === "ur" ? "rtl" : "ltr";
}

// FIXED BUG 5: Validate the persisted font size.
// The original comment claimed this was "the same allow-list as AppMenu" - it was
// not. AppMenu's Size buttons write 14px / 16px / 18px, this function only
// accepted 100% / 115% / 130%. Effects run child-first, so this one (root) ran
// after AppMenu's and reset a user's chosen 18px back to 100% on every render.
// readFontSize() is now the one allow-list both call sites share.
function getPersistedFontSize(): string {
  return readFontSize("weather:font-size", "root:getPersistedFontSize");
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => {
    // The CSP is built in src/lib/securityHeaders.ts so the meta policy and the
    // HTTP header delivered in src/start.ts cannot drift apart. Hosts come from
    // what src/ actually loads; see the comments there for each one.
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { name: "theme-color", content: "#0284c7" },
        { name: "application-name", content: "My Weather Pal" },
        { name: "apple-mobile-web-app-title", content: "Weather Pal" },
        { name: "apple-mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-status-bar-style", content: "default" },
        { name: "format-detection", content: "telephone=no" },
        { name: "mobile-web-app-capable", content: "yes" },
        { name: "theme-color", content: "#0284c7", media: "(prefers-color-scheme: light)" },
        { name: "theme-color", content: "#0284c7", media: "(prefers-color-scheme: dark)" },
        // Content Security Policy - meta variant.
        // `frame-ancestors` is intentionally omitted here: browsers ignore it in
        // a meta tag, so it was dead weight in the previous policy. It is sent as
        // a real header instead (see securityHeaders.ts + src/start.ts).
        // 2026-12-29: React 19 prints "Invalid DOM property `http-equiv`. Did you
        // mean `httpEquiv`?" for the hyphenated key — a console warning on every
        // page view. TanStack's MetaDescriptor accepts `httpEquiv` and renders the
        // correct `http-equiv` attribute, so camelCase is both type-checked and quiet.
        {
          httpEquiv: "Content-Security-Policy",
          content: buildCspMeta(),
        },
        {
          name: "description",
          content: "Private local weather with atmospheric art. No accounts, no trackers.",
        },
        {
          property: "og:site_name",
          content: "My Weather Pal",
        },
      ],
      links: [
        { rel: "icon", href: resolveAssetUrl("/favicon.ico"), type: "image/x-icon" },
        { rel: "manifest", href: resolveAssetUrl("/manifest.json") },
        { rel: "apple-touch-icon", href: resolveAssetUrl("/icons/weather_pal_1_512.png") },
      ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: RootErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  // FIXED BUG 1: Do NOT hardcode lang="en" dir="ltr". Use the current
  // i18n language for the first paint. On the server i18n.language is "en"
  // (no localStorage), on the client it is the saved language. The live
  // update on language change comes from the RootComponent effect below,
  // because shellComponent does not re-render on language change.
  const lang = i18n.language || "en";

  // FIXED: Register service worker for PWA functionality and offline support
  // We register the SW after the first render to ensure DOM is ready
  useEffect(() => {
    registerSW("/sw.js");
  }, []);

  return (
    <html lang={lang} dir={getDir(lang)}>
      <head>
        <HeadContent />
      </head>
      <body>
        {/* Skip to main content link for keyboard accessibility */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-50 px-4 py-2 bg-primary text-primary-foreground rounded-lg font-semibold transition-colors"
        >
          Skip to main content
        </a>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  // FIXED BUG 1: Sync <html> lang + dir on mount and on every language change.
  // i18n.fixed.ts already does this on languageChanged, but that event does
  // NOT fire on init, so a user starting in Arabic would stay en / ltr.
  // This effect fixes the init case. It is safe to run twice — same values.
  useEffect(() => {
    const syncLangDir = (lng: string) => {
      try {
        document.documentElement.lang = lng || "en";
        document.documentElement.dir = getDir(lng || "en");
      } catch {
        /* intentionally ignored */
      }
    };
    syncLangDir(i18n.language || "en");
    const onLangChanged = (lng: string) => syncLangDir(lng);
    i18n.on("languageChanged", onLangChanged);
    return () => {
      i18n.off("languageChanged", onLangChanged);
    };
  }, []);

  // 2026-12-21 (item 6, "free without paying"): verification pass at app start.
  // Every pro reader is already receipt-gated on read, but the RAW stored keys can
  // still hold a grant that has no receipt in the ledger (a hand-edited
  // `weather:pro_tier`, an old app build that wrote keys without a ledger entry,
  // or devtools). This downgrades the stored keys to free - the ledger itself is
  // left untouched, so a supporter with a real receipt keeps their grant - and
  // dispatches `weather:pro-revoked` so the mounted readers refresh. Runs once,
  // before any route body, and is a no-op when the keys are already backed.
  useEffect(() => {
    try {
      revokeUnsupportedProState();
    } catch {
      /* the readers are gated on read regardless; a failed downgrade is safe */
    }
  }, []);

  // 2026-12-29: chunk-load recovery guard.
  // When the SW installs a new version during this page's lifecycle, the old worker
  // is replaced and its cache may be cleared. Any in-flight fetch for a chunk that
  // was just evicted will fail, and the error boundary will render. This watch for
  // preload errors lets us drop the stale shell before the error surface appears,
  // giving the next navigation (or a page reload) a chance to succeed.
  useEffect(() => {
    installPreloadErrorWatch();
  }, []);

  // FIXED BUG 5: Apply persisted font size on every page, not only home.
  useEffect(() => {
    try {
      document.documentElement.style.fontSize = getPersistedFontSize();
    } catch {
      /* intentionally ignored */
    }
  }, []);

  // Remove any offline copy left by older versions so devices never run a stale build.
  //
  // Guarded on FEATURE_FLAGS.ENABLE_PWA, and the guard is the whole point of this
  // effect. Unconditional, it unregisters the service worker and deletes every cache
  // on every page load - while a different effect in this same component calls
  // registerSW("/sw.js"). The two raced and this one won, so the worker the app had
  // just installed was torn down moments later. That is why the four-cache worker,
  // the corrected manifest and the new icons could all be present, tracked and
  // pushed, and still produce no offline behaviour in Lovable's preview.
  //
  // When PWA is enabled the worker owns its own caches: public/sw.js keys them by
  // version and its activate() deletes the ones that are not current. Clearing
  // caches from app code on top of that discards the shell it just precached.
  useEffect(() => {
    if (FEATURE_FLAGS.ENABLE_PWA) return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        regs.forEach((r) => void r.unregister());
        // Always clear caches — a previous run may have unregistered the SW
        // but left its caches, and regs.length would be 0 on the next load.
        if ("caches" in window) {
          void caches.keys().then((keys) => keys.forEach((k) => void caches.delete(k)));
        }
      })
      .catch(() => {
        /* intentionally ignored - getRegistrations can reject in private mode */
      });
  }, []);

  return (
    <I18nextProvider i18n={i18n}>
      <div id="main-content" tabIndex={-1}>
        <Outlet />
      </div>
    </I18nextProvider>
  );
}

function NotFoundComponent() {
  // FIXED BUG 2: Translated 404 — was hardcoded English.
  const { t } = useTranslation();
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <h1 className="text-4xl font-extrabold mb-2">404</h1>
      <p className="text-muted-foreground mb-2">{t("error_404_title", "Page not found")}</p>
      <p className="text-sm text-muted-foreground mb-6">
        {t("error_404_desc", "The page you're looking for doesn't exist or has been moved.")}
      </p>
      <Link
        to="/"
        className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-95 transition"
      >
        {t("nav_back_forecast", "Back to Forecast")}
      </Link>
    </div>
  );
}

function RootErrorComponent({ error, reset }: ErrorComponentProps) {
  // FIXED BUG 2 + BUG 3: Translated, generic message. No raw error leak.
  const { t } = useTranslation();

  // Show raw error only in dev, inside <details>. Never in production.
  const isDev =
    typeof import.meta !== "undefined" &&
    (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV === true;
  const rawMessage =
    error instanceof Error ? error.message : typeof error === "string" ? error : "";

  // Log for debugging in dev only — do not render it in production.
  useEffect(() => {
    if (isDev && error) {
      logError("RootErrorComponent", error);
    }
  }, [error, isDev]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <h1 className="text-2xl font-bold mb-2">
        {t("error_boundary_title", "This page didn't load")}
      </h1>
      <p className="text-sm text-muted-foreground max-w-md mb-6">
        {t(
          "error_boundary_desc",
          "Something went wrong on our end. You can try refreshing or head back home.",
        )}
      </p>
      {isDev && rawMessage && (
        <details className="max-w-md mb-6 text-left text-xs text-muted-foreground bg-muted/50 rounded-xl p-3">
          <summary className="cursor-pointer font-semibold">Error details (dev only)</summary>
          <p className="mt-2 break-words">{rawMessage}</p>
        </details>
      )}
      <div className="flex items-center gap-3">
        {reset && (
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-xl bg-muted hover:bg-muted/80 text-foreground font-semibold transition cursor-pointer"
          >
            {t("btn_try_again", "Try again")}
          </button>
        )}
        <button
          type="button"
          // FIXED BUG 6: Hard reload, not SPA navigate. If the crash was in
          // the home page, SPA navigate would re-run the same crashing code.
          onClick={() => {
            window.location.href = "/";
          }}
          className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-95 transition cursor-pointer"
        >
          {t("nav_back_forecast", "Back to Forecast")}
        </button>
      </div>
    </div>
  );
}

export default RootComponent;
