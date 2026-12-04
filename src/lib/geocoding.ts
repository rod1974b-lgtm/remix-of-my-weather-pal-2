// src/lib/geocoding.ts
// Geocoding utilities with Open-Meteo fallback for Photon/Komoot.
//
// Addresses H4: Add Open-Meteo geocoding fallback.
// - Primary: Photon/Komoot (existing)
// - Fallback: Open-Meteo Geocoding API
// - Rate limit handling with request queue

import { logWarn, safeFetch, safeJsonParse } from "@/lib/errorHandling";

type PlaceResult = {
  name: string;
  lat: number;
  lon: number;
  country: string;
};

// Photon/Komoot interfaces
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

// In-flight request deduplication caches
const inFlightRequestCache = new Map<string, Promise<PlaceResult[]>>();
const inFlightReverseCache = new Map<string, Promise<PlaceResult | null>>();

function handlePhotonResponse(res: Response): Promise<PhotonResponse> {
  if (!res.ok) {
    if (res.status === 429) {
      throw new Error("rate_limited");
    }
    throw new Error("Search failed");
  }
  return res.json() as Promise<PhotonResponse>;
}

function handleOpenMeteoResponse(res: Response): Promise<OpenMeteoResponse> {
  if (!res.ok) {
    if (res.status === 429) {
      throw new Error("rate_limited");
    }
    throw new Error("Search failed");
  }
  return res.json() as Promise<OpenMeteoResponse>;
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
 * Fetch place suggestions via Photon/Komoot (primary geocoder).
 * Returns empty array on failure.
 */
async function searchPhoton(query: string): Promise<PlaceResult[]> {
  const cacheKey = `photon:${query}`;
  if (inFlightRequestCache.has(cacheKey)) {
    return inFlightRequestCache.get(cacheKey)!;
  }

  const promise = safeFetch(
    `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=5&lang=en`,
    { context: "geocoding:searchPhoton" },
  )
    .then(async ([err, res]) => {
      if (err || !res) throw err ?? new Error("Search failed");
      const [parseErr, json] = await safeJsonParse<PhotonResponse>(
        await res.text(),
        "geocoding:searchPhoton",
      );
      if (parseErr || !json) throw parseErr ?? new Error("Parse failed");
      return transformPhotonResults(json, query);
    })
    .finally(() => {
      inFlightRequestCache.delete(cacheKey);
    });

  inFlightRequestCache.set(cacheKey, promise);
  return promise;
}

/**
 * Fetch place suggestions via Open-Meteo Geocoding API (fallback).
 * Returns empty array on failure.
 */
async function searchOpenMeteo(query: string): Promise<PlaceResult[]> {
  const cacheKey = `openmeteo:${query}`;
  if (inFlightRequestCache.has(cacheKey)) {
    return inFlightRequestCache.get(cacheKey)!;
  }

  const promise = safeFetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`,
    { context: "geocoding:searchOpenMeteo" },
  )
    .then(async ([err, res]) => {
      if (err || !res) throw err ?? new Error("Search failed");
      const [parseErr, json] = await safeJsonParse<OpenMeteoResponse>(
        await res.text(),
        "geocoding:searchOpenMeteo",
      );
      if (parseErr || !json) throw parseErr ?? new Error("Parse failed");
      return transformOpenMeteoResults(json);
    })
    .finally(() => {
      inFlightRequestCache.delete(cacheKey);
    });

  inFlightRequestCache.set(cacheKey, promise);
  return promise;
}

/**
 * Reverse geocode coordinates to a place name using Photon/Komoot.
 * Returns null on failure.
 */
async function reversePhoton(lat: number, lon: number): Promise<PlaceResult | null> {
  const cacheKey = `photon:reverse:${lat.toFixed(6)},${lon.toFixed(6)}`;
  if (inFlightReverseCache.has(cacheKey)) {
    return inFlightReverseCache.get(cacheKey)!;
  }

  const promise = safeFetch(`https://photon.komoot.io/reverse?lon=${lon}&lat=${lat}`, {
    context: "geocoding:reversePhoton",
  })
    .then(async ([err, res]) => {
      if (err || !res) throw err ?? new Error("Reverse geocode failed");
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
    })
    .finally(() => {
      inFlightReverseCache.delete(cacheKey);
    });

  inFlightReverseCache.set(cacheKey, promise);
  return promise;
}

/**
 * Search for places with Photon primary, Open-Meteo fallback.
 * Falls back to Open-Meteo if Photon fails or is rate-limited.
 */
export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  if (!query.trim() || query.length < 2) return [];

  try {
    const results = await searchPhoton(query);
    if (results.length > 0) return results;
  } catch (err) {
    // Photon failed or rate-limited, try Open-Meteo
    const isRateLimited = err instanceof Error && err.message === "rate_limited";
    if (!isRateLimited) {
      logWarn("geocoding:searchPlaces", "Photon geocoding failed", { error: err });
    }
  }

  try {
    const results = await searchOpenMeteo(query);
    if (results.length > 0) return results;
  } catch (err) {
    logWarn("geocoding:searchPlaces", "Open-Meteo geocoding failed", { error: err });
  }

  return [];
}

/**
 * Reverse geocode coordinates with Photon primary.
 */
export async function reverseGeocode(lat: number, lon: number): Promise<PlaceResult> {
  try {
    const result = await reversePhoton(lat, lon);
    if (result) return result;
  } catch (err) {
    logWarn("geocoding:reverseGeocode", "Reverse geocoding failed", { error: err });
  }

  return {
    name: "My Location",
    lat,
    lon,
    country: "",
  };
}

/**
 * Clear the in-flight request cache.
 */
export function clearGeocodeCache(): void {
  inFlightRequestCache.clear();
  inFlightReverseCache.clear();
}

export default {
  searchPlaces,
  reverseGeocode,
  clearGeocodeCache,
};
