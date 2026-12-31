// src/lib/rainViewer.ts
import { logWarn } from "@/lib/errorHandling";
import { RAINVIEWER_TILE_ORIGINS } from "@/lib/securityHeaders";

export interface RainViewerFrame {
  time: number;
  path: string;
}

export interface RainViewerData {
  version: string;
  generated: number;
  host: string;
  radar: {
    past: RainViewerFrame[];
    nowcast: RainViewerFrame[];
  };
  satellite?: {
    infrared?: RainViewerFrame[];
  };
}

let cachedMetadata: { data: RainViewerData; fetchedAt: number } | null = null;
const CACHE_TTL_MS = 3 * 60 * 1000; // 3-minute cache for fresh radar frames

/**
 * Fetches the latest global radar frame list from RainViewer.
 */
export async function getRainViewerMetadata(): Promise<RainViewerData | null> {
  const now = Date.now();
  if (cachedMetadata && now - cachedMetadata.fetchedAt < CACHE_TTL_MS) {
    return cachedMetadata.data;
  }

  try {
    const res = await fetch("https://api.rainviewer.com/public/weather-maps.json", {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`RainViewer HTTP ${res.status}`);

    // The response body is the only thing that decides where radar tile <img>
    // tags point: getRadarTileUrl interpolates `host` and `path` verbatim. Trusting
    // an unvalidated JSON body here means a compromised (or MITM'd, or misconfigured
    // proxy) response could send every radar tile request to an arbitrary origin.
    // Validate the body before it is cached or used to build URLs.
    const data = validateRainViewerPayload(await res.json());
    if (!data) throw new Error("RainViewer metadata failed validation");

    cachedMetadata = { data, fetchedAt: now };
    return data;
  } catch (err) {
    logWarn("rainViewer:getRainViewerMetadata", "Failed to fetch RainViewer radar metadata", {
      error: err,
    });
    return cachedMetadata ? cachedMetadata.data : null;
  }
}

/** The RainViewer tile hosts, from lib/securityHeaders.ts - one list, two users. */
const TILE_ORIGINS = RAINVIEWER_TILE_ORIGINS;

/**
 * Validate the metadata body. Returns null when the payload is not usable, which
 * the caller treats exactly like a failed fetch (fall back to cached data).
 * Exported so the verification harness can test it without a network call.
 *
 * Bracket access is required, not stylistic: tsconfig has
 * noPropertyAccessFromIndexSignature, so `raw.host` on a Record<string, unknown>
 * is an error.
 */
export function validateRainViewerPayload(input: unknown): RainViewerData | null {
  if (input === null || typeof input !== "object" || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;

  const host = raw["host"];
  if (typeof host !== "string" || !isSafeRadarHost(host)) {
    logWarn("rainViewer:validateRainViewerPayload", "Rejected RainViewer metadata host", {
      host: typeof host === "string" ? host.slice(0, 80) : typeof host,
    });
    return null;
  }

  const radar = raw["radar"];
  if (radar === null || typeof radar !== "object" || Array.isArray(radar)) return null;
  const radarRec = radar as Record<string, unknown>;

  const past = parseFrames(radarRec["past"]);
  const nowcast = parseFrames(radarRec["nowcast"]);
  if (past.length === 0 && nowcast.length === 0) return null;

  const satellite = radarRec["satellite"];
  const infraredRaw =
    satellite !== null && typeof satellite === "object" && !Array.isArray(satellite)
      ? (satellite as Record<string, unknown>)["infrared"]
      : undefined;

  const version = raw["version"];
  const generated = raw["generated"];

  const data: RainViewerData = {
    version: typeof version === "string" ? version : "",
    generated: typeof generated === "number" && Number.isFinite(generated) ? generated : 0,
    host: host.trim(),
    radar: { past, nowcast },
  };
  if (infraredRaw !== undefined) {
    data.satellite = { infrared: parseFrames(infraredRaw) };
  }
  return data;
}

function parseFrames(input: unknown): RainViewerFrame[] {
  if (!Array.isArray(input)) return [];
  const out: RainViewerFrame[] = [];
  for (const item of input) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const time = rec["time"];
    const path = rec["path"];
    if (typeof time !== "number" || !Number.isFinite(time)) continue;
    if (typeof path !== "string" || !isSafeRadarPath(path)) continue;
    out.push({ time, path: path.trim() });
  }
  return out;
}

/**
 * Only the documented RainViewer tile hosts are accepted. An exact-origin check is
 * deliberate: a prefix check ("startsWith https://cdn.rainviewer.com") also accepts
 * https://cdn.rainviewer.com.evil.test/.
 *
 * 2026-12-31: the list used to be one host, `https://cdn.rainviewer.com`, and the
 * real payload names `https://tilecache.rainviewer.com`. Every payload was rejected,
 * which read in the console as a security feature and was actually the radar never
 * loading. See RAINVIEWER_TILE_ORIGINS in lib/securityHeaders.ts.
 */
export function isSafeRadarHost(host: unknown): boolean {
  if (typeof host !== "string") return false;
  try {
    return TILE_ORIGINS.includes(new URL(host.trim()).origin);
  } catch {
    return false;
  }
}

/**
 * Frame paths. RainViewer's current API returns paths shaped
 * `/v2/radar/198e7d19873b` — no file extension (measured against the live API on
 * 2026-12-31). The older `/tiles/2026-12-06/12/1000/radar.png` form is still
 * accepted so a cached frame list from before the change keeps working.
 *
 * The two shapes are matched separately rather than by one permissive pattern:
 * every character allowed here is a character that may end up inside a <img src>.
 */
function isSafeRadarPath(path: unknown): boolean {
  if (typeof path !== "string") return false;
  const trimmed = path.trim();
  if (!trimmed.startsWith("/")) return false;
  if (trimmed.includes("..") || trimmed.includes("\\")) return false;
  const currentForm = /^\/v2\/radar\/[0-9a-f]{6,32}$/.test(trimmed);
  const legacyForm = /^\/tiles\/[\w/:-]+\.png$/.test(trimmed);
  return currentForm || legacyForm;
}

/**
 * Convert longitude to Slippy Map tile X coordinate (Web Mercator)
 */
export function lon2tile(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * Math.pow(2, zoom);
}

/**
 * Convert latitude to Slippy Map tile Y coordinate (Web Mercator)
 */
export function lat2tile(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * Math.pow(2, zoom);
}

/**
 * Build RainViewer radar tile URL
 * colorScheme: 2 = Universal Blue, 4 = The Weather Channel, 6 = TITAN
 */
export function getRadarTileUrl(
  host: string,
  path: string,
  z: number,
  x: number,
  y: number,
  colorScheme = 2,
  smooth = 1,
  snow = 1,
): string {
  // Second gate, not redundancy: getRadarTileUrl is exported and is called with
  // whatever the caller has, including a value that did not come through
  // getRainViewerMetadata. An empty string means "render nothing" (React emits
  // src=""), which is the safe outcome.
  if (!isSafeRadarHost(host) || !isSafeRadarPath(path)) return "";
  const zInt = Math.trunc(z);
  const xInt = Math.trunc(x);
  const yInt = Math.trunc(y);
  if (![zInt, xInt, yInt].every(Number.isFinite)) return "";
  return `${host.trim()}${path.trim()}/256/${zInt}/${xInt}/${yInt}/${colorScheme}/${smooth}_${snow}.png`;
}

/**
 * High-contrast OpenStreetMap basemap tile URL
 * 100% free and open public tile servers with zero API key required.
 */
export function getBaseMapTileUrl(z: number, x: number, y: number): string {
  const subdomains = ["a", "b", "c"];
  const sub = subdomains[Math.abs(x + y) % subdomains.length];
  return `https://${sub}.tile.openstreetmap.org/${z}/${x}/${y}.png`;
}

/**
 * Format relative frame timestamp for radar scrubber
 */
export function formatFrameTime(timestamp: number, lang: string): string {
  const diffSec = Math.round((Date.now() - timestamp * 1000) / 1000);
  const diffMins = Math.round(diffSec / 60);

  if (diffMins <= 2) {
    return lang === "th" ? "ขณะนี้ (สด)" : "Live (Now)";
  }
  if (diffMins > 0) {
    return lang === "th" ? `${diffMins} นาทีที่แล้ว` : `${diffMins}m ago`;
  }
  return lang === "th" ? `อีก ${Math.abs(diffMins)} นาที` : `in ${Math.abs(diffMins)}m`;
}

/**
 * Radar UI strings are NOT kept here.
 *
 * This module previously carried a second 14-language radar dictionary (RADAR_EN +
 * RADAR_I18N, 260 lines) alongside the component's own inline one. Nothing imported
 * it - the only reference was its own definition - so it silently drifted and 13 of
 * its keys (`title`, `subtitle`, `play`, `pause`, `recenter`, `opacity`, `light`,
 * `moderate`, `heavy`, `severe`, `zoomIn`, `zoomOut`, `loadingRadar`) collided by
 * name with the dictionary the component actually uses, which means a future edit
 * here would have had no effect while looking like it did.
 *
 * Radar labels now have exactly one owner: src/lib/radarDict.ts (33 keys x 14
 * languages, `getRadarDict()`). Add radar strings there, not here.
 *
 * Three keys existed ONLY in the removed dictionary and are therefore absent from the
 * app today: `layerRadar`, `layerSatellite` (no radar/satellite layer toggle exists in
 * the UI) and `radarNotice` (the RainViewer attribution lives in routes/privacy.tsx
 * under the key `privacy_s4_rainviewer` instead). If you build a layer switch or want
 * on-map attribution, add those keys to radarDict.ts - the removed translations are
 * preserved verbatim in Fixed/backups-2026-12-06/rainViewer.RADAR_I18N.removed.txt.
 */

export default getRainViewerMetadata;
