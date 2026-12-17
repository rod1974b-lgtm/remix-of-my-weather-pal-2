// src/lib/realLandmarks.ts
//
// REAL PHOTOGRAPHS of the landmarks near the city the user is looking at.
//
// WHY THIS EXISTS
// The gallery's "Landmarks" tab shows watercolor artwork: curated local files in
// lib/aiWatercolorGenerator.ts (LANDMARK_WATERCOLORS) plus weather and regional
// backdrops. That is the feature's art style, and it stays. What the tab could
// never do is show the actual place — the curated map covers a handful of cities,
// and its titles can disagree with the picture (checklist item 4).
//
// So this module adds a second, complementary source next to the watercolors:
// Wikimedia Commons, searched for photographs of the real landmarks around the
// current city. Commons was chosen over a keyed photo API on purpose:
//   - no API key, so no secret to keep out of the client bundle and no quota to
//     buy (an Unsplash key in `import.meta.env` is readable by anyone who opens
//     the bundle; making it server-side is a whole server function for a gallery);
//   - every file carries its own license and attribution, which a wallpaper
//     gallery using other people's photographs needs;
//   - the only host it adds is commons.wikimedia.org (the search API). The photos
//     themselves come from upload.wikimedia.org, which was already allowed for the
//     curated landmark artwork.
//
// WHAT IS NOT HERE
// This does not replace the watercolors and does not feed the wallpaper pipeline
// in any new way: a photo is applied with the same applyCustomWallpaper /
// saveArtImageToDevice calls the watercolor cards already use. And it is NOT
// built on `scanWikipediaLandmarks` in aiWatercolorGenerator.ts — that function
// has no live callers (its only caller, getCityWeatherBackground, is itself
// unreferenced), so leaning on it would mean depending on dead code.

import { logWarn } from "@/lib/errorHandling";
import { isSafeImageRef, readJsonObjectArray, writeJsonSafe } from "@/lib/storageSchema";

/** A photograph, plus everything needed to credit it. */
export interface RealLandmarkPhoto {
  /** Full-resolution file (https://upload.wikimedia.org/...). */
  url: string;
  /** ~800px thumbnail, what the card actually renders. */
  thumbUrl: string;
  /** Commons file page title, e.g. "File:Wat Arun, Bangkok.jpg". */
  fileTitle: string;
  /** Commons file page, so the license terms are one click away. */
  pageUrl: string;
  /** Credit line, HTML stripped. Null when the file declares no author. */
  artist: string | null;
  /** Short license name, e.g. "CC BY-SA 4.0". Null when undetermined. */
  license: string | null;
  /** When this record was fetched — the cache's TTL clock. */
  fetchedAt: number;
}

export const MAX_REAL_PHOTOS = 12;

/** Commons answers are stable over days; the API asks for caching too. */
export const REAL_PHOTO_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const CACHE_PREFIX = "weather:real-photos:";
const REQUEST_TIMEOUT_MS = 6000;
/** Commons only. A stored pageUrl that points elsewhere is not ours. */
const COMMONS_HOST = "commons.wikimedia.org";
const WIKIMEDIA_HOST = "upload.wikimedia.org";

/**
 * Commons' `imageinfo` thumbnail host changed to `thumb.wikimedia.org` (measured
 * live 2026-12-17: "File:Wat Arun Bangkok 4.jpg" returned its original on
 * upload.wikimedia.org and its 960px thumb on thumb.wikimedia.org).
 *
 * Rather than allow-list the new host, thumbnails are rewritten onto
 * upload.wikimedia.org, which serves the identical path — verified live the same
 * day (HTTP 200, image/jpeg, 403 KB for the exact thumburl Commons returned).
 * That keeps exactly one image host for this feature, which is what CSP,
 * saveWallpaper.ts's urlToBlob() and the cached-record validator all assume.
 *
 * Only the host is replaced. The path, the size suffix and the query are left
 * untouched, and a thumburl that is not on one of the two known Wikimedia hosts
 * is rejected rather than rewritten, so this cannot be pointed somewhere else.
 */
const THUMB_HOST = "thumb.wikimedia.org";

const ACCEPTED_MIME = /^(image\/jpeg|image\/png|image\/webp)$/i;

