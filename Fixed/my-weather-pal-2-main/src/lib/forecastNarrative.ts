// src/lib/forecastNarrative.ts
//
// WHY THIS FILE EXISTS (2026-12-31)
//   The 2026-12-23 round built the per-period DATA for the daily summary —
//   `periods` (morning / afternoon / evening / night, each with a temperature
//   RANGE, a representative condition code and a rain total) is derived in
//   weather.ts, validated in weatherSafe.ts, and carried all the way through
//   ForecastDetailModal's own cleaner. Six i18n keys were written and translated
//   into all 14 languages (dnd_period_morning/afternoon/evening/night, dnd_wear,
//   daily_summary). None of it was ever rendered: no component in src/ asked for
//   any of those keys. So the forecast card printed only "Day … up to 31° /
//   Night … down to 20°" and the What to Wear card printed ONE sentence derived
//   from the temperature right now. That is why the summary read thin — the
//   pipeline was primed and idle.
//
//   This module is the missing thinking layer. It aggregates data the app
//   ALREADY has into the shape of the sample the user supplied ("In Don Tako"):
//   an opener reading current conditions, a "Today & Tomorrow" paragraph that
//   describes how the day MOVES (clouds clearing into bright afternoon sunshine),
//   a "Looking Ahead" paragraph over the rest of the week, and per-period
//   "What to Wear & Do" lines.
//
// HARD CONSTRAINT: NO INVENTED PROSE
//   Every sentence here is an i18n template with numeric placeholders, and every
//   word it interpolates (a condition label, a wind band, an outfit advice string)
//   is a key that ALREADY exists in all 14 shipped dictionaries. The rule that
//   broke the 2026-12-23 guide round was 12 languages falling back to English
//   because a block held only en+th; concatenating English words around translated
//   numbers would do the same thing more quietly. So: templates carry the grammar,
//   the dictionaries carry the words, and nothing here builds a sentence out of
//   English string literals. New keys were added to all 14 locales in the same
//   round, and the i18n parity test counts them.
//
// WHY THE BANDS LOOK ARBITRARY (each is tied to something a reader can feel)
//   - Humidity 70 / 85 %: the muggy thresholds. 70 % is where a warm day starts
//     to feel damp rather than dry; 85 % is where it reads as muggy outright.
//   - Dew point is preferred over relative humidity when the app can compute it,
//     for the same reason humidity_dew_point_desc already states: relative
//     humidity is temperature-dependent, the dew point is the mugginess.
//   - Rain probability 20 / 40 / 70 %: matches the tiers the hourly strip and
//     the alert watcher already treat as "possible / likely / heavy".
//   - Precipitation sum 0.5 mm: below this an "80 % chance" with nothing to show
//     for it is a shower, not a wet day.
//   - Wind bands reuse the Beaufort bands in wind_band_* unchanged.
//   - Temperature bands reuse computeOutfitRecommendation's own ladder (hot 35 /
//     warm 27 / mild 20 / cool 12 / cold 5) so the summary and the outfit table
//     can never disagree about what "warm" means.

import { describe, type TranslateFn, type Weather, type WeatherUnit } from "./weather";
import { computeOutfitRecommendation } from "./outfitData";

// ---------------------------------------------------------------------------
// Public shape
// ---------------------------------------------------------------------------

export type NarrativePeriodName = "morning" | "afternoon" | "evening" | "night";

/** The order the summary reads in. The sample opens on the morning, not midnight. */
export const NARRATIVE_PERIOD_ORDER: readonly NarrativePeriodName[] = [
  "morning",
  "afternoon",
  "evening",
  "night",
];

