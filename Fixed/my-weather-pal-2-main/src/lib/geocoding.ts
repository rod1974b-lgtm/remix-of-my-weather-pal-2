// src/lib/geocoding.ts
// Geocoding utilities: Photon/Komoot primary, Open-Meteo fallback, with rate-limit
// backoff, provider cooldown and a serialized request queue.
//
// Addresses H4:
// - 429 detection actually works. safeFetch() rejects non-OK responses with an
//   AppError carrying `status`, so the previous `err.message === "rate_limited"`
//   test (backed by two handler functions that were never called) could never
//   match, and a rate-limited Photon looked like a generic failure.
// - Provider cooldown honours Retry-After, so a rate-limited provider is skipped
//   instead of being re-hit on every keystroke.
// - A minimum-interval queue serialises outbound lookups.
// - Short-TTL result caching so re-typing the same query costs no requests.
// - Reverse geocoding gets a fallback (Open-Meteo has no reverse endpoint, so
//   BigDataCloud's client-side endpoint is used).

import { AppError, isAppError, logWarn, safeFetch, safeJsonParse } from "@/lib/errorHandling";
import { API_DEFAULTS } from "@/lib/constants";

type PlaceResult = {
  name: string;
  lat: number;
  lon: number;
  country: string;
};

type Provider = "photon" | "open-meteo" | "bigdatacloud";

// Photon's public instance is unauthenticated and rate limits aggressively.
const MIN_REQUEST_INTERVAL_MS = 300;
const RESULT_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_COOLDOWN_MS = 60 * 1000;
const MAX_COOLDOWN_MS = 10 * 60 * 1000;

// Photon interfaces
interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    city?: string;
    country?: string;
    state?: string;
  };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

// Open-Meteo interfaces
interface OpenMeteoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  elevation: number;
  feature_code: string;
  country_code: string;
  admin1?: string;
  admin2?: string;
  admin3?: string;
  timezone: string;
}

interface OpenMeteoResponse {
  results?: OpenMeteoResult[];
}

// BigDataCloud reverse-geocode interfaces (client-side endpoint)
interface BigDataCloudResponse {
  locality?: string;
  principalSubdivision?: string;
  countryCode?: string;
}

// In-flight deduplication and short-TTL result caches
const inFlightRequestCache = new Map<string, Promise<PlaceResult[]>>();
const inFlightReverseCache = new Map<string, Promise<PlaceResult | null>>();
const resultCache = new Map<string, { at: number; results: PlaceResult[] }>();
const reverseResultCache = new Map<string, { at: number; result: PlaceResult | null }>();

/** Cooldown deadline per provider. A provider is skipped until its deadline passes. */
const providerCooldownUntil = new Map<Provider, number>();

let lastRequestAt = 0;