/**
 * Things that live in the File namespace but are not photographs of a place:
 * SVG maps, flags, seals, diagrams. The mime filter already drops most SVGs; this
 * catches the raster maps and logos that slip through it.
 */
const NON_PHOTO_TITLE =
  /\b(map|maps|atlas|flag|flags|banner|logo|logotype|seal|emblem|coat of arms|diagram|chart|diagrammatic|schematic|plan of|locator|locator map|stamp|banknote|coin|crest|sigil|icon|ocr|scan of document)\b/i;

/** One fetch per city per session, so a re-render cannot hammer the API. */
const inFlight = new Map<string, Promise<RealLandmarkPhoto[]>>();

function cacheKey(cityName: string): string {
  return `${CACHE_PREFIX}${(cityName || "").toLowerCase().trim()}`;
}

/**
 * Validator for the cached records. Every field that reaches the DOM is checked
 * here, on the way OUT of storage: `url`/`thumbUrl` reuse the gallery's own
 * image-ref rule, `pageUrl` is additionally pinned to commons.wikimedia.org
 * because it becomes an <a href>, and the two text fields are length-capped so a
 * stored megabyte cannot become a render.
 *
 * Host pinning is deliberate and narrower than storageSchema's protocol-only
 * rule: this cache's whole purpose is Commons photographs, so a record from
 * another host is not a valid cached value, it is a foreign one.
 */
export function isRealLandmarkPhoto(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  // Named optional fields rather than Record<string, unknown>: this project's
  // tsconfig sets noPropertyAccessFromIndexSignature, and naming them is the
  // honest description anyway — these are the seven fields a record may have.
  const record = value as {
    url?: unknown;
    thumbUrl?: unknown;
    fileTitle?: unknown;
    pageUrl?: unknown;
    fetchedAt?: unknown;
    artist?: unknown;
    license?: unknown;
  };
  if (!isSafeImageRef(record.url) || !isSafeImageRef(record.thumbUrl)) return false;
  if (!hostMatches(record.url, WIKIMEDIA_HOST)) return false;
  if (!hostMatches(record.thumbUrl, WIKIMEDIA_HOST)) return false;
  if (typeof record.fileTitle !== "string") return false;
  if (record.fileTitle.length === 0 || record.fileTitle.length > 400) return false;
  if (!hostMatches(record.pageUrl, COMMONS_HOST)) return false;
  if (typeof record.fetchedAt !== "number" || !Number.isFinite(record.fetchedAt)) return false;
  if (record.fetchedAt > Date.now() + 60_000) return false;
  if (!isCreditField(record.artist)) return false;
  if (!isCreditField(record.license)) return false;
  return true;
}

function hostMatches(value: unknown, host: string): boolean {
  if (typeof value !== "string") return false;
  try {
    return new URL(value).host === host;
  } catch {
    return false;
  }
}

/** Optional short credit text: string, capped, no control characters. */
function isCreditField(value: unknown): boolean {
  if (value === null) return true;
  if (typeof value !== "string") return false;
  if (value.length > 200) return false;
  for (let i = 0; i < value.length; i++) {
    if (value.charCodeAt(i) < 0x20) return false;
  }
  return true;
}

/**
 * extmetadata fields (Artist, LicenseShortName) are HTML fragments, not text:
 * `<a href="...">Author Name</a>`, sometimes with nested spans. Rendering them
 * with dangerouslySetInnerHTML would put Commons-authored markup into our page,
 * so they are reduced to plain text here and rendered as text.
 */
function creditText(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0) return null;
  let text = raw;
  // Strip tags, then decode the handful of entities Commons actually emits.
  text = text.replace(/<[^>]*>/g, " ");
  text = text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
  text = text.replace(/\s+/g, " ").trim();
  if (text.length === 0) return null;
  // "Unknown author" is Commons' placeholder, not a credit worth showing.
  if (/^unknown author$/i.test(text)) return null;
  return text.length > 200 ? `${text.slice(0, 197).trimEnd()}...` : text;
}

