// src/lib/weatherSafe.ts
// V6 - NaN FIX - FREE, no new dependency
// Root cause: Ban Mai ... shows NaN°F, Feels like NaN°F, Humidity %, Hourly NaN°
// Math.round(undefined) = NaN. Math.round("31") works, Math.round(null) = 0, Math.round(undefined) = NaN.
// fetchWeather / Open-Meteo sometimes returns a different field name, a string, or undefined for one city.
// Example aliases: temp vs temperature vs temperature_2m, feels vs apparent_temperature,
// humidity vs relative_humidity_2m, wind_speed vs wind_speed_10m vs wind, uv vs uvIndex.
// Fix: pick first valid number from aliases, parse strings, never return NaN to UI. UI shows -- if truly missing.
// Also used by index.tsx to normalize right after fetch, so every child (WeatherView, modals, planner, radar) gets clean data.

export function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? (Object.is(v, -0) ? 0 : v) : null;
  if (typeof v === "string") {
    const n = parseFloat(v.replace(/[^0-9.\-+]/g, ""));
    return Number.isFinite(n) ? (Object.is(n, -0) ? 0 : n) : null;
  }
  return null;
}

export function pickNum(...vals: unknown[]): number | null {
  for (const v of vals) {
    const n = toNum(v);
    if (n !== null) return n;
  }
  return null;
}

function roundHalfAwayFromZero(n: number): number {
  return n >= 0 ? Math.floor(n + 0.5) : Math.ceil(n - 0.5);
}

export function fmtTemp(v: number | null | undefined): string {
  const n = toNum(v);
  return n === null ? "--" : String(roundHalfAwayFromZero(n));
}

export function fmtInt(v: number | null | undefined): string {
  const n = toNum(v);
  return n === null ? "--" : String(roundHalfAwayFromZero(n));
}

export function fmtHumidity(v: number | null | undefined): string {
  const n = toNum(v);
  return n === null ? "--%" : `${roundHalfAwayFromZero(n)}%`;
}

/**
 * A weather payload as it actually arrives: unknown shape, arbitrary extra keys.
 * Field access goes through `pick()` so the alias lookups stay typed instead of
 * hanging off `any`.
 */
type LooseFields = Record<string, unknown>;
type LooseWeather = LooseFields & {
  current?: LooseFields;
  hourly?: unknown;
  daily?: unknown;
};

/** Read one key from a loose payload. */
function pick(obj: LooseFields, key: string): unknown {
  return obj[key];
}

/** Try a list of known aliases on one object and return the first valid number. */
function pickAlias(obj: LooseFields, keys: readonly string[]): number | null {
  for (const k of keys) {
    const n = toNum(obj[k]);
    if (n !== null) return n;
  }
  return null;
}

const TEMP_KEYS = ["temp", "temperature", "temperature_2m", "temp_c", "temp_f"] as const;
const FEELS_KEYS = [
  "feels",
  "feels_like",
  "feelsLike",
  "apparent_temperature",
  "apparentTemperature",
  "feels_c",
  "feels_f",
] as const;
const HUMIDITY_KEYS = [
  "humidity",
  "relative_humidity",
  "relative_humidity_2m",
  "humidity_2m",
  "relativeHumidity",
] as const;
const WIND_KEYS = [
  "wind_speed",
  "wind",
  "wind_speed_10m",
  "windSpeed",
  "wind_speed_10",
  "wind_mph",
  "wind_kmh",
] as const;
const UV_KEYS = ["uv", "uvIndex", "uv_index", "uvIndexMax", "uv_index_max"] as const;
const AQI_KEYS = ["aqi", "air_quality", "airQuality", "aqi_value"] as const;
const PRESSURE_KEYS = ["pressure", "pressure_msl", "pressure_msl_hpa", "pressure_hpa"] as const;
const CODE_KEYS = ["code", "weather_code", "weathercode", "weatherCode"] as const;
/** Per-hour liquid amount. Open-Meteo's own name is `precipitation`. */
const HOURLY_PRECIP_KEYS = [
  "precipitation",
  "precip",
  "precipitation_amount",
  "precipitation_mm",
  "precipAmount",
] as const;
/** Per-hour snow amount. Open-Meteo's own name is `snowfall`. */
const HOURLY_SNOW_KEYS = ["snowfall", "snow", "snowfall_amount", "snow_cm", "snowAmount"] as const;
/**
 * Per-day daytime condition code. No source currently emits these - weather.ts
 * derives `codeDay`/`codeNight` from the hourly `is_day` split - so this alias
 * list only ever matches `codeDay` itself today. It is here so a payload that
 * DID carry a day/night split (a hypothetical Open-Meteo upgrade, or a
 * cached/legacy shape with different key names) resolves onto the canonical
 * field instead of being silently dropped.
 */
