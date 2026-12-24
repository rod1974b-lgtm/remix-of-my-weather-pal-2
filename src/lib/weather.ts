// src/lib/weather.ts
// Quota-aware writer (evicts caches, never favorites). Acyclic: lib/storage.ts
// imports react + wallpaperStorage only, never this file.
import { safeSetItem } from "@/lib/storage";
// Safe: src/lib/constants.ts imports nothing at all, so this cannot close a cycle.
import { FEATURE_FLAGS } from "@/lib/constants";
// weatherSafe normalizes API responses (alias resolution, NaN prevention, unit conversion)
import { normalizeWeather } from "@/lib/weatherSafe";

export type TranslateFn = (key: string, fallback: string) => string;
function tr(t: TranslateFn | undefined, key: string, fallback: string): string {
  try {
    return t ? t(key, fallback) : fallback;
  } catch {
    return fallback;
  }
}

export type Place = {
  name: string;
  country?: string;
  admin1?: string;
  lat: number;
  lon: number;
};

export type WeatherUnit = "metric" | "imperial";

export type Weather = {
  place: Place;
  fetchedAt: number;
  unit: WeatherUnit;
  isStale?: boolean;
  /** Model/provider that generated this forecast (e.g., "ECMWF IFS", "GFS", "ICON") */
  forecastModel?: string;
  /** Forecast generation time from the API */
  forecastGeneratedAt?: string;
  current: {
    temp: number | null; // null = missing data
    code: number;
    wind: number;
    wind_speed: number;
    wind_dir?: number;
    feels: number | null; // null = missing data
    humidity: number | null; // null = missing data
    uv: number;
    uvIndex: number;
    precipitation: number;
    pressure: number | null; // null = missing data
    vis: number | null; // null = missing data
    aqi?: number | undefined;
    pm25?: number | undefined;
    pm10?: number | undefined;
    is_day?: number | null; // null = missing data
  };
  sun: {
    sunrise: string;
    sunset: string;
  };
  hourly: {
    time: string;
    temp: number | null; // null = missing data
    code: number;
    precipProb: number;
    pop: number;
    /**
     * Precipitation expected in that hour, in the SAME unit as
     * `current.precipitation` (mm for metric, inches for imperial - the request
     * sets precipitation_unit). Absent in forecasts cached before 2026-12-20.
     */
    precipitation?: number;
    /**
     * Snow expected in that hour, in cm (metric) or inches (imperial).
     * Absent when the model supplied no snow figure — which is not the same as 0.
     */
    snowfall?: number | null;
    is_day?: number | null;
  }[];
  daily: {
    date: string;
    max: number | null; // null = missing data
    min: number | null; // null = missing data
    code: number;
    precipProbMax: number;
    pop: number;
    /** Confidence level for this day's forecast (1=high, 2=medium, 3=low) */
    confidence?: 1 | 2 | 3;
    sunrise?: string;
    sunset?: string;
    /**
     * The representative DAYTIME weather code for this local calendar day,
     * derived from the hourly series (hours with is_day = 1). Absent in
     * forecasts cached before 2026-12-22 and when the hourly data carried no
     * daytime hour (e.g. a 12-hour window that ended before sunrise).
     */
    codeDay?: number;
    /**
     * The representative NIGHT weather code (hours with is_day = 0). Same
     * availability caveats as `codeDay`. Open-Meteo exposes no per-day
     * `weather_code_day`/`weather_code_night` variables — verified live on
     * 2026-12-22 (`Cannot initialize ForecastVariableDaily from invalid String
     * value weather_code_day`, HTTP 400) — so both are derived here instead.
     */
    codeNight?: number;
    /**
     * Total precipitation expected on this local calendar day, in the SAME
     * unit the request asked for (`precipitation_unit` — mm for metric,
     * inches for imperial). Derived by summing the hourly amounts; a
     * threshold compare must convert to mm first, the AlertHazardDetection
     * pattern (inches -> mm: × 25.4).
     */
    rainSum?: number;
    /**
     * Per-period summary for this local calendar day: representative condition
     * code, modal temperature, and rain total, split into morning / afternoon /
     * evening / night. Derived from the hourly series exactly like
     * `codeDay`/`codeNight` (Open-Meteo exposes no per-period daily variables).
     * Absent in forecasts cached before 2026-12-23, and per-period when the
     * hourly window carried no hour in that period — callers fall back to the
     * day's overall `code` / `max` / `min`, never to 0.
     */
    periods?: {
      morning?: { code?: number; tempLow?: number; tempHigh?: number; rain: number };
      afternoon?: { code?: number; tempLow?: number; tempHigh?: number; rain: number };
      evening?: { code?: number; tempLow?: number; tempHigh?: number; rain: number };
      night?: { code?: number; tempLow?: number; tempHigh?: number; rain: number };
    };
  }[];
};

export const BANGKOK_DEFAULT: Place = {
  name: "Bangkok",
  country: "Thailand",
  lat: 13.7563,
  lon: 100.5018,
};

const LEGACY_CACHE_KEY = "weather:last";
const UNIT_KEY = "weather:unit-pref";
const LAST_PLACE_KEY = "weather:last-place";
export const FAVORITES_KEY = "weather:favorites:v1";
const CACHE_PREFIX = "weather:cache:v2:";

export const FRESH_TTL_MS = 10 * 60 * 1000;
export const MAX_OFFLINE_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 20;

const inFlightRequests = new Map<string, Promise<Weather>>();
const searchCache = new Map<string, { timestamp: number; results: Place[] }>();
const SEARCH_CACHE_TTL_MS = 30 * 60 * 1000;