export interface WearLine {
  period: NarrativePeriodName;
  /** `dnd_period_morning` … already translated in all 14 languages. */
  labelKey: string;
  /** Condition label key for the period (cond_clear, cond_drizzle, …). */
  conditionKey: string;
  conditionFallback: string;
  /**
   * Period temperature range, already rounded, in the active unit.
   * `low === high` means the period carried a single usable hour and the
   * renderer must print "21°", not "21–21°".
   */
  low: number | null;
  high: number | null;
  /** True when neither bound is usable, so the renderer prints no temperature. */
  hasTemp: boolean;
  /**
   * The wear advice: `outfit_summary_*` for the selected context, i.e. the same
   * translated sentence the What to Wear table already used. Never a new string.
   */
  adviceKey: string;
  adviceFallback: string;
  /** Outfit chip keys for this period, from the existing 53-key chip vocabulary. */
  chips: { labelKey: string; fallback: string; icon: string }[];
}

export interface WeekOutlook {
  /** `true` when there are fewer than 3 days to talk about — hide the section. */
  available: boolean;
  /** Highest daily maximum over the outlook window (rounded, active unit). */
  highMax: number | null;
  /** Lowest daily minimum over the outlook window (rounded, active unit). */
  lowMin: number | null;
  /** How many days in the window carry meaningful rain. */
  wetDays: number;
  /** Total days in the window. */
  dayCount: number;
  /** True when no day in the window carries meaningful rain. */
  allDry: boolean;
  /** True when rain shows up only in the later half of the window. */
  rainLateOnly: boolean;
  /** Dominant sky over the window: dry, wet, or mixed. */
  wetnessKey: string;
  wetnessFallback: string;
  /** Number of nights below 15 °C-equivalent, used for the "chilly nights" clause. */
  chillyNights: number;
}

export interface ForecastNarrative {
  /** Opener: current conditions read as a sentence. Null when no current data. */
  openerKey: string | null;
  openerFallback: string | null;
  openerVars: Record<string, string | number>;
  /**
   * Today & Tomorrow. Two rendered sentences plus a short movement phrase
   * describing how today changes through the day ("Clouds clear out quickly
   * this morning, giving way to bright afternoon sunshine").
   */
  movementKey: string | null;
  movementFallback: string | null;
  movementVars: Record<string, string | number>;
  todaySentenceVars: Record<string, string | number>;
  /** Present only when the forecast carries a second day. */
  tomorrowVars: Record<string, string | number> | null;
  week: WeekOutlook;
  wear: WearLine[];
  /** True when nothing at all could be derived, so the card can hide itself. */
  empty: boolean;
}

// ---------------------------------------------------------------------------
// Thresholds (see the header for why each value is what it is)
// ---------------------------------------------------------------------------

const HUMID_MUGGY = 70;
const HUMID_VERYMUGGY = 85;
/** Dew-point ladder, matching humidity_dew_point_desc's own stated bands. */
const DEW_DRY = 15;
const DEW_MUGGY = 21;
const RAIN_SLIGHT = 20;
const RAIN_LIKELY = 40;
const RAIN_HEAVY = 70;
/** mm. Below this a high chance with nothing measurable is a shower, not rain. */
const RAIN_MEANINGFUL_MM = 0.5;
/** °C. A night this cool earns the "chilly nights" clause. */
const CHILLY_C = 15;
/** Shortest day that still gets described as sunny rather than just "dry". */
const SUNNY_POP_MAX = 20;

// ---------------------------------------------------------------------------
// Small numeric helpers
// ---------------------------------------------------------------------------

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function round(v: number): number {
  return Math.round(v);
}

/**
 * mm threshold against a value that may be in inches. Same conversion the alert
 * watcher uses (AlertHazardDetection: inches × 25.4).
 */
function atLeastRain(amount: number | null, unit: WeatherUnit, mm: number): boolean {
  if (amount === null) return false;
  const asMm = unit === "imperial" ? amount * 25.4 : amount;
  return asMm >= mm;
}

/** Approximate dew point from temperature and relative humidity (Magnus, Magnus-Tetens). */
export function approxDewPointC(tempC: number, humidityPct: number): number | null {
  if (!Number.isFinite(tempC) || !Number.isFinite(humidityPct)) return null;
  const h = Math.min(100, Math.max(1, humidityPct));
  if (h <= 0) return null;
  const alpha = Math.log(h / 100) + (17.625 * tempC) / (243.04 + tempC);
  return (243.04 * alpha) / (17.625 - alpha);
}