function now(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

/**
 * Rate-limit failures are recognised from the HTTP status that safeFetch()
 * attaches, rather than from a message string.
 */
function isRateLimited(err: unknown): err is AppError {
  return isAppError(err) && err.status === 429;
}

/**
 * Park the provider until the cooldown expires.
 * `retryAfter` is already parsed to seconds (from AppError.retryAfter).
 * Falls back to a minute, and never parks longer than MAX_COOLDOWN_MS.
 */
function startCooldown(provider: Provider, retryAfter: number | undefined): number {
  let waitMs = DEFAULT_COOLDOWN_MS;

  if (retryAfter !== undefined && Number.isFinite(retryAfter) && retryAfter >= 0) {
    waitMs = retryAfter * 1000;
  }

  waitMs = Math.min(waitMs, MAX_COOLDOWN_MS);
  providerCooldownUntil.set(provider, now() + waitMs);
  return waitMs;
}

function isCoolingDown(provider: Provider): boolean {
  const until = providerCooldownUntil.get(provider);
  if (until === undefined) return false;
  if (until <= now()) {
    providerCooldownUntil.delete(provider);
    return false;
  }
  return true;
}

/** Providers currently reachable, in preference order. */
function availableProviders(candidates: Provider[]): Provider[] {
  const open = candidates.filter((p) => !isCoolingDown(p));
  if (open.length > 0) return open;
  // Every provider is cooling. Pick the ONE with the SHORTEST remaining
  // cooldown instead of always choosing the first candidate (which was
  // photon, the aggressively rate-limited instance). This avoids parking
  // on photon for up to 10 minutes (MAX_COOLDOWN_MS) while Open-Meteo
  // could have been available much sooner.
  if (candidates.length === 0) return [];
  // TypeScript knows candidates is non-empty here, but still types [0] as
  // Provider | undefined. Use a local const to narrow it.
  const first = candidates[0]!;
  let best: Provider = first;
  let shortest = getProviderCooldown(best);
  for (const p of candidates) {
    const wait = getProviderCooldown(p);
    if (wait < shortest) {
      shortest = wait;
      best = p;
    }
  }
  return [best];
}

/** Tail of the reservation queue: each request waits for the one before it. */
let queueTail: Promise<void> = Promise.resolve();

/**
 * Space outbound geocoding requests so a burst cannot trip a public rate limiter.
 *
 * Each caller reserves a slot behind the previous caller rather than merely
 * measuring time since the last request. Measuring alone does not serialize:
 * concurrent callers all start their timers at the same instant and then fire
 * their requests together, which is exactly the burst this is meant to prevent.
 * The reservation is released before the request is issued, so a failing request
 * cannot stall the queue.
 */
async function throttle(): Promise<void> {
  const previous = queueTail;

  let release: () => void = () => {};
  queueTail = new Promise<void>((resolve) => {
    release = resolve;
  });

  try {
    await previous;
    const elapsed = now() - lastRequestAt;
    if (elapsed < MIN_REQUEST_INTERVAL_MS) {
      await new Promise((resolve) => setTimeout(resolve, MIN_REQUEST_INTERVAL_MS - elapsed));
    }
    lastRequestAt = now();
  } finally {
    release();
  }
}

function cachedResults(key: string): PlaceResult[] | null {
  const hit = resultCache.get(key);
  if (!hit) return null;
  if (now() - hit.at > RESULT_CACHE_TTL_MS) {
    resultCache.delete(key);
    return null;
  }
  return hit.results;
}

function transformPhotonResults(json: PhotonResponse, query: string): PlaceResult[] {
  return (json.features || []).map((f) => {
    const props = f.properties || {};
    const name = props.name || props.city || query;
    const country = props.country || props.state || "";
    return {
      name,
      lat: f.geometry.coordinates[1],
      lon: f.geometry.coordinates[0],
      country,
    };
  });
}

function transformOpenMeteoResults(json: OpenMeteoResponse): PlaceResult[] {
  return (json.results || []).map((r) => ({
    name: r.name,
    lat: r.latitude,
    lon: r.longitude,
    country: r.country_code,
  }));
}

/**
 * Place suggestions via Photon/Komoot. Throws on HTTP error so the caller can
 * fall through to the next provider.
 */
async function searchPhoton(query: string): Promise<PlaceResult[]> {
  const cacheKey = `photon:${query}`;
  const inflight = inFlightRequestCache.get(cacheKey);
  if (inflight) return inflight;

  const promise = (async () => {
    await throttle();
    const signal = AbortSignal.timeout(API_DEFAULTS.REQUEST_TIMEOUT_MS);
    const [err, res] = await safeFetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=5&lang=en`,
      { context: "geocoding:searchPhoton", signal },
    );
    if (err || !res) {
      if (err && isRateLimited(err)) {
        const waited = startCooldown("photon", err.retryAfter);
        logWarn("geocoding:searchPhoton", "Photon rate limited; falling back", {
          cooldownMs: waited,
        });
      }
      throw err ?? new Error("Search failed");
    }
    const [parseErr, json] = await safeJsonParse<PhotonResponse>(
      await res.text(),
      "geocoding:searchPhoton",
    );
    if (parseErr || !json) throw parseErr ?? new Error("Parse failed");
    return transformPhotonResults(json, query);
  })().finally(() => {
    inFlightRequestCache.delete(cacheKey);
  });

  inFlightRequestCache.set(cacheKey, promise);
  return promise;
}

/** Place suggestions via Open-Meteo Geocoding API (fallback). */
async function searchOpenMeteo(query: string): Promise<PlaceResult[]> {
  const cacheKey = `openmeteo:${query}`;
  const inflight = inFlightRequestCache.get(cacheKey);
  if (inflight) return inflight;

  const promise = (async () => {
    await throttle();
    const signal = AbortSignal.timeout(API_DEFAULTS.REQUEST_TIMEOUT_MS);
    const [err, res] = await safeFetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`,
      { context: "geocoding:searchOpenMeteo", signal },
    );
    if (err || !res) {
      if (err && isRateLimited(err)) {
        const waited = startCooldown("open-meteo", err.retryAfter);
        logWarn("geocoding:searchOpenMeteo", "Open-Meteo rate limited", {
          cooldownMs: waited,
        });
      }
      throw err ?? new Error("Search failed");
    }
    const [parseErr, json] = await safeJsonParse<OpenMeteoResponse>(
      await res.text(),
      "geocoding:searchOpenMeteo",
    );
    if (parseErr || !json) throw parseErr ?? new Error("Parse failed");
    return transformOpenMeteoResults(json);
  })().finally(() => {
    inFlightRequestCache.delete(cacheKey);
  });

  inFlightRequestCache.set(cacheKey, promise);
  return promise;
}