export function isFiniteLatLon(lat: unknown, lon: unknown): lat is number {
  return (
    typeof lat === "number" &&
    typeof lon === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

export function isValidPlace(p: unknown): p is Place {
  if (!p || typeof p !== "object") return false;
  const place = p as Partial<Place>;
  return (
    typeof place.name === "string" &&
    place.name.trim().length > 0 &&
    isFiniteLatLon(place.lat, place.lon) &&
    (place.country === undefined || typeof place.country === "string") &&
    (place.admin1 === undefined || typeof place.admin1 === "string")
  );
}

export function normalizePlace(p: Place): Place {
  const out: Place = { name: p.name.trim(), lat: p.lat, lon: p.lon };
  if (typeof p.country === "string" && p.country) out.country = p.country;
  if (typeof p.admin1 === "string" && p.admin1) out.admin1 = p.admin1;
  return out;
}

export function loadUnitPref(): WeatherUnit {
  try {
    const saved = localStorage.getItem(UNIT_KEY);
    return saved === "imperial" ? "imperial" : "metric";
  } catch {
    return "metric";
  }
}

export function saveUnitPref(unit: WeatherUnit): void {
  if (unit !== "metric" && unit !== "imperial") return;
  try {
    localStorage.setItem(UNIT_KEY, unit);
  } catch {
    /* intentionally ignored */
  }
}

export function loadLastPlace(): Place | null {
  try {
    const raw = localStorage.getItem(LAST_PLACE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidPlace(parsed)) return null;
    return normalizePlace(parsed as Place);
  } catch {
    return null;
  }
}

export function saveLastPlace(place: Place): void {
  if (!isValidPlace(place)) return;
  try {
    localStorage.setItem(LAST_PLACE_KEY, JSON.stringify(normalizePlace(place)));
  } catch {
    /* intentionally ignored */
  }
}

/**
 * Key used by older builds and by routes/index.tsx until this file became the
 * only owner of favorites. Both are read so nobody loses their list, and both are
 * written so the two readers can never disagree.
 */
export const LEGACY_FAVORITES_KEY = "weather:favorites";

function parseFavoritesKey(key: string): Place[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Element validation, not just an Array.isArray check: a stored array could
    // contain anything, and index.tsx used to hand the whole array straight to
    // setFavorites after only checking it was an array.
    return parsed.filter(isValidPlace).map((p) => normalizePlace(p as Place));
  } catch {
    return [];
  }
}

export function loadFavorites(): Place[] {
  if (typeof window === "undefined") return [];
  const current = parseFavoritesKey(FAVORITES_KEY);
  if (current.length > 0) return current;
  return parseFavoritesKey(LEGACY_FAVORITES_KEY);
}

export function saveFavorites(favorites: Place[]): void {
  if (typeof window === "undefined") return;

  const valid = Array.isArray(favorites)
    ? favorites.filter(isValidPlace).map((p) => normalizePlace(p as Place))
    : [];
  const payload = JSON.stringify(valid);

  // safeSetItem is the quota-aware writer (evicts caches, never favorites).
  // Kept here rather than at each call site so no caller can bypass it.
  safeSetItem(FAVORITES_KEY, payload);
  // Mirror the legacy key so an older deployed bundle - and index.tsx before this
  // change - still sees the same list. lib/storage.ts's quota bookkeeping counts
  // this key too, so keeping them in step is also what makes the usage figures
  // honest.
  safeSetItem(LEGACY_FAVORITES_KEY, payload);
}

export function isSamePlace(a: Place | null | undefined, b: Place | null | undefined): boolean {
  if (!a || !b) return false;
  if (!isFiniteLatLon(a.lat, a.lon) || !isFiniteLatLon(b.lat, b.lon)) return false;
  // Round to 2 decimal places (same precision as buildCacheKey) to avoid floating point issues
  const rLatA = Math.round(a.lat * 100) / 100;
  const rLonA = Math.round(a.lon * 100) / 100;
  const rLatB = Math.round(b.lat * 100) / 100;
  const rLonB = Math.round(b.lon * 100) / 100;
  return rLatA === rLatB && rLonA === rLonB;
}

/**
 * Is `place` already in `favorites`?
 *
 * The parameter is deliberately `Place[] | null | undefined`: callers read the
 * favorites list out of localStorage, which can legitimately hand back null, and
 * the Array.isArray guard below is what makes that safe. Declaring it as plain
 * `Place[]` would leave that guard unreachable and force callers to write
 * `null as any` to test it.
 */
export function isFavorite(
  favorites: Place[] | null | undefined,
  place: Place | null | undefined,
): boolean {
  if (!Array.isArray(favorites) || !place) return false;
  return favorites.some((f) => isSamePlace(f, place));
}

export function formatSunTime(iso?: string): string {
  if (!iso) return "--:--";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "--:--";
    const hours = d.getHours().toString().padStart(2, "0");
    const minutes = d.getMinutes().toString().padStart(2, "0");
    return `${hours}:${minutes}`;
  } catch {
    return "--:--";
  }
}

export function buildCacheKey(lat: number, lon: number, unit: WeatherUnit): string {
  const rLat = Math.round(lat * 100) / 100;
  const rLon = Math.round(lon * 100) / 100;
  const normLat = Object.is(rLat, -0) ? 0 : rLat;
  const normLon = Object.is(rLon, -0) ? 0 : rLon;
  return `${CACHE_PREFIX}${normLat.toFixed(2)}_${normLon.toFixed(2)}_${unit}`;
}

export function getCachedWeather(key: string): { weather: Weather; isFresh: boolean } | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const w = parsed as Partial<Weather>;
    if (!w.current || typeof w.fetchedAt !== "number") return null;
    if (typeof w.current.temp !== "number" || !Number.isFinite(w.current.temp)) return null;
    if (!Array.isArray(w.hourly) || !Array.isArray(w.daily)) return null;
    if (!isValidPlace(w.place)) return null;

    const age = Date.now() - w.fetchedAt;
    if (age > MAX_OFFLINE_AGE_MS) return null;

    return {
      weather: w as Weather,
      isFresh: age < FRESH_TTL_MS,
    };
  } catch {
    return null;
  }
}

