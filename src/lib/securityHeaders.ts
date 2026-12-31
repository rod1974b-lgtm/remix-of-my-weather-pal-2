// src/lib/securityHeaders.ts
//
// Single source of truth for the Content-Security-Policy, plus the two response
// headers a meta tag cannot express.
//
// WHY A SEPARATE MODULE
// The policy used to live only inside `head()` in routes/__root.tsx, which emits
// it as <meta http-equiv="Content-Security-Policy">. That has two limits:
//   1. `frame-ancestors` (and report-to / sandbox) are IGNORED by every browser
//      when delivered in a meta tag. The old block listed `frame-ancestors 'none'`
//      in a meta, which looked like clickjacking protection and provided none.
//   2. A meta policy says nothing about the rest of the responses the server
//      produces (server functions, static assets, error pages).
// So the same directive list is now delivered twice: as a meta (for anything that
// reaches the page without a server, e.g. a static export) and as a real HTTP
// header from src/start.ts, where frame-ancestors actually takes effect.
//
// HOST LISTS ARE DERIVED FROM WHAT src/ ACTUALLY LOADS
// Every entry below has a call site; the comment names it. Hosts that used to be
// in the policy but are loaded by nothing (cdnjs.cloudflare.com,
// fonts.googleapis.com, fonts.gstatic.com, cdn.jsdelivr.net - there is no
// @font-face, no font <link> and no third-party <script> anywhere in the project)
// were REMOVED. An unused host in script-src is a bypass waiting to be used, so
// "just in case" is the wrong trade. If you add a webfont later, add the host
// back here - and only here.
//
// 'unsafe-inline' is kept deliberately:
//   - style-src needs it: the app sets React inline `style` attributes on many
//     elements (WeatherRadar tiles, hero background gradients), and CSP blocks
//     those without it.
//   - script-src keeping it is the next hardening step, not this one. Removing it
//     needs a browser check of SSR hydration and Lovable's preview/dev server,
//     which this change cannot run. It is flagged in the report instead of being
//     flipped blind.

import { getCDNBaseUrl, isCDNEnabled } from "@/lib/cdn";

// =============================================================================
// Directive building blocks
// =============================================================================

/** Third-party script hosts. None today - TanStack/React/Vite are bundled. */
export const SCRIPT_HOSTS: readonly string[] = [];

/** Third-party stylesheet hosts. None today (Tailwind is compiled in). */
export const STYLE_HOSTS: readonly string[] = [];

/** Font hosts. None today - no @font-face or font link exists in the project. */
export const FONT_HOSTS: readonly string[] = [];

/**
 * Image hosts.
 *   images.unsplash.com      - curated artwork lists in lib/aiWatercolorGenerator.ts
 *   upload.wikimedia.org     - landmark artwork in the same file, AND every real
 *                              landmark photo: lib/realLandmarks.ts renders both
 *                              the full file and the 800px thumbnail from this host
 *   en.wikipedia.org         - geosearch page thumbnails (scanWikipediaLandmarks)
 *   cdn.rainviewer.com       - radar tiles, lib/rainViewer.ts getRadarTileUrl
 *   tilecache.rainviewer.com - radar tiles, and the ONLY host the live RainViewer
 *     metadata actually names in its `host` field (measured 2026-12-31). Listing
 *     only the CDN host would have blocked the tiles even after the payload
 *     validation was corrected - both lists have to agree or one of them fails.
 *   *.tile.openstreetmap.org - base map, lib/rainViewer.ts getBaseMapTileUrl
 *     (the bare host is listed as well as the wildcard: a subdomain pattern does
 *      not match the apex, and an unprefixed tile request would be blocked)
 * NOTE: this replaces the previous trailing `https:`, which let any site on the
 * internet be loaded as an image by any bug that gets an attacker-chosen URL into
 * an <img>. Hosts are now named, so a new artwork source is a deliberate edit.
 * Keep this list and RAINVIEWER_TILE_ORIGINS below in step: the guard decides
 * which host a tile URL may use, CSP decides whether the browser may fetch it.
 */
export const IMG_HOSTS: readonly string[] = [
  "https://images.unsplash.com",
  "https://upload.wikimedia.org",
  "https://thumb.wikimedia.org",
  "https://en.wikipedia.org",
  "https://cdn.rainviewer.com",
  "https://tilecache.rainviewer.com",
  "https://tile.openstreetmap.org",
  "https://*.tile.openstreetmap.org",
];