// ---------------------------------------------------------------------------
// Mugginess. Prefers the dew point, falls back to relative humidity.
// ---------------------------------------------------------------------------

type MugginessKey =
  "narr_muggy_dry" | "narr_muggy_comfort" | "narr_muggy_muggy" | "narr_muggy_oppressive";

const MUGGINESS_FALLBACK: Record<MugginessKey, string> = {
  narr_muggy_dry: "dry",
  narr_muggy_comfort: "comfortable",
  narr_muggy_muggy: "slightly muggy",
  narr_muggy_oppressive: "muggy",
};

function mugginessKey(tempC: number | null, humidity: number | null): MugginessKey | null {
  const dew = tempC !== null && humidity !== null ? approxDewPointC(tempC, humidity) : null;
  if (dew !== null && Number.isFinite(dew)) {
    if (dew < DEW_DRY) return "narr_muggy_dry";
    if (dew >= DEW_MUGGY) return "narr_muggy_oppressive";
    // Between the two: use relative humidity to split comfortable from muggy,
    // because that is the band where RH still carries information.
    if (humidity !== null && humidity >= HUMID_MUGGY) return "narr_muggy_muggy";
    return "narr_muggy_comfort";
  }
  if (humidity === null) return null;
  if (humidity < 50) return "narr_muggy_dry";
  if (humidity < HUMID_MUGGY) return "narr_muggy_comfort";
  if (humidity < HUMID_VERYMUGGY) return "narr_muggy_muggy";
  return "narr_muggy_oppressive";
}

// ---------------------------------------------------------------------------
// Beaufort band: reuse the existing wind_band_* labels verbatim.
// ---------------------------------------------------------------------------

const WIND_BANDS: { maxKmh: number; key: string; fallback: string }[] = [
  { maxKmh: 5, key: "wind_band_calm", fallback: "Calm / Light Air" },
  { maxKmh: 19, key: "wind_band_light_breeze", fallback: "Light to Gentle Breeze" },
  { maxKmh: 38, key: "wind_band_moderate", fallback: "Moderate to Fresh Breeze" },
  { maxKmh: 61, key: "wind_band_strong", fallback: "Strong Breeze to Near Gale" },
  { maxKmh: 102, key: "wind_band_gale", fallback: "Gale to Severe Gale" },
  {
    maxKmh: Number.POSITIVE_INFINITY,
    key: "wind_band_storm",
    fallback: "Storm to Hurricane Force",
  },
];

export function windBandFor(windKmh: number): { key: string; fallback: string } {
  for (const band of WIND_BANDS) {
    if (windKmh < band.maxKmh) return { key: band.key, fallback: band.fallback };
  }
  // WIND_BANDS is non-empty by construction; fall back to the final band.
  const last = WIND_BANDS[WIND_BANDS.length - 1]!;
  return { key: last.key, fallback: last.fallback };
}

// ---------------------------------------------------------------------------
// Rain chance band
// ---------------------------------------------------------------------------

type RainBandKey = "narr_rain_none" | "narr_rain_slight" | "narr_rain_likely" | "narr_rain_heavy";

const RAIN_BAND_FALLBACK: Record<RainBandKey, string> = {
  narr_rain_none: "no rain",
  narr_rain_slight: "slight rain chances",
  narr_rain_likely: "rain likely",
  narr_rain_heavy: "heavy rain",
};

export function rainBandKey(pop: number): RainBandKey {
  if (pop < RAIN_SLIGHT) return "narr_rain_none";
  if (pop < RAIN_LIKELY) return "narr_rain_slight";
  if (pop < RAIN_HEAVY) return "narr_rain_likely";
  return "narr_rain_heavy";
}

// ---------------------------------------------------------------------------
// Temperature band label. Reuses the outfit ladder so the two never disagree.
// ---------------------------------------------------------------------------

type TempBandKey =
  "narr_band_hot" | "narr_band_warm" | "narr_band_mild" | "narr_band_cool" | "narr_band_cold";