const CODE_DAY_KEYS = [
  "codeDay",
  "code_day",
  "weather_code_day",
  "day_code",
  "dayCode",
  "daycode",
] as const;
const CODE_NIGHT_KEYS = [
  "codeNight",
  "code_night",
  "weather_code_night",
  "night_code",
  "nightCode",
  "nightcode",
] as const;
/** Daily rain total. Open-Meteo's own name is `precipitation_sum`. */
const DAILY_PRECIP_KEYS = [
  "rainSum",
  "rain_sum",
  "precipitation_sum",
  "precipitation_sum_daily",
  "daily_precipitation",
  "precipitationDaily",
] as const;

/**
 * Normalize one Weather object. Keeps all other fields, only fixes numbers.
 *
 * `unit`: "metric" = °C, "imperial" = °F. If the source gives temp_c while the
 * unit is imperial, convert once. The payload is treated structurally
 * (LooseWeather) so the alias scan compiles without `any`; the result is cast
 * back to the caller's own T.
 */
export function normalizeWeather<T>(data: T, unit: string): T {
  try {
    if (data === null || typeof data !== "object") return data;
    const d = data as LooseWeather;
    const cur = d.current;
    if (!cur || typeof cur !== "object") return data;
    const isImperial = unit === "imperial";

    // Temp: try temp, temperature, temperature_2m, temp_c, temp_f
    let temp = pickAlias(cur, TEMP_KEYS);
    // Also check if temp was found from temp_c or temp_f specifically for conversion
    const tempFromC = toNum(pick(cur, "temp_c") ?? pick(cur, "temperature_c"));
    const tempFromF = toNum(pick(cur, "temp_f") ?? pick(cur, "temperature_f"));

    // If we have temp_c and target is imperial, or temp_f and target is metric, convert
    if (tempFromC !== null && isImperial) {
      temp = (tempFromC * 9) / 5 + 32;
    } else if (tempFromF !== null && !isImperial) {
      temp = ((tempFromF - 32) * 5) / 9;
    } else if (temp === null) {
      // Fallback: if no conversion needed, use what we found
      if (tempFromC !== null) temp = tempFromC;
      else if (tempFromF !== null) temp = tempFromF;
    }
    // Feels: feels, feels_like, apparent_temperature, apparentTemperature
    let feels = pickAlias(cur, FEELS_KEYS);
    if (feels === null && temp !== null) feels = temp;
    // Humidity: humidity, relative_humidity, relative_humidity_2m
    const humidity = pickAlias(cur, HUMIDITY_KEYS);
    // Wind: wind_speed, wind, wind_speed_10m, windSpeed, wind_mph, wind_kmh
    const windSpeed = pickAlias(cur, WIND_KEYS);
    // UV: uv, uvIndex, uv_index, uv_index_max
    const uv = pickAlias(cur, UV_KEYS);
    // AQI: aqi, air_quality, airQuality
    const aqi = pickAlias(cur, AQI_KEYS);
    // Pressure: pressure, pressure_msl, pressure_msl_hpa
    const pressure = pickAlias(cur, PRESSURE_KEYS);
    // Code: code, weather_code, weathercode
    const code = pickAlias(cur, CODE_KEYS) ?? pick(cur, "code") ?? 0;
    // is_day: is_day, isDay, daytime
    // No `?? 1` fallback: when the source omits is_day the answer is UNKNOWN,
    // and forcing 1 here would silently re-zero the null that weather.ts now
    // carries through for missing data (night rendered as day, UV advice wrong).
    const isDay = pick(cur, "is_day") ?? pick(cur, "isDay") ?? pick(cur, "daytime") ?? null;

    const fixedCurrent: LooseFields = {
      ...cur,
      temp: temp ?? pick(cur, "temp"),
      feels: feels ?? pick(cur, "feels"),
      humidity: humidity ?? pick(cur, "humidity"),
      wind_speed: windSpeed ?? pick(cur, "wind_speed"),
      wind: windSpeed ?? pick(cur, "wind"),
      uv: uv ?? pick(cur, "uv"),
      uvIndex: uv ?? pick(cur, "uvIndex"),
      aqi: aqi ?? pick(cur, "aqi"),
      pressure: pressure ?? pick(cur, "pressure"),
      code,
      is_day: isDay,
    };

    // Hourly: temp / temperature aliases, plus the two precipitation amounts the
    // radar's 6-hour outlook reads (added 2026-12-20). ALIAS RESOLUTION ONLY —
    // the value passes through untouched, because it already arrived in the unit
    // the request asked for. Converting here would double-convert for a display
    // that converts at the point of use (components/AlertHazardDetection.tsx:111
    // is that pattern) and would make the field's meaning depend on who called
    // the normaliser. A conditional spread (not `?? null`) because tsconfig sets
    // exactOptionalPropertyTypes: an absent amount must stay absent, not become a
    // key holding null that lib/radarOutlook.ts then has to distinguish from 0.
    let fixedHourly = d.hourly;
    if (Array.isArray(d.hourly)) {
      fixedHourly = d.hourly.map((entry: unknown) => {
        if (!entry || typeof entry !== "object") return entry;
        const h = entry as LooseFields;
        const ht = pickAlias(h, TEMP_KEYS);
        const precip = pickAlias(h, HOURLY_PRECIP_KEYS);
        const snow = pickAlias(h, HOURLY_SNOW_KEYS);
        return {
          ...h,
          temp: ht ?? pick(h, "temp"),
          code: pickAlias(h, ["code", "weather_code", "weathercode"]) ?? pick(h, "code"),
          ...(precip !== null ? { precipitation: precip } : {}),
          ...(snow !== null ? { snowfall: snow } : {}),
        };
      });
    }
    // Daily: max / min / code aliases, plus the day/night split codes and the
    // daily rain total (added 2026-12-22). The split fields resolve through an
    // alias list so a payload carrying a different key name still lands on the
    // canonical field. ALIAS RESOLUTION ONLY - the number passes through
    // untouched, exactly as the hourly precipitation/snowfall amounts above do.
    // A conditional spread (not `?? null`) because tsconfig sets
    // exactOptionalPropertyTypes: a day that has no daytime hour must leave
    // `codeDay` ABSENT, not set it to a key holding null, so a caller that
    // falls back to the daily `code` only when the field is missing (the
    // 7-day summary's day/night paragraphs) behaves correctly.
    let fixedDaily = d.daily;
    if (Array.isArray(d.daily)) {
      fixedDaily = d.daily.map((entry: unknown) => {
        if (!entry || typeof entry !== "object") return entry;
        const day = entry as LooseFields;
        const mx = pickAlias(day, ["max", "temp_max", "temperature_2m_max", "max_temp", "maximum"]);
        const mn = pickAlias(day, ["min", "temp_min", "temperature_2m_min", "min_temp", "minimum"]);
        const codeDay = pickAlias(day, CODE_DAY_KEYS);
        const codeNight = pickAlias(day, CODE_NIGHT_KEYS);
        const rainSum = pickAlias(day, DAILY_PRECIP_KEYS);
        // Per-period summaries (2026-12-23): the raw field passes through the
        // spread above; this normalizer repairs a corrupted cached payload
        // (a period whose numbers are strings or missing) instead of letting
        // one bad period blank out the whole daily paragraph.
        const periodsRaw = day["periods"];
        // Partial record: each period is optional, and within a period the
        // modal code / temp are optional too (a period whose hours had no
        // valid code is stored without `code`). Matches Weather["daily"][number]
        // ["periods"] in weather.ts.
        type NormalizedPeriod = {
          code?: number;
          tempLow?: number;
          tempHigh?: number;
          rain: number;
        };
        let fixedPeriods: Partial<
          Record<"morning" | "afternoon" | "evening" | "night", NormalizedPeriod>
        > | null = null;
        if (periodsRaw && typeof periodsRaw === "object" && !Array.isArray(periodsRaw)) {
          const out: Partial<
            Record<"morning" | "afternoon" | "evening" | "night", NormalizedPeriod>
          > = {};
          for (const key of ["morning", "afternoon", "evening", "night"] as const) {
            const p = (periodsRaw as Record<string, unknown>)[key];
            if (!p || typeof p !== "object") continue;
            const per = p as Record<string, unknown>;
            const pc = toNum(per["code"]);
            const pLo = toNum(per["tempLow"]);
            const pHi = toNum(per["tempHigh"]);
            const pRain = toNum(per["rain"]);
            if (pc === null && pLo === null && pHi === null && pRain === null) continue;
            const entry: NormalizedPeriod = { rain: pRain ?? 0 };
            if (pc !== null) entry.code = pc;
            if (pLo !== null) entry.tempLow = pLo;
            if (pHi !== null) entry.tempHigh = pHi;
            out[key] = entry;
          }
          if (Object.keys(out).length > 0) fixedPeriods = out;
        }
        // Drop the raw `periods` before spreading: a half-valid payload must
        // not leak through when normalization kept no period at all.
        const { periods: _rawPeriods, ...rest } = day;
        void _rawPeriods;
        return {
          ...rest,
          max: mx ?? pick(day, "max"),
          min: mn ?? pick(day, "min"),
          code: pickAlias(day, ["code", "weather_code", "weathercode"]) ?? pick(day, "code"),
          ...(codeDay !== null ? { codeDay } : {}),
          ...(codeNight !== null ? { codeNight } : {}),
          ...(rainSum !== null ? { rainSum } : {}),
          ...(fixedPeriods !== null ? { periods: fixedPeriods } : {}),
        };
      });
    }

    return {
      ...(d as LooseFields),
      current: fixedCurrent,
      hourly: fixedHourly,
      daily: fixedDaily,
    } as T;
  } catch {
    return data;
  }
}