/**
 * fetch()/server-fetch hosts.
 *   api.open-meteo.com / geocoding-api / air-quality-api - lib/weather.ts
 *   photon.komoot.io / api.bigdatacloud.net              - lib/geocoding.ts
 *   api.rainviewer.com                                   - lib/rainViewer.ts
 *   data.tmd.go.th                                       - lib/tmdAlerts.functions.ts
 *   en.wikipedia.org                                     - lib/aiWatercolorGenerator.ts
 *   commons.wikimedia.org                                - lib/realLandmarks.ts
 *     The MediaWiki API call that searches for real landmark photographs
 *     (generator=search on the File namespace, plus list=geosearch). The images
 *     those calls return are hosted on upload.wikimedia.org, already listed above
 *     for img-src and for saveWallpaper.ts - only the API host is new here.
 *   ai.gateway.lovable.dev                               - lib/aiWatercolor.functions.ts
 *     (server-side today: it runs inside a createServerFn handler, so the page's
 *      CSP does not gate it. Listed anyway so that moving the image call
 *      client-side, or a service-worker-routed server function, cannot silently
 *      break the gallery.)
 *   images.unsplash.com / upload.wikimedia.org           - lib/saveWallpaper.ts
 *     urlToBlob() fetches artwork so it can be downloaded or shared. Artwork hosts
 *     must appear in connect-src as well as img-src or "Save wallpaper" for remote
 *     artwork fails while the image itself displays fine.
 *   the payment hosts - carried over from the previous policy: a payment SDK script
 *     is fetched before it is framed, so dropping them here would break checkout
 *     even though frame-src still allowed the frame.
 */
export const CONNECT_HOSTS: readonly string[] = [
  "https://images.unsplash.com",
  "https://upload.wikimedia.org",
  "https://api.open-meteo.com",
  "https://geocoding-api.open-meteo.com",
  "https://air-quality-api.open-meteo.com",
  "https://photon.komoot.io",
  "https://api.bigdatacloud.net",
  "https://api.rainviewer.com",
  "https://data.tmd.go.th",
  "https://en.wikipedia.org",
  "https://commons.wikimedia.org",
  "https://ai.gateway.lovable.dev",
  "https://pay.google.com",
  "https://www.paypal.com",
  "https://www.sandbox.paypal.com",
  "https://buymeacoffee.com",
];

/**
 * Embedded-frame hosts: the donation flows. PaymentModal / lib/monetization.ts
 * open these with window.open today; they are listed so a switch to an embedded
 * checkout frame does not need a policy rewrite.
 */
export const FRAME_HOSTS: readonly string[] = [
  "https://pay.google.com",
  "https://www.paypal.com",
  "https://www.sandbox.paypal.com",
  "https://buymeacoffee.com",
];

/**
 * The RainViewer tile hosts accepted by lib/rainViewer.ts.
 *
 * 2026-12-31 fix: this used to be the single value `https://cdn.rainviewer.com`,
 * and lib/rainViewer.ts compared it with an exact-origin match. Measured against
 * the live API (GET https://api.rainviewer.com/public/weather-maps.json), the
 * body's `host` field is `https://tilecache.rainviewer.com` — not the CDN host.
 * So the guard rejected every real payload, getRainViewerMetadata() returned null,
 * WeatherRadar never set `metadata`, and the radar tiles never rendered at all.
 * The console lines "Rejected RainViewer metadata host" were that failure.
 *
 * Both hosts serve the same tile paths and both are RainViewer's own domains
 * (api.rainviewer.com returns one, cdn.rainviewer.com is the documented CDN), so
 * the allow-list carries both. Exact-origin matching is kept: a prefix match would
 * also accept https://tilecache.rainviewer.com.evil.test/.
 */
export const RAINVIEWER_TILE_ORIGINS: readonly string[] = [
  "https://cdn.rainviewer.com",
  "https://tilecache.rainviewer.com",
];


/** Storage keys allowed to reach <img src> / url(...) - see lib/storageSchema.ts. */
export const ALLOWED_ARTWORK_KEYS: readonly string[] = [
  "weather:custom_bg",
  "weather:custom-hero-art",
  "weather:custom-bg:current",
];

// =============================================================================
// Policy assembly
// =============================================================================