const TEMP_BAND_FALLBACK: Record<TempBandKey, string> = {
  narr_band_hot: "hot",
  narr_band_warm: "warm",
  narr_band_mild: "mild",
  narr_band_cool: "cool",
  narr_band_cold: "cold",
};

/**
 * Same cut points as getWeatherCondition in outfitData.ts (35 / 27 / 20 / 12 / 5),
 * collapsed to the five labels this prose needs. Below 12 °C the summary says
 * "cold"; the outfit table still has its own finer "freezing" advice, which it
 * renders itself.
 */
export function tempBandKey(tempC: number): TempBandKey {
  if (tempC >= 35) return "narr_band_hot";
  if (tempC >= 27) return "narr_band_warm";
  if (tempC >= 20) return "narr_band_mild";
  if (tempC >= 12) return "narr_band_cool";
  return "narr_band_cold";
}

// ---------------------------------------------------------------------------
// The movement phrase: how today changes from morning to afternoon.
// This is the part the old card could not express at all.
// ---------------------------------------------------------------------------

type MovementKey =
  | "narr_move_clears_to_sun"
  | "narr_move_stays_sunny"
  | "narr_move_clouds_build"
  | "narr_move_showers_clear"
  | "narr_move_wet_all_day"
  | "narr_move_stays_cloudy";

const MOVEMENT_FALLBACK: Record<MovementKey, string> = {
  narr_move_clears_to_sun:
    "Clouds clear out through the morning, giving way to bright afternoon sunshine.",
  narr_move_stays_sunny: "Sunny through most of the day.",
  narr_move_clouds_build: "Clouds build through the afternoon.",
  narr_move_showers_clear: "Showers ease through the day, leaving a clearer evening.",
  narr_move_wet_all_day: "A wet day from morning through evening.",
  narr_move_stays_cloudy: "Overcast most of the day.",
};

function isDrySky(code: number): boolean {
  return code <= 1;
}
function isCloudy(code: number): boolean {
  return code === 2 || code === 3;
}
function isWet(code: number): boolean {
  return code >= 45;
}

function movementFor(
  morningCode: number | null,
  afternoonCode: number | null,
  eveningCode: number | null,
  dayPop: number,
): MovementKey | null {
  if (morningCode === null || afternoonCode === null) return null;
  const evening = eveningCode ?? afternoonCode;

  const morningWet = isWet(morningCode);
  const afternoonWet = isWet(afternoonCode);
  const eveningWet = isWet(evening);

  if (morningWet && !afternoonWet && !eveningWet) return "narr_move_showers_clear";
  if (morningWet || (afternoonWet && eveningWet)) {
    if (dayPop >= RAIN_HEAVY) return "narr_move_wet_all_day";
    return "narr_move_showers_clear";
  }
  if (isCloudy(morningCode) && isDrySky(afternoonCode)) return "narr_move_clears_to_sun";
  if (isDrySky(morningCode) && isDrySky(afternoonCode) && isDrySky(evening)) {
    return "narr_move_stays_sunny";
  }
  if (isDrySky(morningCode) && isCloudy(afternoonCode)) return "narr_move_clouds_build";
  if (isCloudy(morningCode) && isCloudy(afternoonCode)) return "narr_move_stays_cloudy";
  return null;
}

// ---------------------------------------------------------------------------
// Per-period wear
// ---------------------------------------------------------------------------

/**
 * Wear advice per period. The advice string is the ONE the What to Wear table
 * already renders for (condition × context) — `outfit_summary_*` / `wear_biz_*`
 * / `wear_active_*`, all 14 languages. What is new is only that it is selected
 * per period from that period's temperature and condition instead of from the
 * temperature right now.
 */
function wearLineFor(
  period: NarrativePeriodName,
  weatherCode: number,
  isRaining: boolean,
  tempC: number,
  windKmh: number,
  context: "casual" | "business" | "sport",
): {
  adviceKey: string;
  adviceFallback: string;
  chips: { labelKey: string; fallback: string; icon: string }[];
} {
  const outfit = computeOutfitRecommendation(weatherCode, isRaining, tempC, windKmh);
  const row = outfit.rows[context] ?? outfit.rows.casual;
  return { adviceKey: row.summaryKey, adviceFallback: row.summaryFallback, chips: row.chips };
}