/**
 * Percent-encode the four characters that are legal in a Commons filename but
 * break this app's own image-ref rule: `isSafeImageRef` rejects a raw ")", "'"
 * or quote because those terminate a CSS `url(` value, and Commons filenames are
 * full of them ("Wat Arun (2019).jpg", "King's Cross.png").
 *
 * Encoding is not a workaround for the validator — it is what a URL for those
 * characters should look like, and Wikimedia serves both spellings — so the
 * validator stays strict and the photo is kept instead of silently dropped.
 */
export function normalizeCommonsUrl(value: string): string {
  return value
    .replace(/ /g, "%20")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29")
    .replace(/'/g, "%27");
}

/**
 * Rewrites a Commons thumbnail onto upload.wikimedia.org, keeping everything
 * else about the URL exactly as Commons produced it.
 *
 * `host === thumb.wikimedia.org` is required, not "contains wikimedia": a URL
 * from any other host is returned unchanged so the caller's own host check
 * rejects it. This is a host alias, not a general proxy.
 */
export function commonsThumbToUploadHost(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return value;
  }
  if (parsed.host !== THUMB_HOST) return value;
  // Same pathname and search, only the authority swapped. Constructing via
  // URL (rather than a string replace of "thumb." -> "upload.") means a path
  // that happens to contain the text "thumb." cannot be corrupted.
  parsed.hostname = WIKIMEDIA_HOST;
  return parsed.toString();
}

/**
 * "File:Wat Arun, Bangkok.jpg" -> "Wat Arun, Bangkok".
 *
 * The File: prefix and the extension are Commons bookkeeping; showing them in a
 * caption makes every card look like a search result. Underscores are the other
 * half of Commons' spelling and read badly in a title.
 */
export function realPhotoTitle(fileTitle: string): string {
  let title = (fileTitle || "").trim();
  if (/^file:/i.test(title)) title = title.slice(5);
  // A Commons file page can carry a /lang suffix for a localised description;
  // the filename itself never does, so drop only a trailing extension.
  title = title.replace(/\.(jpe?g|png|webp|gif|tif?f|svg)$/i, "");
  title = title.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  return title;
}

/** Read the cache, dropping a stale entry set entirely. */
export function getCachedRealPhotos(cityName: string): RealLandmarkPhoto[] {
  const key = cacheKey(cityName);
  const stored = readJsonObjectArray<RealLandmarkPhoto>(
    key,
    {
      maxItems: MAX_REAL_PHOTOS,
      isAllowedItem: isRealLandmarkPhoto,
    },
    "realLandmarks:cache",
  );
  if (stored.length === 0) return [];
  const fetchedAt = stored[0]!.fetchedAt;
  if (Date.now() - fetchedAt > REAL_PHOTO_CACHE_TTL_MS) return [];
  return stored;
}

function cacheRealPhotos(cityName: string, photos: RealLandmarkPhoto[]): void {
  if (typeof window === "undefined") return;
  // An empty result is NOT cached: "no photos found" should be retried on the
  // next open rather than frozen for a week by one network blip.
  if (photos.length === 0) return;
  writeJsonSafe(cacheKey(cityName), photos);
}

/**
 * Search terms to try, strongest first. Commons' own search syntax is used
 * (`filetype:bitmap` drops SVGs and GIFs at the query level), and the city name
 * is quoted so "Chiang Mai" is not parsed as two unrelated words.
 */
export function buildSearchQueries(cityName: string, country?: string): string[] {
  const city = (cityName || "").trim();
  if (!city) return [];
  const nation = (country || "").trim();
  const queries = [`"${city}" landmark filetype:bitmap`, `"${city}" filetype:bitmap`];
  if (nation) queries.splice(1, 0, `"${city}" "${nation}" filetype:bitmap`);
  return queries;
}

/** Each extmetadata entry is `{ value, type, hidden }`; only value is read. */
interface CommonsExtField {
  value?: unknown;
}

/**
 * Commons emits more extmetadata fields than this lists (UsageTerms, License,
 * Attribution…). Only the two the caption needs are named — the rest of the
 * payload is never read, so describing it would be describing nothing.
 */
interface CommonsExtMetadata {
  Artist?: CommonsExtField;
  LicenseShortName?: CommonsExtField;
}