/**
 * The CDN origin, when VITE_CDN_ENABLED=true. Kept in one place so img-src,
 * connect-src and font-src all follow the same env var that lib/cdn.ts uses.
 */
function cdnOrigin(): string | null {
  if (!isCDNEnabled()) return null;
  const baseUrl = getCDNBaseUrl();
  if (!baseUrl) return null;
  try {
    return new URL(baseUrl).origin;
  } catch {
    // A malformed VITE_CDN_BASE_URL must not produce a broken directive.
    return null;
  }
}

export interface CspOptions {
  /** Include directives a meta tag would ignore. Default true (HTTP header). */
  includeMetaIgnored?: boolean;
}

/**
 * Build the policy string.
 *
 * `img-src` is an explicit host list rather than the previous trailing `https:`,
 * which allowed any site on the internet to be loaded as an image by any bug that
 * gets an attacker-controlled URL into an <img>.
 */
export function buildCsp(options: CspOptions = {}): string {
  const { includeMetaIgnored = true } = options;
  const cdn = cdnOrigin();

  const imgHosts = cdn ? [...IMG_HOSTS, cdn] : IMG_HOSTS;
  const connectHosts = cdn ? [...CONNECT_HOSTS, cdn] : CONNECT_HOSTS;

  const directives: string[] = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${SCRIPT_HOSTS.length ? " " + SCRIPT_HOSTS.join(" ") : ""}`,
    `style-src 'self' 'unsafe-inline'${STYLE_HOSTS.length ? " " + STYLE_HOSTS.join(" ") : ""}`,
    // data: is needed for AI-generated artwork and canvas output held as data URLs.
    "font-src 'self' data:" + (FONT_HOSTS.length ? " " + FONT_HOSTS.join(" ") : ""),
    // data:/blob: are needed for user-uploaded photo previews and canvas output.
    `img-src 'self' data: blob: ${imgHosts.join(" ")}`,
    `connect-src 'self' ${connectHosts.join(" ")}`,
    `frame-src 'self' ${FRAME_HOSTS.join(" ")}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    // Bundled artwork and Wikipedia thumbnails are absolute https URLs; upgrading
    // any http:// subresource (the Wikipedia API does return a few http://
    // thumbnail URLs) avoids silently blocked images.
    "upgrade-insecure-requests",
  ];

  if (includeMetaIgnored) {
    // Ignored in <meta>, enforced as a header.
    directives.push("frame-ancestors 'none'");
  }

  return directives.join("; ");
}

/** Meta-compatible variant: omits directives browsers ignore in <meta>. */
export function buildCspMeta(): string {
  return buildCsp({ includeMetaIgnored: false });
}

/**
 * Headers applied to every server response in src/start.ts.
 * Referrer-Policy: the app sends no request that needs a cross-origin referrer.
 * Permissions-Policy: geolocation is used by index.tsx (find-my-location) and is
 *   restricted to this origin; the APIs listed as `=()` are used by nothing in the
 *   project, so denying them costs nothing and closes the door.
 */
export function buildSecurityHeaders(): Record<string, string> {
  return {
    "content-security-policy": buildCsp({ includeMetaIgnored: true }),
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "permissions-policy":
      "geolocation=(self), camera=(), microphone=(), accelerometer=(), gyroscope=(), usb=()",
  };
}

/**
 * Apply the headers to a server response.
 *
 * Only the CSP is limited to HTML: for a non-document response the directive
 * would be ignored anyway, and attaching a policy to an asset response invites
 * debugging confusion. nosniff / referrer / permissions are safe on everything.
 *
 * Returns the same Response when its headers could be mutated in place (the
 * normal case) and a cloned Response when they could not, so a runtime with an
 * immutable header guard cannot make this middleware throw inside a request.
 */
export function applySecurityHeaders(response: Response): Response {
  const isHtml = (response.headers.get("content-type") ?? "").includes("text/html");
  const headers = buildSecurityHeaders();

  const wanted: Array<[string, string]> = Object.entries(headers).filter(
    ([name]) => isHtml || name !== "content-security-policy",
  );

  try {
    for (const [name, value] of wanted) {
      if (!response.headers.has(name)) response.headers.set(name, value);
    }
    return response;
  } catch {
    // Immutable Headers guard: rebuild without consuming the body.
    const merged = new Headers(response.headers);
    for (const [name, value] of wanted) {
      if (!merged.has(name)) merged.set(name, value);
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: merged,
    });
  }
}