/** Reverse geocode via Photon/Komoot. */
async function reversePhoton(lat: number, lon: number): Promise<PlaceResult | null> {
  const cacheKey = `photon:reverse:${lat.toFixed(6)},${lon.toFixed(6)}`;
  const inflight = inFlightReverseCache.get(cacheKey);
  if (inflight) return inflight;

  const promise = (async () => {
    await throttle();
    const signal = AbortSignal.timeout(API_DEFAULTS.REQUEST_TIMEOUT_MS);
    const [err, res] = await safeFetch(`https://photon.komoot.io/reverse?lon=${lon}&lat=${lat}`, {
      context: "geocoding:reversePhoton",
      signal,
    });
    if (err || !res) {
      if (err && isRateLimited(err)) startCooldown("photon", err.retryAfter);
      throw err ?? new Error("Reverse geocode failed");
    }
    const [parseErr, json] = await safeJsonParse<PhotonResponse>(
      await res.text(),
      "geocoding:reversePhoton",
    );
    if (parseErr || !json) throw parseErr ?? new Error("Parse failed");
    const first = json.features?.[0]?.properties;
    if (!first) return null;
    return {
      name: first.city || first.name || "My Location",
      lat,
      lon,
      country: first.country || "",
    };
  })().finally(() => {
    inFlightReverseCache.delete(cacheKey);
  });

  inFlightReverseCache.set(cacheKey, promise);
  return promise;
}

/**
 * Reverse geocode fallback. Open-Meteo publishes no reverse endpoint, so this
 * uses BigDataCloud's client-side endpoint, which needs no API key.
 */
async function reverseBigDataCloud(lat: number, lon: number): Promise<PlaceResult | null> {
  const cacheKey = `bigdatacloud:reverse:${lat.toFixed(4)},${lon.toFixed(4)}`;
  const inflight = inFlightReverseCache.get(cacheKey);
  if (inflight) return inflight;

  const promise = (async () => {
    await throttle();
    const signal = AbortSignal.timeout(API_DEFAULTS.REQUEST_TIMEOUT_MS);
    const [err, res] = await safeFetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
      { context: "geocoding:reverseBigDataCloud", signal },
    );
    if (err || !res) {
      if (err && isRateLimited(err)) startCooldown("bigdatacloud", err.retryAfter);
      throw err ?? new Error("Reverse geocode failed");
    }
    const [parseErr, json] = await safeJsonParse<BigDataCloudResponse>(
      await res.text(),
      "geocoding:reverseBigDataCloud",
    );
    if (parseErr || !json) throw parseErr ?? new Error("Parse failed");
    const name = json.locality || json.principalSubdivision;
    if (!name) return null;
    return { name, lat, lon, country: json.countryCode || "" };
  })().finally(() => {
    inFlightReverseCache.delete(cacheKey);
  });

  inFlightReverseCache.set(cacheKey, promise);
  return promise;
}

/**
 * Search for places with Photon primary and Open-Meteo fallback. A provider that
 * has just been rate limited is skipped for the duration of its cooldown, so
 * continued typing goes straight to the healthy provider instead of piling onto
 * the saturated one.
 */
export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length < 2) return [];

  const cacheKey = `search:${trimmed.toLowerCase()}`;
  const cached = cachedResults(cacheKey);
  if (cached) return cached;

  for (const provider of availableProviders(["photon", "open-meteo"])) {
    try {
      const results =
        provider === "photon" ? await searchPhoton(trimmed) : await searchOpenMeteo(trimmed);
      if (results.length > 0) {
        resultCache.set(cacheKey, { at: now(), results });
        return results;
      }
    } catch (err) {
      if (!isRateLimited(err)) {
        logWarn("geocoding:searchPlaces", `${provider} geocoding failed`, { error: err });
      }
    }
  }

  return [];
}

/**
 * Reverse geocode coordinates. Photon primary, BigDataCloud fallback.
 * Returns a labelled "My Location" placeholder only when every provider fails,
 * so the caller always receives a usable Place.
 */
export async function reverseGeocode(lat: number, lon: number): Promise<PlaceResult> {
  const cacheKey = `reverse:${lat.toFixed(4)},${lon.toFixed(4)}`;
  const hit = reverseResultCache.get(cacheKey);
  if (hit && now() - hit.at <= RESULT_CACHE_TTL_MS) {
    if (hit.result) return hit.result;
  }

  for (const provider of availableProviders(["photon", "bigdatacloud"])) {
    try {
      const result =
        provider === "photon" ? await reversePhoton(lat, lon) : await reverseBigDataCloud(lat, lon);
      if (result) {
        reverseResultCache.set(cacheKey, { at: now(), result });
        return result;
      }
    } catch (err) {
      if (!isRateLimited(err)) {
        logWarn("geocoding:reverseGeocode", `${provider} reverse geocoding failed`, {
          error: err,
        });
      }
    }
  }

  return { name: "My Location", lat, lon, country: "" };
}

/** How long a provider is currently parked, in ms (0 when reachable). */
export function getProviderCooldown(provider: Provider): number {
  const until = providerCooldownUntil.get(provider);
  if (until === undefined) return 0;
  const remaining = until - now();
  return remaining > 0 ? remaining : 0;
}

/**
 * Clear request caches. Cooldowns are deliberately left in place - clearing them
 * is how a rate-limited provider gets hammered again.
 */
export function clearGeocodeCache(): void {
  inFlightRequestCache.clear();
  inFlightReverseCache.clear();
  resultCache.clear();
  reverseResultCache.clear();
}

export default {
  searchPlaces,
  reverseGeocode,
  clearGeocodeCache,
  getProviderCooldown,
};