interface CommonsImageinfo {
  url?: unknown;
  thumburl?: unknown;
  mime?: unknown;
  extmetadata?: CommonsExtMetadata | undefined;
}

interface CommonsPage {
  title?: unknown;
  imageinfo?: CommonsImageinfo[] | undefined;
}

function apiBase(): string {
  return `https://${COMMONS_HOST}/w/api.php`;
}

async function apiQuery(params: Record<string, string>): Promise<unknown> {
  const search = new URLSearchParams(params);
  search.set("format", "json");
  search.set("formatversion", "2");
  // Anonymous CORS read. Without origin=* MediaWiki sends the request cross-site
  // and the browser blocks the response.
  search.set("origin", "*");
  const res = await fetch(`${apiBase()}?${search.toString()}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) {
    logWarn("realLandmarks:api", `Commons request failed`, { status: res.status });
    return null;
  }
  const json = (await res.json()) as { error?: { code?: unknown; info?: unknown } };
  // MediaWiki reports parameter errors as HTTP 200 with an `error` member. That
  // is how a `gsradius` out of range looked healthy for as long as it shipped:
  // the request "succeeded", the caller found no array, and the grid came up
  // empty with nothing logged. Surface it instead.
  if (json && typeof json.error === "object" && json.error !== null) {
    logWarn("realLandmarks:api", "Commons returned an API error", {
      code: typeof json.error.code === "string" ? json.error.code : "unknown",
      info: typeof json.error.info === "string" ? json.error.info.slice(0, 200) : "",
    });
    return null;
  }
  return json;
}

/**
 * Turn Commons pages into photo records. Shared by both lookup strategies,
 * because what makes a record acceptable is the same either way.
 */
function toPhotos(pages: unknown, fetchedAt: number): RealLandmarkPhoto[] {
  if (!Array.isArray(pages)) return [];
  const out: RealLandmarkPhoto[] = [];
  for (const page of pages as CommonsPage[]) {
    if (out.length >= MAX_REAL_PHOTOS) break;
    const title = typeof page.title === "string" ? page.title : "";
    if (!title.toLowerCase().startsWith("file:")) continue;
    if (NON_PHOTO_TITLE.test(title)) continue;

    const info = Array.isArray(page.imageinfo) ? page.imageinfo[0] : undefined;
    if (!info) continue;
    if (typeof info.mime !== "string" || !ACCEPTED_MIME.test(info.mime)) continue;

    const fullRaw = typeof info.url === "string" ? info.url : "";
    const thumbRaw = typeof info.thumburl === "string" ? info.thumburl : fullRaw;
    if (!fullRaw || !thumbRaw) continue;
    // The thumbnail host is normalised BEFORE validation, not after: Commons now
    // returns thumburl on thumb.wikimedia.org, and validating first threw every
    // record away — which is why "Real Photos" showed the empty state even though
    // the search was returning usable images.
    const full = normalizeCommonsUrl(fullRaw);
    const thumb = normalizeCommonsUrl(commonsThumbToUploadHost(thumbRaw));
    if (!isSafeImageRef(full) || !isSafeImageRef(thumb)) continue;
    // Only render Commons-hosted files. The API can echo a URL from a different
    // host for a few imports, and our CSP only allows upload.wikimedia.org.
    if (!hostMatches(full, WIKIMEDIA_HOST) || !hostMatches(thumb, WIKIMEDIA_HOST)) continue;

    const meta = info.extmetadata;
    const artist = creditText(meta?.Artist?.value);
    const license = creditText(meta?.LicenseShortName?.value);

    const pageUrl = `https://${COMMONS_HOST}/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
    if (!hostMatches(pageUrl, COMMONS_HOST)) continue;

    out.push({
      url: full,
      thumbUrl: thumb,
      fileTitle: title.slice(0, 400),
      pageUrl,
      artist,
      license,
      fetchedAt,
    });
  }
  return out;
}

async function fetchBySearch(
  query: string,
  limit: number,
  fetchedAt: number,
): Promise<RealLandmarkPhoto[]> {
  const data = await apiQuery({
    action: "query",
    generator: "search",
    gsrsearch: query,
    gsrnamespace: "6", // File namespace
    gsrlimit: String(limit),
    prop: "imageinfo",
    iiprop: "url|mime|extmetadata",
    iiurlwidth: "800",
  });
  return toPhotos((data as { query?: { pages?: unknown } })?.query?.pages, fetchedAt);
}

