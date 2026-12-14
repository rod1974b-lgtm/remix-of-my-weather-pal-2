// src/lib/hazardTiming.ts
//
// B3 (2026-12-12): the timing the alert banners were missing.
//
// A hazard banner used to say what was detected and what to do, but never WHEN.
// "Dangerous gusts exceed safe limits" with no horizon is a statement, not a
// warning — the reader cannot tell whether it means the next ten minutes or the
// whole afternoon, which is the first thing a warning has to answer.
//
// WHAT THIS DERIVES, AND FROM WHAT
//   src/lib/weather.ts fetches 24 hourly entries (time, temp, code, precipProb)
//   and 7 daily entries (max, min, code, precipProbMax). That is the only
//   forward-looking data this app has. So:
//
//     thunderstorm  → hours in the next 24 whose WMO code is >= 95
//     rain          → hours whose code is a heavy-rain code, or precipProb >= 60
//     heat / cold   → today's forecast high / low from the daily block
//     wind          → CURRENT measurement only
//     air           → CURRENT measurement only
//
//   wind and air honestly have no forward data here: the hourly request does not
//   include wind_speed or AQI, so inventing a gust window would be a fabricated
//   number printed inside a safety warning. Those two return `currentOnly` and
//   the banner says "active now" instead of pretending to forecast.
//
// Everything returned is either a clock time copied from the payload or a number
// from the payload. No new UI wording is invented here — see the note in
// AlertBanner.tsx about which labels are locale-backed.

import type { Weather, WeatherUnit } from "@/lib/weather";

/** WMO codes Open-Meteo uses for rain heavy enough to flood or make driving unsafe. */
const HEAVY_RAIN_CODES = [63, 65, 67, 80, 81, 82];
const THUNDERSTORM_CODES = [95, 96, 99];
/** Probability above which an hour counts as likely rain. */
const RAIN_PROB_THRESHOLD = 60;

export interface HazardTiming {
  /** True when the hazard is a present-condition reading with no forward window. */
  currentOnly: boolean;
  /** "14:00" — first hour in the next 24 that matches, when one exists. */
  windowFrom?: string;
  /** "17:00" — last matching hour. */
  windowTo?: string;
  /** How many of the next 24 hours match. */
  hoursCount?: number;
  /** Today's forecast extreme, when the hazard is temperature-based. */
  forecastExtreme?: string;
  /** Label for forecastExtreme: "high" or "low". */
  forecastExtremeKind?: "high" | "low";
}

const NO_TIMING: HazardTiming = { currentOnly: true };

/** Open-Meteo hourly/daily time strings are "YYYY-MM-DDTHH:MM" in local time. */
function clockOf(time: string | undefined): string | undefined {
  if (typeof time !== "string" || time.length < 16) return undefined;
  return time.slice(11, 16);
}

function degree(unit: WeatherUnit): string {
  return unit === "imperial" ? "°F" : "°C";
}

/** Window over the next `hours` hourly entries whose predicate matches. */
function windowFromHours(
  weather: Weather,
  hours: number,
  matches: (h: Weather["hourly"][number]) => boolean,
): HazardTiming {
  const list = (weather.hourly ?? []).slice(0, hours);
  const hits = list.filter(matches);
  if (hits.length === 0) return NO_TIMING;
  const from = clockOf(hits[0]?.time);
  const to = clockOf(hits[hits.length - 1]?.time);
  return {
    currentOnly: false,
    hoursCount: hits.length,
    ...(from ? { windowFrom: from } : {}),
    ...(to ? { windowTo: to } : {}),
  };
}

/** Today's forecast extreme, from the daily block (index 0 is today). */
function todayExtreme(
  weather: Weather,
  kind: "high" | "low",
  unit: WeatherUnit,
): Pick<HazardTiming, "forecastExtreme" | "forecastExtremeKind"> | null {
  const day = (weather.daily ?? [])[0];
  const value = kind === "high" ? day?.max : day?.min;
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return { forecastExtreme: `${Math.round(value)}${degree(unit)}`, forecastExtremeKind: kind };
}

export function thunderstormTiming(weather: Weather): HazardTiming {
  return windowFromHours(weather, 24, (h) => THUNDERSTORM_CODES.includes(h.code) || h.code >= 95);
}

export function rainTiming(weather: Weather): HazardTiming {
  return windowFromHours(
    weather,
    24,
    (h) => HEAVY_RAIN_CODES.includes(h.code) || (h.precipProb ?? 0) >= RAIN_PROB_THRESHOLD,
  );
}

export function heatTiming(weather: Weather, unit: WeatherUnit): HazardTiming {
  const extreme = todayExtreme(weather, "high", unit);
  return extreme ? { currentOnly: false, ...extreme } : NO_TIMING;
}

export function coldTiming(weather: Weather, unit: WeatherUnit): HazardTiming {
  const extreme = todayExtreme(weather, "low", unit);
  return extreme ? { currentOnly: false, ...extreme } : NO_TIMING;
}

/**
 * Wind and air quality have no forward data in this payload. Kept as explicit
 * functions so the banner code has one shape to handle and the reason is not
 * lost: the hourly request in src/lib/weather.ts asks for time, temperature,
 * weather code and precipitation probability — nothing else.
 */
export function windTiming(): HazardTiming {
  return NO_TIMING;
}

export function airTiming(): HazardTiming {
  return NO_TIMING;
}