// ---------------------------------------------------------------------------
// Week outlook
// ---------------------------------------------------------------------------

type WetnessKey = "narr_wet_dry" | "narr_wet_mixed" | "narr_wet_wet";

const WETNESS_FALLBACK: Record<WetnessKey, string> = {
  narr_wet_dry: "Dry weather holds",
  narr_wet_mixed: "A mix of sun and periodic clouds",
  narr_wet_wet: "Wet conditions through much of the period",
};

export function buildWeekOutlook(
  daily: Weather["daily"],
  unit: WeatherUnit,
  fromIndex: number,
): WeekOutlook {
  const window = daily.slice(fromIndex);
  if (window.length < 3) {
    return {
      available: false,
      highMax: null,
      lowMin: null,
      wetDays: 0,
      dayCount: window.length,
      allDry: true,
      rainLateOnly: false,
      wetnessKey: "narr_wet_dry",
      wetnessFallback: WETNESS_FALLBACK.narr_wet_dry,
      chillyNights: 0,
    };
  }

  let highMax: number | null = null;
  let lowMin: number | null = null;
  let wetDays = 0;
  let chillyNights = 0;
  /** Index of every wet day, so "only late in the window" can be decided. */
  const wetIndexes: number[] = [];

  window.forEach((d, i) => {
    const hi = num(d.max);
    const lo = num(d.min);
    if (hi !== null) highMax = highMax === null ? hi : Math.max(highMax, hi);
    if (lo !== null) lowMin = lowMin === null ? lo : Math.min(lowMin, lo);
    const rainy = d.pop >= RAIN_LIKELY || atLeastRain(num(d.rainSum), unit, RAIN_MEANINGFUL_MM);
    if (rainy) {
      wetDays++;
      wetIndexes.push(i);
    }
    // The chill test is always in °C because CHILLY_C is a physical comfort
    // threshold, not a unit-dependent number.
    const loC = lo === null ? null : unit === "imperial" ? (lo - 32) * (5 / 9) : lo;
    if (loC !== null && loC < CHILLY_C) chillyNights++;
  });

  const half = window.length / 2;
  const rainLateOnly = wetDays > 0 && wetIndexes.every((i) => i >= half);

  let wetnessKey: WetnessKey = "narr_wet_dry";
  if (wetDays === 0) wetnessKey = "narr_wet_dry";
  else if (wetDays >= Math.ceil(window.length * 0.6)) wetnessKey = "narr_wet_wet";
  else wetnessKey = "narr_wet_mixed";

  return {
    available: true,
    highMax: highMax === null ? null : round(highMax),
    lowMin: lowMin === null ? null : round(lowMin),
    wetDays,
    dayCount: window.length,
    allDry: wetDays === 0,
    rainLateOnly,
    wetnessKey,
    wetnessFallback: WETNESS_FALLBACK[wetnessKey],
    chillyNights,
  };
}

// ---------------------------------------------------------------------------
// Period resolution: a day's `periods` entry, or a fallback built from the
// day's own aggregates. Never returns 0 as a stand-in for missing data.
// ---------------------------------------------------------------------------

interface ResolvedPeriod {
  code: number | null;
  low: number | null;
  high: number | null;
  rain: number | null;
  pop: number | null;
}