/**
 * Coordinate search: files Commons has geotagged near the user. This is the
 * better answer when coordinates exist, because it finds the landmarks that are
 * physically around the city rather than whatever mentions the city's name.
 */
async function fetchByCoordinates(
  lat: number,
  lon: number,
  fetchedAt: number,
): Promise<RealLandmarkPhoto[]> {
  // 10,000 m is Commons' hard maximum. The value this shipped with (50,000) is
  // rejected by the API outright, measured live 2026-12-17:
  //   {"error":{"code":"outofrange","info":"The value \"50000\" for parameter
  //    \"gsradius\" must be between 10 and 10,000"}}
  // The error is an HTTP 200 with an `error` member and no `query`, so
  // apiQuery() returned JSON, the array check found nothing, and the coordinate
  // tier silently produced zero photos for every city — never an exception, just
  // an empty grid. gslimit is raised to 50 (also the anonymous maximum) so the
  // title filter has more to work with.
  const data = await apiQuery({
    action: "query",
    list: "geosearch",
    gscoord: `${lat}|${lon}`,
    gsradius: "10000",
    gslimit: "50",
    gsnamespace: "6",
  });
  const hits = (data as { query?: { geosearch?: unknown } })?.query?.geosearch;
  if (!Array.isArray(hits) || hits.length === 0) return [];

  const titles = hits
    .map((hit) => (typeof hit?.title === "string" ? hit.title : ""))
    .filter((title) => title.toLowerCase().startsWith("file:"))
    .slice(0, 20);
  if (titles.length === 0) return [];

  const details = await apiQuery({
    action: "query",
    titles: titles.join("|"),
    prop: "imageinfo",
    iiprop: "url|mime|extmetadata",
    iiurlwidth: "800",
  });
  return toPhotos((details as { query?: { pages?: unknown } })?.query?.pages, fetchedAt);
}

/**
 * Public entry point. Cache first, then coordinates (if we have them), then
 * progressively weaker text searches, stopping as soon as there are enough
 * photos to fill the grid.
 *
 * Never throws and never returns null. A network failure, a blocked request, or
 * a city with nothing on Commons all end the same way: an empty array, which the
 * tab renders as its "no real photos found" state.
 */
export async function getRealLandmarkPhotos(
  cityName: string,
  country?: string,
  lat?: number,
  lon?: number,
): Promise<RealLandmarkPhoto[]> {
  const city = (cityName || "").trim();
  if (!city || typeof window === "undefined") return [];

  const cached = getCachedRealPhotos(city);
  if (cached.length >= 4) return cached;

  const key = city.toLowerCase();
  const running = inFlight.get(key);
  if (running) return running;

  const run = (async () => {
    const fetchedAt = Date.now();
    const found = new Map<string, RealLandmarkPhoto>();

    const addAll = (photos: RealLandmarkPhoto[]) => {
      for (const photo of photos) {
        if (found.size >= MAX_REAL_PHOTOS) break;
        if (!found.has(photo.url)) found.set(photo.url, photo);
      }
    };

    const hasCoords =
      typeof lat === "number" &&
      typeof lon === "number" &&
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lon) <= 180;

    if (hasCoords) {
      try {
        addAll(await fetchByCoordinates(lat!, lon!, fetchedAt));
      } catch (error) {
        logWarn("realLandmarks:coords", "Coordinate search failed", { city, error });
      }
    }

    for (const query of buildSearchQueries(city, country)) {
      if (found.size >= 4) break;
      try {
        addAll(await fetchBySearch(query, MAX_REAL_PHOTOS, fetchedAt));
      } catch (error) {
        logWarn("realLandmarks:search", "Text search failed", { city, query, error });
      }
    }

    const photos = Array.from(found.values()).slice(0, MAX_REAL_PHOTOS);
    cacheRealPhotos(city, photos);
    return photos;
  })();

  inFlight.set(key, run);
  try {
    return await run;
  } finally {
    inFlight.delete(key);
  }
}
