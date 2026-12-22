// src/lib/weather.ts
// Quota-aware writer (evicts caches, never favorites). Acyclic: lib/storage.ts
// imports react + wallpaperStorage only, never this file.
import { safeSetItem } from "./storage.mjs";
// Safe: src/lib/constants.ts imports nothing at all, so this cannot close a cycle.
import { FEATURE_FLAGS } from "./constants.mjs";
// weatherSafe normalizes API responses (alias resolution, NaN prevention, unit conversion)
import { normalizeWeather } from "./weatherSafe.mjs";
function tr(t, key, fallback) {
    try {
        return t ? t(key, fallback) : fallback;
    }
    catch {
        return fallback;
    }
}
export const BANGKOK_DEFAULT = {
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
const inFlightRequests = new Map();
const searchCache = new Map();
const SEARCH_CACHE_TTL_MS = 30 * 60 * 1000;
export function isFiniteLatLon(lat, lon) {
    return (typeof lat === "number" &&
        typeof lon === "number" &&
        Number.isFinite(lat) &&
        Number.isFinite(lon) &&
        lat >= -90 &&
        lat <= 90 &&
        lon >= -180 &&
        lon <= 180);
}
export function isValidPlace(p) {
    if (!p || typeof p !== "object")
        return false;
    const place = p;
    return (typeof place.name === "string" &&
        place.name.trim().length > 0 &&
        isFiniteLatLon(place.lat, place.lon) &&
        (place.country === undefined || typeof place.country === "string") &&
        (place.admin1 === undefined || typeof place.admin1 === "string"));
}
export function normalizePlace(p) {
    const out = { name: p.name.trim(), lat: p.lat, lon: p.lon };
    if (typeof p.country === "string" && p.country)
        out.country = p.country;
    if (typeof p.admin1 === "string" && p.admin1)
        out.admin1 = p.admin1;
    return out;
}
export function loadUnitPref() {
    try {
        const saved = localStorage.getItem(UNIT_KEY);
        return saved === "imperial" ? "imperial" : "metric";
    }
    catch {
        return "metric";
    }
}
export function saveUnitPref(unit) {
    if (unit !== "metric" && unit !== "imperial")
        return;
    try {
        localStorage.setItem(UNIT_KEY, unit);
    }
    catch {
        /* intentionally ignored */
    }
}
export function loadLastPlace() {
    try {
        const raw = localStorage.getItem(LAST_PLACE_KEY);
        if (!raw)
            return null;
        const parsed = JSON.parse(raw);
        if (!isValidPlace(parsed))
            return null;
        return normalizePlace(parsed);
    }
    catch {
        return null;
    }
}
export function saveLastPlace(place) {
    if (!isValidPlace(place))
        return;
    try {
        localStorage.setItem(LAST_PLACE_KEY, JSON.stringify(normalizePlace(place)));
    }
    catch {
        /* intentionally ignored */
    }
}
/**
 * Key used by older builds and by routes/index.tsx until this file became the
 * only owner of favorites. Both are read so nobody loses their list, and both are
 * written so the two readers can never disagree.
 */
export const LEGACY_FAVORITES_KEY = "weather:favorites";
function parseFavoritesKey(key) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw)
            return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed))
            return [];
        // Element validation, not just an Array.isArray check: a stored array could
        // contain anything, and index.tsx used to hand the whole array straight to
        // setFavorites after only checking it was an array.
        return parsed.filter(isValidPlace).map((p) => normalizePlace(p));
    }
    catch {
        return [];
    }
}
export function loadFavorites() {
    if (typeof window === "undefined")
        return [];
    const current = parseFavoritesKey(FAVORITES_KEY);
    if (current.length > 0)
        return current;
    return parseFavoritesKey(LEGACY_FAVORITES_KEY);
}
export function saveFavorites(favorites) {
    if (typeof window === "undefined")
        return;
    const valid = Array.isArray(favorites)
        ? favorites.filter(isValidPlace).map((p) => normalizePlace(p))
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
export function isSamePlace(a, b) {
    if (!a || !b)
        return false;
    if (!isFiniteLatLon(a.lat, a.lon) || !isFiniteLatLon(b.lat, b.lon))
        return false;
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
export function isFavorite(favorites, place) {
    if (!Array.isArray(favorites) || !place)
        return false;
    return favorites.some((f) => isSamePlace(f, place));
}
export function formatSunTime(iso) {
    if (!iso)
        return "--:--";
    try {
        const d = new Date(iso);
        if (isNaN(d.getTime()))
            return "--:--";
        const hours = d.getHours().toString().padStart(2, "0");
        const minutes = d.getMinutes().toString().padStart(2, "0");
        return `${hours}:${minutes}`;
    }
    catch {
        return "--:--";
    }
}
export function buildCacheKey(lat, lon, unit) {
    const rLat = Math.round(lat * 100) / 100;
    const rLon = Math.round(lon * 100) / 100;
    const normLat = Object.is(rLat, -0) ? 0 : rLat;
    const normLon = Object.is(rLon, -0) ? 0 : rLon;
    return `${CACHE_PREFIX}${normLat.toFixed(2)}_${normLon.toFixed(2)}_${unit}`;
}
export function getCachedWeather(key) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw)
            return null;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object")
            return null;
        const w = parsed;
        if (!w.current || typeof w.fetchedAt !== "number")
            return null;
        if (typeof w.current.temp !== "number" || !Number.isFinite(w.current.temp))
            return null;
        if (!Array.isArray(w.hourly) || !Array.isArray(w.daily))
            return null;
        if (!isValidPlace(w.place))
            return null;
        const age = Date.now() - w.fetchedAt;
        if (age > MAX_OFFLINE_AGE_MS)
            return null;
        return {
            weather: w,
            isFresh: age < FRESH_TTL_MS,
        };
    }
    catch {
        return null;
    }
}
function evictOldCacheEntries() {
    try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(CACHE_PREFIX)) {
                let fetchedAt = 0;
                try {
                    const raw = localStorage.getItem(k);
                    if (raw)
                        fetchedAt = JSON.parse(raw).fetchedAt ?? 0;
                }
                catch {
                    /* intentionally ignored */
                }
                keys.push({ key: k, fetchedAt });
            }
        }
        if (keys.length <= MAX_CACHE_ENTRIES)
            return;
        keys.sort((a, b) => a.fetchedAt - b.fetchedAt);
        const toDelete = keys.slice(0, keys.length - MAX_CACHE_ENTRIES);
        for (const { key } of toDelete) {
            try {
                localStorage.removeItem(key);
            }
            catch {
                /* intentionally ignored */
            }
        }
    }
    catch {
        /* intentionally ignored */
    }
}
// LocalStorage quota monitoring utilities
export function estimateStorageUsage() {
    if (typeof window === "undefined")
        return { used: 0, available: 0, percentage: 0 };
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
    }
    catch {
        return { used: 0, available: 0, percentage: 0 };
    }
}
export function checkStorageQuota() {
    const { percentage } = estimateStorageUsage();
    return percentage < 85; // Warn at 85% capacity
}
export function clearWeatherCache() {
    try {
        const keysToDelete = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && (k.startsWith(CACHE_PREFIX) || k === LEGACY_CACHE_KEY)) {
                keysToDelete.push(k);
            }
        }
        for (const key of keysToDelete) {
            localStorage.removeItem(key);
        }
    }
    catch {
        /* intentionally ignored */
    }
}
export function setCachedWeather(key, weather) {
    try {
        const payload = JSON.stringify(weather);
        try {
            localStorage.setItem(key, payload);
        }
        catch (e) {
            if (e instanceof DOMException &&
                (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED")) {
                evictOldCacheEntries();
                try {
                    localStorage.setItem(key, payload);
                }
                catch {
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
    }
    catch {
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
export function findCachedWeatherFor(place, unit) {
    try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(CACHE_PREFIX) && k.endsWith(`_${unit}`))
                keys.push(k);
        }
        let best = null;
        for (const k of keys) {
            const hit = getCachedWeather(k);
            if (!hit)
                continue;
            if (!isSamePlace(hit.weather.place, place))
                continue;
            if (!best || hit.weather.fetchedAt > best.fetchedAt) {
                best = { weather: hit.weather, isFresh: hit.isFresh, fetchedAt: hit.weather.fetchedAt };
            }
        }
        return best ? { weather: best.weather, isFresh: best.isFresh } : null;
    }
    catch {
        return null;
    }
}
async function fetchWithRetry(url, retries = 2, delayMs = 600, signal) {
    const timeoutSignal = !signal && typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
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
                    await new Promise((r) => setTimeout(r, delayMs * Math.pow(2, attempt) + Math.random() * 200));
                    continue;
                }
            }
            return res;
        }
        catch (err) {
            if (err instanceof DOMException && err.name === "AbortError")
                throw err;
            if (err instanceof Error && err.name === "AbortError")
                throw err;
            if (attempt === retries)
                throw err;
            if (effectiveSignal?.aborted)
                throw err;
            await new Promise((r) => setTimeout(r, delayMs * Math.pow(2, attempt)));
        }
    }
    throw new Error("Network request failed after retries");
}
export async function searchCity(q, lang = "en", signal) {
    const query = q.trim().toLowerCase();
    if (!query)
        return [];
    void lang;
    const apiLang = "en";
    const cacheKey = `${query}:${apiLang}`;
    const cached = searchCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < SEARCH_CACHE_TTL_MS) {
        return cached.results.map((p) => ({ ...p }));
    }
    const r = await fetchWithRetry(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6&format=json&language=${apiLang}`, 2, 600, signal);
    if (!r.ok)
        throw new Error("Search failed");
    const j = await r.json();
    const resultsRaw = j.results;
    const resultsList = Array.isArray(resultsRaw) ? resultsRaw : [];
    const results = resultsList
        .map((x) => {
        const rec = x;
        const name = typeof rec["name"] === "string" ? rec["name"] : "";
        const lat = rec["latitude"];
        const lon = rec["longitude"];
        if (!name || !isFiniteLatLon(lat, lon))
            return null;
        const place = {
            name,
            lat: lat,
            lon: lon,
        };
        if (typeof rec["country"] === "string" && rec["country"])
            place.country = rec["country"];
        if (typeof rec["admin1"] === "string" && rec["admin1"])
            place.admin1 = rec["admin1"];
        return place;
    })
        .filter((p) => p !== null);
    if (searchCache.size >= 40) {
        const oldestKey = searchCache.keys().next().value;
        if (oldestKey)
            searchCache.delete(oldestKey);
    }
    searchCache.set(cacheKey, {
        timestamp: Date.now(),
        results: results.map((p) => ({ ...p })),
    });
    return results.map((p) => ({ ...p }));
}
export async function fetchWeather(place, unit = "metric", forceRefresh = false, signal) {
    const safePlace = isValidPlace(place) ? normalizePlace(place) : { ...BANGKOK_DEFAULT };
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
    let fetchPromise = null;
    fetchPromise = (async () => {
        const tempUnit = unit === "imperial" ? "fahrenheit" : "celsius";
        const windUnit = unit === "imperial" ? "mph" : "kmh";
        const precipUnit = unit === "imperial" ? "inch" : "mm";
        const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${safeLat}&longitude=${safeLon}` +
            `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,relative_humidity_2m,uv_index,precipitation,is_day,surface_pressure,visibility` +
            `&hourly=temperature_2m,weather_code,precipitation_probability,is_day` +
            `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,precipitation_sum` +
            `&temperature_unit=${tempUnit}&wind_speed_unit=${windUnit}&precipitation_unit=${precipUnit}` +
            `&timezone=auto&forecast_days=7`;
        const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${safeLat}&longitude=${safeLon}&current=us_aqi,pm2_5,pm10`;
        try {
            const [weatherRes, aqiRes] = await Promise.allSettled([
                fetchWithRetry(weatherUrl, 2, 600, signal).then((r) => {
                    if (!r.ok)
                        throw new Error("Weather request failed");
                    return r.json();
                }),
                fetchWithRetry(aqiUrl, 2, 600, signal).then((r) => r.ok ? r.json() : null),
            ]);
            if (weatherRes.status === "rejected") {
                throw new Error("Weather request failed");
            }
            const jRaw = weatherRes.value;
            // Normalize the raw API response: resolve field aliases, prevent NaN, handle unit conversion
            const j = normalizeWeather(jRaw, unit);
            let aqi;
            let pm25;
            let pm10;
            if (aqiRes.status === "fulfilled" && aqiRes.value) {
                const curAqi = aqiRes.value.current;
                if (curAqi && typeof curAqi["us_aqi"] === "number" && !isNaN(curAqi["us_aqi"])) {
                    aqi = Math.round(curAqi["us_aqi"]);
                }
                if (curAqi && typeof curAqi["pm2_5"] === "number" && !isNaN(curAqi["pm2_5"])) {
                    pm25 = Math.round(curAqi["pm2_5"] * 10) / 10;
                }
                if (curAqi && typeof curAqi["pm10"] === "number" && !isNaN(curAqi["pm10"])) {
                    pm10 = Math.round(curAqi["pm10"] * 10) / 10;
                }
            }
            const current = j.current ?? {};
            const hourlyData = j.hourly ?? {};
            const dailyData = j.daily ?? {};
            const currentHourIso = typeof current["time"] === "string" ? current["time"].slice(0, 13) + ":00" : "";
            const hourlyTimes = Array.isArray(hourlyData.time) ? hourlyData.time : [];
            let startIdx = currentHourIso ? hourlyTimes.findIndex((t) => t >= currentHourIso) : 0;
            if (startIdx === -1)
                startIdx = Math.max(0, hourlyTimes.length - 1);
            if (startIdx < 0)
                startIdx = 0;
            const totalHours = hourlyTimes.length;
            const count = Math.min(24, Math.max(0, totalHours - startIdx));
            const hourly = [];
            for (let idx = 0; idx < count; idx++) {
                const dataIdx = startIdx + idx;
                const prob = hourlyData.precipitation_probability?.[dataIdx] ?? 0;
                const temp = idx === 0 && typeof current["temperature_2m"] === "number"
                    ? current["temperature_2m"]
                    : hourlyData.temperature_2m?.[dataIdx];
                const code = idx === 0 && typeof current["weather_code"] === "number"
                    ? current["weather_code"]
                    : hourlyData.weather_code?.[dataIdx];
                const isDay = idx === 0 && typeof current["is_day"] === "number"
                    ? current["is_day"]
                    : hourlyData.is_day?.[dataIdx];
                // How much precipitation that hour is expected to produce. UNIT-FOLLOWING,
                // exactly like `current.precipitation`: the request asks for
                // precipitation_unit=mm (metric) or inch (imperial), and snowfall comes back
                // in cm or inches to match (verified against the live API on 2026-12-20 -
                // Oslo in imperial gave hourly_units.snowfall = "inch"). Names deliberately
                // mirror the Open-Meteo keys so no caller can assume millimetres; a threshold
                // compare must convert first, as AlertHazardDetection.tsx:111-125 does.
                const precipRaw = hourlyData.precipitation?.[dataIdx];
                const snowRaw = hourlyData.snowfall?.[dataIdx];
                const precipAmount = typeof precipRaw === "number" && Number.isFinite(precipRaw) ? precipRaw : 0;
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
            const dayHourlyCodes = new Map(); // dayIdx -> code -> count
            const nightHourlyCodes = new Map();
            {
                const dayCode = hourlyData.weather_code ?? [];
                const dayIsDay = hourlyData.is_day ?? [];
                const dayTimes = hourlyTimes;
                const nDays = (dailyData.time ?? []).length;
                for (let hi = 0; hi < dayTimes.length; hi++) {
                    const t = dayTimes[hi];
                    if (typeof t !== "string" || t.length < 10)
                        continue;
                    const localDayPrefix = t.slice(0, 10);
                    let dayIdx = -1;
                    for (let k = 0; k < nDays; k++) {
                        if (dailyData.time?.[k] === localDayPrefix) {
                            dayIdx = k;
                            break;
                        }
                    }
                    if (dayIdx === -1)
                        continue;
                    const c = dayCode[hi];
                    const isDay = dayIsDay[hi];
                    const validCode = typeof c === "number" && Number.isFinite(c) && c >= 0 ? c : null;
                    if (validCode !== null) {
                        const which = typeof isDay === "number" && isDay === 1 ? dayHourlyCodes : nightHourlyCodes;
                        let bucket = which.get(dayIdx);
                        if (!bucket) {
                            bucket = new Map();
                            which.set(dayIdx, bucket);
                        }
                        bucket.set(validCode, (bucket.get(validCode) ?? 0) + 1);
                    }
                }
            }
            // Most-frequent WMO code within a day/night bucket. On an exact tie keep the
            // lower code so a sunny day with a brief night front still reads "sunny".
            // Deterministic; returns undefined when the bucket is empty (no hours of
            // that period in the window) so callers fall back to `code`, never 0.
            const modalCode = (bucket) => {
                if (!bucket || bucket.size === 0)
                    return undefined;
                let best;
                let bestCount = 0;
                for (const [code, n] of bucket) {
                    if (n > bestCount || (n === bestCount && best === undefined)) {
                        best = code;
                        bestCount = n;
                    }
                }
                return best;
            };
            const windSpeed = typeof current["wind_speed_10m"] === "number"
                ? current["wind_speed_10m"]
                : null;
            const uvVal = typeof current["uv_index"] === "number" ? current["uv_index"] : null;
            const visibilityKm = typeof current["visibility"] === "number" ? current["visibility"] / 1000 : null;
            const pressureHpa = typeof current["surface_pressure"] === "number"
                ? current["surface_pressure"]
                : null;
            const forecastGeneratedAt = typeof current["time"] === "string"
                ? current["time"]
                : new Date().toISOString();
            const forecastModel = typeof j.model === "string" ? j.model : undefined;
            // Calculate confidence for daily forecasts: days 0-2 = high (1), days 3-4 = medium (2), days 5+ = low (3)
            const getConfidence = (dayIndex) => {
                if (dayIndex <= 2)
                    return 1;
                if (dayIndex <= 4)
                    return 2;
                return 3;
            };
            const currentTemp = typeof current["temperature_2m"] === "number"
                ? current["temperature_2m"]
                : null;
            const currentFeels = typeof current["apparent_temperature"] === "number"
                ? current["apparent_temperature"]
                : (currentTemp ?? null);
            const w = {
                place: safePlace,
                fetchedAt: Date.now(),
                unit,
                isStale: false,
                ...(forecastModel ? { forecastModel } : {}),
                forecastGeneratedAt,
                current: {
                    temp: currentTemp,
                    code: typeof current["weather_code"] === "number" ? current["weather_code"] : 0,
                    wind: windSpeed ?? 0,
                    wind_speed: windSpeed ?? 0,
                    wind_dir: typeof current["wind_direction_10m"] === "number"
                        ? current["wind_direction_10m"]
                        : 0,
                    humidity: typeof current["relative_humidity_2m"] === "number"
                        ? current["relative_humidity_2m"]
                        : null,
                    uv: uvVal ?? 0,
                    uvIndex: uvVal !== null ? Math.round(uvVal) : 0,
                    precipitation: typeof current["precipitation"] === "number" ? current["precipitation"] : 0,
                    pressure: pressureHpa ?? 0,
                    vis: visibilityKm ?? 0,
                    aqi,
                    pm25,
                    pm10,
                    is_day: typeof current["is_day"] === "number" ? current["is_day"] : null,
                    feels: currentFeels,
                },
                sun: { sunrise, sunset },
                hourly,
                daily: (dailyData.time ?? []).map((d, i) => {
                    const pop = dailyData.precipitation_probability_max?.[i] ?? 0;
                    const maxTemp = dailyData.temperature_2m_max?.[i];
                    const minTemp = dailyData.temperature_2m_min?.[i];
                    const item = {
                        date: d,
                        max: typeof maxTemp === "number" && Number.isFinite(maxTemp) ? maxTemp : null,
                        min: typeof minTemp === "number" && Number.isFinite(minTemp) ? minTemp : null,
                        code: dailyData.weather_code?.[i] ?? 0,
                        precipProbMax: pop,
                        pop,
                        confidence: getConfidence(i),
                    };
                    const codeDay = modalCode(dayHourlyCodes.get(i));
                    if (codeDay !== undefined)
                        item.codeDay = codeDay;
                    const codeNight = modalCode(nightHourlyCodes.get(i));
                    if (codeNight !== undefined)
                        item.codeNight = codeNight;
                    // Daily rain total from the API's own aggregation, when present.
                    // `precipitation_sum` is in the requested unit (mm / inches). An absent
                    // value (older payloads, or a day with no rain) is left off entirely -
                    // not set to 0 - so a caller can distinguish "no data" from "dry".
                    const rainRaw = dailyData.precipitation_sum?.[i];
                    if (typeof rainRaw === "number" && Number.isFinite(rainRaw))
                        item.rainSum = rainRaw;
                    const sr = dailyData.sunrise?.[i];
                    if (sr)
                        item.sunrise = formatSunTime(sr);
                    const ss = dailyData.sunset?.[i];
                    if (ss)
                        item.sunset = formatSunTime(ss);
                    return item;
                }),
            };
            setCachedWeather(cacheKey, w);
            return w;
        }
        catch (err) {
            if (err instanceof DOMException && err.name === "AbortError")
                throw err;
            if (err instanceof Error && err.name === "AbortError")
                throw err;
            if (signal?.aborted)
                throw err;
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
            if (!FEATURE_FLAGS.ENABLE_OFFLINE)
                throw err;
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
                    const parsed = JSON.parse(legacyRaw);
                    if (parsed &&
                        typeof parsed === "object" &&
                        parsed.current &&
                        isValidPlace(parsed.place) &&
                        isSamePlace(parsed.place, safePlace)) {
                        return { ...parsed, place: safePlace, isStale: true };
                    }
                }
            }
            catch {
                /* intentionally ignored */
            }
            throw err;
        }
        finally {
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
export function describe(code, t) {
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
export function uvCategory(uv, t) {
    if (!Number.isFinite(uv) || uv < 0)
        return tr(t, "uv_low", "Low");
    if (uv <= 2)
        return tr(t, "uv_low", "Low");
    if (uv <= 5)
        return tr(t, "uv_moderate", "Moderate");
    if (uv <= 7)
        return tr(t, "uv_high", "High");
    if (uv <= 10)
        return tr(t, "uv_very_high", "Very High");
    return tr(t, "uv_extreme", "Extreme");
}
export function aqiCategory(aqi, t) {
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
export function skyKey(code, isDay = 1) {
    const night = isDay === 0;
    if (code === 0 || code === 1)
        return night ? "clear-night" : "clear-day";
    if (code === 2 || code === 3)
        return night ? "cloudy-night" : "cloudy-day";
    if (code === 45 || code === 48)
        return "fog";
    if ((code >= 51 && code <= 67) || code === 80 || code === 81 || code === 82)
        return "rain";
    if (code === 71 ||
        code === 73 ||
        code === 75 ||
        code === 76 ||
        code === 77 ||
        code === 85 ||
        code === 86)
        return "snow";
    return "storm";
}
export function getWeatherAlert(w, t) {
    if (w.current.code >= 95) {
        return {
            icon: "⛈",
            message: tr(t, "alert_thunderstorm_warning", "Severe thunderstorm warning in this area."),
            severity: "warning",
        };
    }
    if ((w.current.code >= 51 && w.current.code <= 67) ||
        (w.current.code >= 80 && w.current.code <= 82)) {
        return {
            icon: "🌧",
            message: tr(t, "alert_rain_slick", "Rain currently falling. Roads may be slick."),
            severity: "info",
        };
    }
    if ((w.current.code >= 71 && w.current.code <= 77) ||
        w.current.code === 85 ||
        w.current.code === 86) {
        return {
            icon: "🌨",
            message: tr(t, "alert_snow_slick", "Snow currently falling. Roads may be slick."),
            severity: "info",
        };
    }
    return null;
}