function resolvePeriod(
  day: Weather["daily"][number],
  name: NarrativePeriodName,
  hourlyByDay: Map<string, Weather["hourly"][number][]>,
): ResolvedPeriod {
  const stored = day.periods?.[name];
  if (stored) {
    const low = num(stored.tempLow);
    const high = num(stored.tempHigh);
    return {
      code: num(stored.code),
      low,
      high,
      rain: num(stored.rain),
      pop: null,
    };
  }

  // Older cache (before 2026-12-23) has no `periods`. Rebuild the period from
  // the hourly series locally — same split as weather.ts (night 00-05, morning
  // 06-11, afternoon 12-17, evening 18-23) — so the summary still reads as a
  // day in motion rather than collapsing to two numbers.
  const hours = hourlyByDay.get(day.date);
  if (hours && hours.length > 0) {
    let low: number | null = null;
    let high: number | null = null;
    let rain = 0;
    let popMax = 0;
    const codes = new Map<number, number>();
    for (const h of hours) {
      const hourNum = Number.parseInt(h.time.slice(11, 13), 10);
      if (Number.isNaN(hourNum)) continue;
      const bucket =
        hourNum < 6 ? "night" : hourNum < 12 ? "morning" : hourNum < 18 ? "afternoon" : "evening";
      if (bucket !== name) continue;
      const tv = num(h.temp);
      if (tv !== null) {
        low = low === null ? tv : Math.min(low, tv);
        high = high === null ? tv : Math.max(high, tv);
      }
      if (typeof h.code === "number" && Number.isFinite(h.code)) {
        codes.set(h.code, (codes.get(h.code) ?? 0) + 1);
      }
      const pop = num(h.pop) ?? num(h.precipProb) ?? 0;
      if (pop > popMax) popMax = pop;
      const rp = num(h.precipitation);
      if (rp !== null && rp > 0) rain += rp;
    }
    if (low !== null || codes.size > 0) {
      let modal: number | null = null;
      let best = 0;
      for (const [code, count] of codes) {
        if (count > best) {
          best = count;
          modal = code;
        }
      }
      return { code: modal, low, high, rain, pop: popMax };
    }
  }

  // Last resort: the day's own aggregates. Morning reads the daytime code, the
  // other periods read the night code, because those are what the day knows.
  if (name === "morning" || name === "afternoon") {
    return {
      code: num(day.codeDay) ?? num(day.code),
      low: null,
      high: null,
      rain: null,
      pop: num(day.pop),
    };
  }
  return {
    code: num(day.codeNight) ?? num(day.code),
    low: null,
    high: null,
    rain: null,
    pop: num(day.pop),
  };
}