function evictOldCacheEntries(): void {
  try {
    const keys: { key: string; fetchedAt: number }[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) {
        let fetchedAt = 0;
        try {
          const raw = localStorage.getItem(k);
          if (raw) fetchedAt = (JSON.parse(raw) as Partial<Weather>).fetchedAt ?? 0;
        } catch {
          /* intentionally ignored */
        }
        keys.push({ key: k, fetchedAt });
      }
    }
    if (keys.length <= MAX_CACHE_ENTRIES) return;
    keys.sort((a, b) => a.fetchedAt - b.fetchedAt);
    const toDelete = keys.slice(0, keys.length - MAX_CACHE_ENTRIES);
    for (const { key } of toDelete) {
      try {
        localStorage.removeItem(key);
      } catch {
        /* intentionally ignored */
      }
    }
  } catch {
    /* intentionally ignored */
  }
}

// LocalStorage quota monitoring utilities
export function estimateStorageUsage(): { used: number; available: number; percentage: number } {
  if (typeof window === "undefined") return { used: 0, available: 0, percentage: 0 };

  try {
    let used = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        const val = localStorage.getItem(key);
        used += (key.length + (val?.length || 0)) * 2; // UTF-16 = 2 bytes per char
      }
    }

    // Estimate available (5MB typical limit on mobile Safari)
    const QUOTA_LIMIT = 5 * 1024 * 1024; // 5MB
    const available = Math.max(0, QUOTA_LIMIT - used);
    const percentage = Math.round((used / QUOTA_LIMIT) * 100);

    return { used, available, percentage };
  } catch {
    return { used: 0, available: 0, percentage: 0 };
  }
}

export function checkStorageQuota(): boolean {
  const { percentage } = estimateStorageUsage();
  return percentage < 85; // Warn at 85% capacity
}

export function clearWeatherCache(): void {
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith(CACHE_PREFIX) || k === LEGACY_CACHE_KEY)) {
        keysToDelete.push(k);
      }
    }
    for (const key of keysToDelete) {
      localStorage.removeItem(key);
    }
  } catch {
    /* intentionally ignored */
  }
}

export function setCachedWeather(key: string, weather: Weather): void {
  try {
    const payload = JSON.stringify(weather);
    try {
      localStorage.setItem(key, payload);
    } catch (e) {
      if (
        e instanceof DOMException &&
        (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED")
      ) {
        evictOldCacheEntries();
        try {
          localStorage.setItem(key, payload);
        } catch {
          /* intentionally ignored */
        }
      }
    }

    // Trim to MAX_CACHE_ENTRIES after a successful write.
    //
    // evictOldCacheEntries() used to run only when a write threw, so the cache
    // grew past its own documented limit and kept growing until the browser
    // actually refused the write. Capping it here is what makes the limit real.
    evictOldCacheEntries();

    // The same forecast used to be written a second time under LEGACY_CACHE_KEY,
    // costing an extra ~6 KB per place visited for data already reachable through
    // the keyed cache. LEGACY_CACHE_KEY is still read (see findCachedWeatherFor)
    // so older installs keep working, it is simply no longer duplicated.
  } catch {
    /* intentionally ignored */
  }
}

/**
 * Find a cached forecast for a place without needing an exact cache key.
 *
 * Replaces the LEGACY_CACHE_KEY duplicate: GPS fixes vary in precision, so an
 * exact lat/lon key can miss a forecast that was cached moments earlier for the
 * same city. Scanning the cache with the same tolerance the UI uses for favorites
 * recovers it without storing a second copy.
 */
export function findCachedWeatherFor(
  place: Place,
  unit: WeatherUnit,
): { weather: Weather; isFresh: boolean } | null {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX) && k.endsWith(`_${unit}`)) keys.push(k);
    }

    let best: { weather: Weather; isFresh: boolean; fetchedAt: number } | null = null;
    for (const k of keys) {
      const hit = getCachedWeather(k);
      if (!hit) continue;
      if (!isSamePlace(hit.weather.place, place)) continue;
      if (!best || hit.weather.fetchedAt > best.fetchedAt) {
        best = { weather: hit.weather, isFresh: hit.isFresh, fetchedAt: hit.weather.fetchedAt };
      }
    }

    return best ? { weather: best.weather, isFresh: best.isFresh } : null;
  } catch {
    return null;
  }
}

async function fetchWithRetry(
  url: string,
  retries = 2,
  delayMs = 600,
  signal?: AbortSignal,
): Promise<Response> {
  const timeoutSignal =
    !signal && typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(15000)
      : undefined;
  const effectiveSignal = signal ?? timeoutSignal;

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (effectiveSignal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    try {
      const res = await fetch(url, { signal: effectiveSignal ?? null });
      if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
        if (attempt < retries) {
          await new Promise((r) =>
            setTimeout(r, delayMs * Math.pow(2, attempt) + Math.random() * 200),
          );
          continue;
        }
      }
      return res;
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") throw err;
      if (err instanceof Error && (err as Error & { name?: string }).name === "AbortError")
        throw err;
      if (attempt === retries) throw err;
      if (effectiveSignal?.aborted) throw err;
      await new Promise((r) => setTimeout(r, delayMs * Math.pow(2, attempt)));
    }
  }
  throw new Error("Network request failed after retries");
}

export async function fetchWeather(
  place: Place,
  unit: WeatherUnit = "metric",
  forceRefresh = false,
  signal?: AbortSignal,
): Promise<Weather> {
  const safePlace: Place = isValidPlace(place) ? normalizePlace(place) : { ...BANGKOK_DEFAULT };
  const safeLat = safePlace.lat;
  const safeLon = safePlace.lon;

  const cacheKey = buildCacheKey(safeLat, safeLon, unit);

  if (!forceRefresh) {
    const cachedEntry = getCachedWeather(cacheKey);
    if (cachedEntry && cachedEntry.isFresh) {
      return { ...cachedEntry.weather, place: safePlace, isStale: false };
    }
  }

  const existingInFlight = inFlightRequests.get(cacheKey);
  if (existingInFlight && !forceRefresh) {
    return existingInFlight;
  }

  let fetchPromise: Promise<Weather> | null = null;
  fetchPromise = (async (): Promise<Weather> => {
    const tempUnit = unit === "imperial" ? "fahrenheit" : "celsius";
    const windUnit = unit === "imperial" ? "mph" : "kmh";
    const precipUnit = unit === "imperial" ? "inch" : "mm";

    const weatherUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${safeLat}&longitude=${safeLon}` +
      `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,relative_humidity_2m,uv_index,precipitation,is_day,surface_pressure,visibility` +
      `&hourly=temperature_2m,weather_code,precipitation_probability,is_day` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,precipitation_sum` +
      `&temperature_unit=${tempUnit}&wind_speed_unit=${windUnit}&precipitation_unit=${precipUnit}` +
      `&timezone=auto&forecast_days=7`;

    const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${safeLat}&longitude=${safeLon}&current=us_aqi,pm2_5,pm10`;

    try {
      const [weatherRes, aqiRes] = await Promise.allSettled([
        fetchWithRetry(weatherUrl, 2, 600, signal).then((r) => {
          if (!r.ok) throw new Error("Weather request failed");
          return r.json() as Promise<Record<string, unknown>>;
        }),
        fetchWithRetry(aqiUrl, 2, 600, signal).then((r) =>
          r.ok ? (r.json() as Promise<Record<string, unknown>>) : null,
        ),
      ]);

      if (weatherRes.status === "rejected") {
        throw new Error("Weather request failed");
      }

      const jRaw = weatherRes.value as {
        current?: Record<string, unknown>;
        hourly?: {
          time?: string[];
          temperature_2m?: number[];
          weather_code?: number[];
          precipitation_probability?: number[];
          /** mm (metric) / inch (imperial) — follows precipitation_unit */
          precipitation?: number[];
          /** cm (metric) / inch (imperial) — follows precipitation_unit */
          snowfall?: number[];
          is_day?: number[];
        };
        daily?: {
          time?: string[];
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
          weather_code?: number[];
          precipitation_probability_max?: number[];
          /** Daily total, in the requested precipitation unit (mm or inches). */
          precipitation_sum?: number[];
          sunrise?: string[];
          sunset?: string[];
        };
        /** Open-Meteo includes generation time and model info in some responses */
        generationtime_ms?: number;
        /** Model used for this forecast */
        model?: string;
      };

      // Normalize the raw API response: resolve field aliases, prevent NaN, handle unit conversion
      const j = normalizeWeather(jRaw, unit);

      let aqi: number | undefined;
      let pm25: number | undefined;
      let pm10: number | undefined;

      if (aqiRes.status === "fulfilled" && aqiRes.value) {
        const curAqi = (aqiRes.value as { current?: Record<string, unknown> }).current;
        if (curAqi && typeof curAqi["us_aqi"] === "number" && !isNaN(curAqi["us_aqi"] as number)) {
          aqi = Math.round(curAqi["us_aqi"] as number);
        }
        if (curAqi && typeof curAqi["pm2_5"] === "number" && !isNaN(curAqi["pm2_5"] as number)) {
          pm25 = Math.round((curAqi["pm2_5"] as number) * 10) / 10;
        }
        if (curAqi && typeof curAqi["pm10"] === "number" && !isNaN(curAqi["pm10"] as number)) {
          pm10 = Math.round((curAqi["pm10"] as number) * 10) / 10;
        }
      }

      const current = j.current ?? {};
      const hourlyData = j.hourly ?? {};
      const dailyData = j.daily ?? {};

      const currentHourIso =
        typeof current["time"] === "string" ? (current["time"] as string).slice(0, 13) + ":00" : "";
      const hourlyTimes = Array.isArray(hourlyData.time) ? hourlyData.time : [];
      let startIdx = currentHourIso ? hourlyTimes.findIndex((t) => t >= currentHourIso) : 0;
      if (startIdx === -1) startIdx = Math.max(0, hourlyTimes.length - 1);
      if (startIdx < 0) startIdx = 0;

      const totalHours = hourlyTimes.length;
      const count = Math.min(24, Math.max(0, totalHours - startIdx));
      const hourly: Weather["hourly"] = [];

      for (let idx = 0; idx < count; idx++) {
        const dataIdx = startIdx + idx;
        const prob = hourlyData.precipitation_probability?.[dataIdx] ?? 0;
        const temp =
          idx === 0 && typeof current["temperature_2m"] === "number"
            ? (current["temperature_2m"] as number)
            : (hourlyData.temperature_2m?.[dataIdx] as number | undefined);
        const code =
          idx === 0 && typeof current["weather_code"] === "number"
            ? (current["weather_code"] as number)
            : (hourlyData.weather_code?.[dataIdx] as number | undefined);
        const isDay =
          idx === 0 && typeof current["is_day"] === "number"
            ? (current["is_day"] as number)
            : (hourlyData.is_day?.[dataIdx] as number | undefined);
        // How much precipitation that hour is expected to produce. UNIT-FOLLOWING,
        // exactly like `current.precipitation`: the request asks for
        // precipitation_unit=mm (metric) or inch (imperial), and snowfall comes back
        // in cm or inches to match (verified against the live API on 2026-12-20 -
        // Oslo in imperial gave hourly_units.snowfall = "inch"). Names deliberately
        // mirror the Open-Meteo keys so no caller can assume millimetres; a threshold
        // compare must convert first, as AlertHazardDetection.tsx:111-125 does.
        const precipRaw = hourlyData.precipitation?.[dataIdx];
        const snowRaw = hourlyData.snowfall?.[dataIdx];
        const precipAmount =
          typeof precipRaw === "number" && Number.isFinite(precipRaw) ? precipRaw : 0;
        // null (not 0) when the field is absent, so "the model gave no snow figure"
        // stays distinguishable from "the model says zero snow".
        const snowAmount = typeof snowRaw === "number" && Number.isFinite(snowRaw) ? snowRaw : null;

        hourly.push({
          time: hourlyTimes[dataIdx] ?? "",
          temp: typeof temp === "number" && Number.isFinite(temp) ? temp : null,
          code: typeof code === "number" && Number.isFinite(code) ? code : 0,
          precipProb: prob,
          pop: prob,
          precipitation: precipAmount,
          ...(snowAmount !== null ? { snowfall: snowAmount } : {}),
          is_day: typeof isDay === "number" ? isDay : null,
        });
      }

      const sunrise = formatSunTime(dailyData.sunrise?.[0]);
      const sunset = formatSunTime(dailyData.sunset?.[0]);

      // ------------------------------------------------------------------
      // Day / night split for the 7-day summary.
      //
      // Open-Meteo exposes no per-day `weather_code_day` / `weather_code_night`
      // daily variables — `daily=weather_code_day` answers HTTP 400
      // ("Cannot initialize ForecastVariableDaily from invalid String value
      // weather_code_day", verified live 2026-12-22). The ONLY day/night
      // signal the forecast endpoint carries is `hourly.is_day` (0/1). So the
      // per-day split is derived here by bucketing every hourly entry whose
      // local-time prefix matches a forecast day, and taking the most frequent
      // WMO code within each bucket (ties broken toward the later hour - the
      // condition a reader would see mid-period, not an early-morning fluke).
      //
      // A day with NO daytime hour (an all-night window) gets no `codeDay`;
      // one with NO night hour gets no `codeNight`. Callers fall back to
      // `code` when the field is absent - never to 0, which would mislabel a
      // rainy night "Clear".
      //
      // `rainSum` is read from the API's authoritative `daily.precipitation_sum`
      // in the map below (the request now asks for it). It is in the SAME unit
      // the request asked for (mm / inches); a threshold compare converts first,
      // the AlertHazardDetection pattern.
      // ------------------------------------------------------------------
      const dayHourlyCodes = new Map<number, Map<number, number>>(); // dayIdx -> code -> count
      const nightHourlyCodes = new Map<number, Map<number, number>>();
      // Per-period buckets (2026-12-23): dayIdx -> period -> { codes, temps, rain }.
      // Periods follow the AccuWeather split the user sees in the 7-day detail:
      // night 00-05, morning 06-11, afternoon 12-17, evening 18-23 (LOCAL hour,
      // timezone=auto, so the hour-of-day in `time` is the location's local hour).
      type PeriodName = "morning" | "afternoon" | "evening" | "night";
      interface PeriodAccum {
        codes: Map<number, number>;
        tempLow: number | null;
        tempHigh: number | null;
        rain: number;
      }
      const periodAccums = new Map<number, Map<PeriodName, PeriodAccum>>();
      const periodOfHour = (h: number): PeriodName =>
        h < 6 ? "night" : h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
      {
        const dayCode = hourlyData.weather_code ?? [];
        const dayIsDay = hourlyData.is_day ?? [];
        const dayTemps = hourlyData.temperature_2m ?? [];
        const dayRain = hourlyData.precipitation ?? [];
        const dayTimes = hourlyTimes;
        const nDays = (dailyData.time ?? []).length;
        for (let hi = 0; hi < dayTimes.length; hi++) {
          const t = dayTimes[hi];
          if (typeof t !== "string" || t.length < 10) continue;
          const localDayPrefix = t.slice(0, 10);
          let dayIdx = -1;
          for (let k = 0; k < nDays; k++) {
            if (dailyData.time?.[k] === localDayPrefix) {
              dayIdx = k;
              break;
            }
          }
          if (dayIdx === -1) continue;
          const c = dayCode[hi];
          const isDay = dayIsDay[hi];
          const validCode = typeof c === "number" && Number.isFinite(c) && c >= 0 ? c : null;
          if (validCode !== null) {
            const which =
              typeof isDay === "number" && isDay === 1 ? dayHourlyCodes : nightHourlyCodes;
            let bucket = which.get(dayIdx);
            if (!bucket) {
              bucket = new Map();
              which.set(dayIdx, bucket);
            }
            bucket.set(validCode, (bucket.get(validCode) ?? 0) + 1);
          }
          // Per-period: modal temp (not the mean - "up to" reads like the daily
          // max) plus summed rain. An hour missing either still counts toward
          // the other; rain defaults to 0 exactly like the hourly builder above.
          const hourNum = parseInt(t.slice(11, 13), 10);
          if (Number.isNaN(hourNum)) continue;
          let dayBuckets = periodAccums.get(dayIdx);
          if (!dayBuckets) {
            dayBuckets = new Map();
            periodAccums.set(dayIdx, dayBuckets);
          }
          let acc = dayBuckets.get(periodOfHour(hourNum));
          if (!acc) {
            acc = { codes: new Map(), tempLow: null, tempHigh: null, rain: 0 };
            dayBuckets.set(periodOfHour(hourNum), acc);
          }
          if (validCode !== null) acc.codes.set(validCode, (acc.codes.get(validCode) ?? 0) + 1);
          const tv = dayTemps[hi];
          if (typeof tv === "number" && Number.isFinite(tv)) {
            const rounded = Math.round(tv);
            if (acc.tempLow === null || rounded < acc.tempLow) acc.tempLow = rounded;
            if (acc.tempHigh === null || rounded > acc.tempHigh) acc.tempHigh = rounded;
          }
          const rv = dayRain[hi];
          if (typeof rv === "number" && Number.isFinite(rv) && rv > 0) acc.rain += rv;
        }
      }
      // Most-frequent WMO code within a day/night bucket. On an exact tie keep the
      // lower code so a sunny day with a brief night front still reads "sunny".
      // Deterministic; returns undefined when the bucket is empty (no hours of
      // that period in the window) so callers fall back to `code`, never 0.
      const modalCode = (bucket: Map<number, number> | undefined): number | undefined => {
        if (!bucket || bucket.size === 0) return undefined;
        let best: number | undefined;
        let bestCount = 0;
        for (const [code, n] of bucket) {
          if (n > bestCount || (n === bestCount && best === undefined)) {
            best = code;
            bestCount = n;
          }
        }
        return best;
      };
      const windSpeed =
        typeof current["wind_speed_10m"] === "number"
          ? (current["wind_speed_10m"] as number)
          : null;
      const uvVal =
        typeof current["uv_index"] === "number" ? (current["uv_index"] as number) : null;
      const visibilityKm =
        typeof current["visibility"] === "number" ? (current["visibility"] as number) / 1000 : null;
      const pressureHpa =
        typeof current["surface_pressure"] === "number"
          ? (current["surface_pressure"] as number)
          : null;

      const forecastGeneratedAt =
        typeof current["time"] === "string"
          ? (current["time"] as string)
          : new Date().toISOString();
      const forecastModel = typeof j.model === "string" ? j.model : undefined;

      // Calculate confidence for daily forecasts: days 0-2 = high (1), days 3-4 = medium (2), days 5+ = low (3)
      const getConfidence = (dayIndex: number): 1 | 2 | 3 => {
        if (dayIndex <= 2) return 1;
        if (dayIndex <= 4) return 2;
        return 3;
      };

      const currentTemp =
        typeof current["temperature_2m"] === "number"
          ? (current["temperature_2m"] as number)
          : null;
      const currentFeels =
        typeof current["apparent_temperature"] === "number"
          ? (current["apparent_temperature"] as number)
          : (currentTemp ?? null);

      const w: Weather = {
        place: safePlace,
        fetchedAt: Date.now(),
        unit,
        isStale: false,
        ...(forecastModel ? { forecastModel } : {}),
        forecastGeneratedAt,
        current: {
          temp: currentTemp,
          code:
            typeof current["weather_code"] === "number" ? (current["weather_code"] as number) : 0,
          wind: windSpeed ?? 0,
          wind_speed: windSpeed ?? 0,
          wind_dir:
            typeof current["wind_direction_10m"] === "number"
              ? (current["wind_direction_10m"] as number)
              : 0,
          humidity:
            typeof current["relative_humidity_2m"] === "number"
              ? (current["relative_humidity_2m"] as number)
              : null,
          uv: uvVal ?? 0,
          uvIndex: uvVal !== null ? Math.round(uvVal) : 0,
          precipitation:
            typeof current["precipitation"] === "number" ? (current["precipitation"] as number) : 0,
          pressure: pressureHpa ?? 0,
          vis: visibilityKm ?? 0,
          aqi,
          pm25,
          pm10,
          is_day: typeof current["is_day"] === "number" ? (current["is_day"] as number) : null,
          feels: currentFeels,
        },
        sun: { sunrise, sunset },
        hourly,
        daily: (dailyData.time ?? []).map((d: string, i: number) => {
          const pop = dailyData.precipitation_probability_max?.[i] ?? 0;
          const maxTemp = dailyData.temperature_2m_max?.[i] as number | undefined;
          const minTemp = dailyData.temperature_2m_min?.[i] as number | undefined;
          const item: Weather["daily"][number] = {
            date: d,
            max: typeof maxTemp === "number" && Number.isFinite(maxTemp) ? maxTemp : null,
            min: typeof minTemp === "number" && Number.isFinite(minTemp) ? minTemp : null,
            code: dailyData.weather_code?.[i] ?? 0,
            precipProbMax: pop,
            pop,
            confidence: getConfidence(i),
          };
          const codeDay = modalCode(dayHourlyCodes.get(i));
          if (codeDay !== undefined) item.codeDay = codeDay;
          const codeNight = modalCode(nightHourlyCodes.get(i));
          if (codeNight !== undefined) item.codeNight = codeNight;
          // Per-period summaries (2026-12-23). A period with no hours in the
          // window is left off entirely; a period whose hours carried no
          // valid code/temperature falls back in the RENDERER to the day's
          // `code` / `max` / `min` — never to 0.
          {
            const dayBuckets = periodAccums.get(i);
            if (dayBuckets) {
              const periods: NonNullable<Weather["daily"][number]["periods"]> = {};
              const PERIOD_NAMES: PeriodName[] = ["morning", "afternoon", "evening", "night"];
              for (const pn of PERIOD_NAMES) {
                const acc = dayBuckets.get(pn);
                if (!acc) continue;
                const pc = modalCode(acc.codes);
                if (pc === undefined && acc.tempLow === null && acc.rain === 0) continue;
                const out: NonNullable<
                  NonNullable<Weather["daily"][number]["periods"]>[PeriodName]
                > = { rain: acc.rain > 0 ? acc.rain : 0 };
                if (pc !== undefined) out.code = pc;
                // Store the period's temperature RANGE (min–max over its hours)
                // so the summary can read "68…81°" like the AccuWeather sample.
                // `temp` stays absent when no hour had a temperature.
                if (acc.tempLow !== null && acc.tempHigh !== null) {
                  out.tempLow = acc.tempLow;
                  out.tempHigh = acc.tempHigh;
                } else if (acc.tempLow !== null) {
                  out.tempLow = acc.tempLow;
                  out.tempHigh = acc.tempLow;
                }
                periods[pn] = out;
              }
              if (Object.keys(periods).length > 0) item.periods = periods;
            }
          }
          // Daily rain total from the API's own aggregation, when present.
          // `precipitation_sum` is in the requested unit (mm / inches). An absent
          // value (older payloads, or a day with no rain) is left off entirely -
          // not set to 0 - so a caller can distinguish "no data" from "dry".
          const rainRaw = dailyData.precipitation_sum?.[i];
          if (typeof rainRaw === "number" && Number.isFinite(rainRaw)) item.rainSum = rainRaw;
          const sr = dailyData.sunrise?.[i];
          if (sr) item.sunrise = formatSunTime(sr);
          const ss = dailyData.sunset?.[i];
          if (ss) item.sunset = formatSunTime(ss);
          return item;
        }),
      };

      setCachedWeather(cacheKey, w);
      return w;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") throw err;
      if (err instanceof Error && (err as Error & { name?: string }).name === "AbortError")
        throw err;
      if (signal?.aborted) throw err;

      // VITE_ENABLE_OFFLINE IS NOW REACHED.
      // constants.ts and src/env.d.ts both document `VITE_ENABLE_OFFLINE=false` as
      // "keep the service worker but drop the offline / last-known-data layer", and
      // FEATURE_FLAGS.ENABLE_OFFLINE was declared there with zero consumers anywhere
      // in src/ — so setting it changed nothing. The three lookups below ARE that
      // layer, so the flag belongs here.
      //
      // The fresh-cache short-circuit earlier in this function is deliberately NOT
      // gated by it: that is a caching optimisation, not a stale-data fallback, and
      // turning off "offline mode" should not make the app refetch a forecast that
      // is provably still fresh.
      if (!FEATURE_FLAGS.ENABLE_OFFLINE) throw err;

      const cached = getCachedWeather(cacheKey);
      if (cached?.weather?.current) {
        return { ...cached.weather, place: safePlace, isStale: true };
      }

      // No exact-key hit: look for a cached forecast for the same place under a
      // neighbouring key. GPS coordinates vary in precision, so a key rounded a
      // few hundred metres away used to be recovered only by a second copy of
      // the payload stored under LEGACY_CACHE_KEY.
      const samePlace = findCachedWeatherFor(safePlace, unit);
      if (samePlace?.weather?.current) {
        return { ...samePlace.weather, place: safePlace, isStale: true };
      }

      // Last resort for installs that still hold the old duplicate key.
      try {
        const legacyRaw = localStorage.getItem(LEGACY_CACHE_KEY);
        if (legacyRaw) {
          const parsed: unknown = JSON.parse(legacyRaw);
          if (
            parsed &&
            typeof parsed === "object" &&
            (parsed as Partial<Weather>).current &&
            isValidPlace((parsed as Partial<Weather>).place) &&
            isSamePlace((parsed as Weather).place, safePlace)
          ) {
            return { ...(parsed as Weather), place: safePlace, isStale: true };
          }
        }
      } catch {
        /* intentionally ignored */
      }

      throw err;
    } finally {
      if (fetchPromise && inFlightRequests.get(cacheKey) === fetchPromise) {
        inFlightRequests.delete(cacheKey);
      }
    }
  })();

  if (fetchPromise) {
    inFlightRequests.set(cacheKey, fetchPromise);
  }
  return fetchPromise;
}

export const getWeather = fetchWeather;

export function describe(
  code: number,
  t?: TranslateFn,
  visibilityKm?: number | null,
  aqi?: number | null,
): { label: string; icon: string; labelKey: string } {
  // Haze: prefer the "Hazy" label on clear / mostly-clear / partly-cloudy days
  // when EITHER visibility is under 5 km OR the air quality is poor (US AQI
  // above 100). Both thresholds chosen to match what a reader can actually
  // see: 5 km is roughly the fog/haze line, and AQI 100+ is where AccuWeather
  // labels air quality "Poor" on the same days it prints "Hazy sunshine".
  // Overcast (code 3) and worse never get the label - the clouds already are
  // the dominant feature.
  if (
    (code === 0 || code === 1 || code === 2) &&
    ((typeof visibilityKm === "number" && visibilityKm < 5) ||
      (typeof aqi === "number" && aqi > 100))
  ) {
    return { label: tr(t, "cond_hazy", "Hazy"), icon: "🌫", labelKey: "cond_hazy" };
  }
  if (code === 0)
    return { label: tr(t, "cond_clear", "Clear Sky"), icon: "☀", labelKey: "cond_clear" };
  if (code === 1)
    return {
      label: tr(t, "cond_mostly_clear", "Mostly Clear"),
      icon: "🌤",
      labelKey: "cond_mostly_clear",
    };
  if (code === 2)
    return {
      label: tr(t, "cond_partly_cloudy", "Partly Cloudy"),
      icon: "⛅",
      labelKey: "cond_partly_cloudy",
    };
  if (code === 3)
    return { label: tr(t, "cond_overcast", "Overcast"), icon: "☁", labelKey: "cond_overcast" };
  if (code === 45 || code === 48)
    return { label: tr(t, "cond_foggy", "Foggy"), icon: "🌫", labelKey: "cond_foggy" };
  if (code === 56 || code === 57)
    return {
      label: tr(t, "cond_freezing_drizzle", "Freezing Drizzle"),
      icon: "🌦",
      labelKey: "cond_freezing_drizzle",
    };
  if (code >= 51 && code <= 55)
    return { label: tr(t, "cond_drizzle", "Drizzle"), icon: "🌦", labelKey: "cond_drizzle" };
  if (code === 66 || code === 67)
    return {
      label: tr(t, "cond_freezing_rain", "Freezing Rain"),
      icon: "🌧",
      labelKey: "cond_freezing_rain",
    };
  if (code === 61 || code === 63 || code === 65)
    return { label: tr(t, "cond_rain", "Rain"), icon: "🌧", labelKey: "cond_rain" };
  if (code === 71 || code === 73 || code === 75 || code === 76 || code === 77)
    return { label: tr(t, "cond_snow", "Snow"), icon: "🌨", labelKey: "cond_snow" };
  if (code === 80 || code === 81 || code === 82)
    return { label: tr(t, "cond_showers", "Rain Showers"), icon: "🌧", labelKey: "cond_showers" };
  if (code === 85 || code === 86)
    return {
      label: tr(t, "cond_snow_showers", "Snow Showers"),
      icon: "🌨",
      labelKey: "cond_snow_showers",
    };
  if (code === 95 || code === 96 || code === 99)
    return {
      label: tr(t, "cond_thunderstorm", "Thunderstorm"),
      icon: "⛈",
      labelKey: "cond_thunderstorm",
    };
  return { label: tr(t, "cond_unknown", "Unknown"), icon: "🌡", labelKey: "cond_unknown" };
}

export function uvCategory(uv: number, t?: TranslateFn): string {
  if (!Number.isFinite(uv) || uv < 0) return tr(t, "uv_low", "Low");
  if (uv <= 2) return tr(t, "uv_low", "Low");
  if (uv <= 5) return tr(t, "uv_moderate", "Moderate");
  if (uv <= 7) return tr(t, "uv_high", "High");
  if (uv <= 10) return tr(t, "uv_very_high", "Very High");
  return tr(t, "uv_extreme", "Extreme");
}

export function aqiCategory(
  aqi: number,
  t?: TranslateFn,
): {
  label: string;
  color: string;
  bg: string;
  level: "good" | "moderate" | "sensitive" | "unhealthy" | "very_unhealthy" | "hazardous";
} {
  if (!Number.isFinite(aqi) || aqi < 0) {
    return {
      label: tr(t, "aqi_good", "Good"),
      color: "text-emerald-500",
      bg: "bg-emerald-500/10 border-emerald-500/30",
      level: "good",
    };
  }
  if (aqi <= 50) {
    return {
      label: tr(t, "aqi_good", "Good"),
      color: "text-emerald-500",
      bg: "bg-emerald-500/10 border-emerald-500/30",
      level: "good",
    };
  }
  if (aqi <= 100) {
    return {
      label: tr(t, "aqi_moderate", "Moderate"),
      color: "text-amber-500",
      bg: "bg-amber-500/10 border-amber-500/30",
      level: "moderate",
    };
  }
  if (aqi <= 150) {
    return {
      label: tr(t, "aqi_sensitive", "Unhealthy for Sensitive Groups"),
      color: "text-orange-500",
      bg: "bg-orange-500/10 border-orange-500/30",
      level: "sensitive",
    };
  }
  if (aqi <= 200) {
    return {
      label: tr(t, "aqi_unhealthy", "Unhealthy"),
      color: "text-rose-500",
      bg: "bg-rose-500/10 border-rose-500/30",
      level: "unhealthy",
    };
  }
  if (aqi <= 300) {
    return {
      label: tr(t, "aqi_very_unhealthy", "Very Unhealthy"),
      color: "text-purple-500",
      bg: "bg-purple-500/10 border-purple-500/30",
      level: "very_unhealthy",
    };
  }
  return {
    label: tr(t, "aqi_hazardous", "Hazardous"),
    color: "text-rose-900 dark:text-rose-400",
    bg: "bg-rose-950/25 border-rose-900/40",
    level: "hazardous",
  };
}

export type SkyKey =
  "clear-day" | "clear-night" | "cloudy-day" | "cloudy-night" | "fog" | "rain" | "snow" | "storm";

export function skyKey(code: number, isDay: number = 1): SkyKey {
  const night = isDay === 0;
  if (code === 0 || code === 1) return night ? "clear-night" : "clear-day";
  if (code === 2 || code === 3) return night ? "cloudy-night" : "cloudy-day";
  if (code === 45 || code === 48) return "fog";
  if ((code >= 51 && code <= 67) || code === 80 || code === 81 || code === 82) return "rain";
  if (
    code === 71 ||
    code === 73 ||
    code === 75 ||
    code === 76 ||
    code === 77 ||
    code === 85 ||
    code === 86
  )
    return "snow";
  return "storm";
}

export function getWeatherAlert(
  w: Weather,
  t?: TranslateFn,
): { icon: string; message: string; severity: "info" | "warning" } | null {
  if (w.current.code >= 95) {
    return {
      icon: "⛈",
      message: tr(t, "alert_thunderstorm_warning", "Severe thunderstorm warning in this area."),
      severity: "warning",
    };
  }
  if (
    (w.current.code >= 51 && w.current.code <= 67) ||
    (w.current.code >= 80 && w.current.code <= 82)
  ) {
    return {
      icon: "🌧",
      message: tr(t, "alert_rain_slick", "Rain currently falling. Roads may be slick."),
      severity: "info",
    };
  }
  if (
    (w.current.code >= 71 && w.current.code <= 77) ||
    w.current.code === 85 ||
    w.current.code === 86
  ) {
    return {
      icon: "🌨",
      message: tr(t, "alert_snow_slick", "Snow currently falling. Roads may be slick."),
      severity: "info",
    };
  }
  return null;
}