/** Group the hourly series by its local calendar date (the first 10 chars). */
function hourlyByLocalDay(hourly: Weather["hourly"]): Map<string, Weather["hourly"][number][]> {
  const map = new Map<string, Weather["hourly"][number][]>();
  for (const h of hourly) {
    if (typeof h.time !== "string" || h.time.length < 10) continue;
    const key = h.time.slice(0, 10);
    const list = map.get(key);
    if (list) list.push(h);
    else map.set(key, [h]);
  }
  return map;
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

export interface NarrativeInput {
  weather: Weather;
  /** Which context the What to Wear tabs are on. Defaults to casual. */
  context?: "casual" | "business" | "sport";
}

export function buildForecastNarrative({
  weather,
  context = "casual",
}: NarrativeInput): ForecastNarrative {
  const curr = weather.current;
  const unit = weather.unit;
  const daily = weather.daily ?? [];
  const byDay = hourlyByLocalDay(weather.hourly ?? []);

  // --- Opener: current conditions ------------------------------------------
  let openerKey: string | null = null;
  let openerFallback: string | null = null;
  const openerVars: Record<string, string | number> = {};

  const currTemp = num(curr.temp);
  const currFeels = num(curr.feels) ?? currTemp;
  const humidity = num(curr.humidity);
  const windKmh = num(curr.wind) ?? num(curr.wind_speed) ?? 0;
  const muggy = mugginessKey(currTemp, humidity);
  const band = windBandFor(windKmh);

  if (currTemp !== null) {
    openerKey = "narr_opener";
    openerFallback =
      "It is currently {{condition}} at {{temp}}°, feeling {{feels}}° with {{muggy}} air and a {{windBand}} breeze.";
    openerVars["condition"] = describe(curr.code, undefined, curr.vis, curr.aqi).labelKey;
    openerVars["conditionFallback"] = describe(curr.code, undefined, curr.vis, curr.aqi).label;
    openerVars["temp"] = round(currTemp);
    openerVars["feels"] = currFeels === null ? round(currTemp) : round(currFeels);
    openerVars["muggyKey"] = muggy ?? "narr_muggy_comfort";
    openerVars["muggyFallback"] =
      MUGGINESS_FALLBACK[(muggy ?? "narr_muggy_comfort") as MugginessKey];
    openerVars["windBandKey"] = band.key;
    openerVars["windBandFallback"] = band.fallback;
  }

  // --- Today (and tomorrow) -------------------------------------------------
  const today = daily[0];
  const tomorrow = daily[1];

  let movementKey: string | null = null;
  let movementFallback: string | null = null;
  const todaySentenceVars: Record<string, string | number> = {};
  let tomorrowVars: Record<string, string | number> | null = null;

  if (today) {
    const morning = resolvePeriod(today, "morning", byDay);
    const afternoon = resolvePeriod(today, "afternoon", byDay);
    const evening = resolvePeriod(today, "evening", byDay);

    const mv = movementFor(morning.code, afternoon.code, evening.code, today.pop ?? 0);
    if (mv !== null) {
      movementKey = mv;
      movementFallback = MOVEMENT_FALLBACK[mv];
      // The movement sentence names the afternoon's peak so the reader knows how
      // big the change is. Falls back to the day's own max when the period had
      // no temperature.
      const peak = afternoon.high ?? num(today.max);
      if (peak !== null) {
        // peak is captured below
      }
      const maxT = peak === null ? null : round(peak);
      if (maxT !== null) {
        (todaySentenceVars as Record<string, unknown>)["__peak"] = maxT;
      }
    }

    const dayCode = num(today.codeDay) ?? num(today.code);
    const nightCode = num(today.codeNight) ?? num(today.code);
    const maxT = num(today.max);
    const minT = num(today.min);

    todaySentenceVars["dayConditionKey"] = describe(
      dayCode ?? 0,
      undefined,
      curr.vis,
      curr.aqi,
    ).labelKey;
    todaySentenceVars["dayConditionFallback"] = describe(
      dayCode ?? 0,
      undefined,
      curr.vis,
      curr.aqi,
    ).label;
    if (maxT !== null) todaySentenceVars["high"] = round(maxT);
    if (minT !== null) todaySentenceVars["low"] = round(minT);
    todaySentenceVars["nightConditionKey"] = describe(
      nightCode ?? 0,
      undefined,
      curr.vis,
      curr.aqi,
    ).labelKey;
    todaySentenceVars["nightConditionFallback"] = describe(
      nightCode ?? 0,
      undefined,
      curr.vis,
      curr.aqi,
    ).label;
    const rainB = rainBandKey(today.pop ?? 0);
    todaySentenceVars["rainKey"] = rainB;
    todaySentenceVars["rainFallback"] = RAIN_BAND_FALLBACK[rainB];
    const sum = num(today.rainSum);
    if (atLeastRain(sum, unit, RAIN_MEANINGFUL_MM) && sum !== null) {
      todaySentenceVars["rainAmount"] =
        unit === "imperial" ? Math.round(sum * 100) / 100 : Math.round(sum * 10) / 10;
      todaySentenceVars["rainUnit"] = unit === "imperial" ? "in" : "mm";
    }
  }

  if (tomorrow) {
    const tMax = num(tomorrow.max);
    const tMin = num(tomorrow.min);
    const tDay = num(tomorrow.codeDay) ?? num(tomorrow.code);
    const rainB = rainBandKey(tomorrow.pop ?? 0);
    tomorrowVars = {};
    tomorrowVars["dayConditionKey"] = describe(tDay ?? 0).labelKey;
    tomorrowVars["dayConditionFallback"] = describe(tDay ?? 0).label;
    if (tMax !== null) tomorrowVars["high"] = round(tMax);
    if (tMin !== null) tomorrowVars["low"] = round(tMin);
    tomorrowVars["rainKey"] = rainB;
    tomorrowVars["rainFallback"] = RAIN_BAND_FALLBACK[rainB];
  }

  // --- Looking ahead --------------------------------------------------------
  const week = buildWeekOutlook(daily, unit, 2);

  // --- What to Wear & Do: DAY and NIGHT only -------------------------------
  // 2026-12-31: reduced from four rows (morning/afternoon/evening/night) to two.
  // The user's point was that the four rows repeated the same advice — the outfit
  // a person puts on in the morning is the outfit they are wearing in the
  // afternoon, so two extra rows said nothing new. Each row now aggregates its
  // half of the day instead of sampling one bucket: DAY merges the morning and
  // afternoon periods (widest range, modal condition), NIGHT merges evening and
  // night (coldest low).
  //
  // Labels come from the keys the app already ships in all 14 languages:
  // `dnd_day` / `dnd_night`. Using `dnd_period_afternoon` would have printed
  // "Afternoon" on a row that is meant to read "Day".
  const wear: WearLine[] = [];
  if (today) {
    const halves: {
      key: "day" | "night";
      from: NarrativePeriodName[];
      labelKey: string;
      labelFallback: string;
    }[] = [
      { key: "day", from: ["morning", "afternoon"], labelKey: "dnd_day", labelFallback: "Day" },
      { key: "night", from: ["evening", "night"], labelKey: "dnd_night", labelFallback: "Night" },
    ];

    for (const half of halves) {
      const parts = half.from.map((p) => resolvePeriod(today, p, byDay));

      let low: number | null = null;
      let high: number | null = null;
      let rain: number | null = null;
      let pop: number | null = null;
      let code: number | null = null;
      for (const part of parts) {
        if (part.low !== null) low = low === null ? part.low : Math.min(low, part.low);
        if (part.high !== null) high = high === null ? part.high : Math.max(high, part.high);
        if (part.rain !== null) rain = (rain ?? 0) + part.rain;
        if (part.pop !== null) pop = pop === null ? part.pop : Math.max(pop, part.pop);
        // Prefer the daytime peak bucket: for DAY that is the afternoon, for
        // NIGHT the evening. A later bucket with a usable code wins.
        if (part.code !== null) code = part.code;
      }

      // A half-day with neither a condition nor a temperature cannot advise
      // anything; leaving it out is honest, and better than inventing a line.
      if (code === null && low === null) continue;

      const representativeC =
        half.key === "night"
          ? (low ?? high ?? (num(today.min) ?? num(curr.temp)))
          : (high ?? low ?? (num(today.max) ?? num(curr.temp)));
      if (representativeC === null) continue;

      const rainy =
        pop !== null
          ? pop >= RAIN_LIKELY || atLeastRain(rain ?? 0, unit, RAIN_MEANINGFUL_MM)
          : atLeastRain(rain ?? 0, unit, RAIN_MEANINGFUL_MM);

      const advice = wearLineFor(
        half.from[1]!,
        code ?? 0,
        rainy,
        representativeC,
        windKmh,
        context,
      );
      const cond = describe(code ?? 0, undefined, curr.vis, curr.aqi);

      wear.push({
        period: half.from[1]!,
        labelKey: half.labelKey,
        conditionKey: cond.labelKey,
        conditionFallback: cond.label,
        low: low === null ? null : round(low),
        high: high === null ? null : round(high),
        hasTemp: low !== null || high !== null,
        adviceKey: advice.adviceKey,
        adviceFallback: advice.adviceFallback,
        chips: advice.chips.map((c) => ({
          labelKey: c.labelKey,
          fallback: c.fallback,
          icon: c.icon,
        })),
      });
    }
  }

  const empty = openerKey === null && !today && wear.length === 0;

  return {
    openerKey,
    openerFallback,
    openerVars,
    movementKey,
    movementFallback,
    movementVars: (() => {
      const peak = (todaySentenceVars as Record<string, unknown>)["__peak"];
      return typeof peak === "number" ? { peak } : {};
    })(),
    todaySentenceVars,
    tomorrowVars,
    week,
    wear,
    empty,
  };
}
