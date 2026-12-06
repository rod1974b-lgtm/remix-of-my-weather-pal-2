// src/lib/astronomy.ts
// Precision Celestial Engine: Sun Arc, Golden/Blue Hours & Lunar Calculations

export interface MoonPhaseInfo {
  phase: number; // 0 to 1
  ageDays: number; // 0 to 29.5
  illumination: number; // 0 to 100%
  key: MoonPhaseKey;
  icon: string;
  daysToFullMoon: number;
}

export type MoonPhaseKey =
  | "new_moon"
  | "waxing_crescent"
  | "first_quarter"
  | "waxing_gibbous"
  | "full_moon"
  | "waning_gibbous"
  | "last_quarter"
  | "waning_crescent";

export interface SunArcInfo {
  sunriseStr: string;
  sunsetStr: string;
  isDay: boolean;
  sunProgressPercent: number; // 0 to 100 along the daylight arc (clamped)
  daylightDurationStr: string;
  daylightRemainingStr: string | null;
  timeUntilSunriseStr: string | null;
  morningGoldenHour: { start: string; end: string };
  eveningGoldenHour: { start: string; end: string };
  morningBlueHour: { start: string; end: string };
  eveningBlueHour: { start: string; end: string };
  currentLightState: "golden_hour" | "blue_hour" | "daylight" | "night";
}

const SYNODIC_MONTH = 29.53058867; // Days in an average lunar month
const BASE_NEW_MOON_MS = new Date("2000-01-06T18:14:00Z").getTime();

/**
 * Calculates current Moon phase, surface illumination %, and synodic age.
 */
export function getMoonPhaseInfo(date: Date = new Date()): MoonPhaseInfo {
  const diffDays = (date.getTime() - BASE_NEW_MOON_MS) / (1000 * 60 * 60 * 24);
  const phase = ((diffDays % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  const normalized = phase / SYNODIC_MONTH; // 0.0 to 1.0

  // Standard illumination formula
  const illumination = Math.round(((1 - Math.cos(normalized * 2 * Math.PI)) / 2) * 100);

  let key: MoonPhaseKey = "new_moon";
  let icon = "🌑";

  if (normalized < 0.03 || normalized > 0.97) {
    key = "new_moon";
    icon = "🌑";
  } else if (normalized < 0.22) {
    key = "waxing_crescent";
    icon = "🌒";
  } else if (normalized < 0.28) {
    key = "first_quarter";
    icon = "🌓";
  } else if (normalized < 0.47) {
    key = "waxing_gibbous";
    icon = "🌔";
  } else if (normalized < 0.53) {
    key = "full_moon";
    icon = "🌕";
  } else if (normalized < 0.72) {
    key = "waning_gibbous";
    icon = "🌖";
  } else if (normalized < 0.78) {
    key = "last_quarter";
    icon = "🌗";
  } else {
    key = "waning_crescent";
    icon = "🌘";
  }

  const daysToFullMoon =
    normalized < 0.5
      ? Math.max(0, Math.round((0.5 - normalized) * SYNODIC_MONTH))
      : Math.max(0, Math.round((1.5 - normalized) * SYNODIC_MONTH));

  return {
    phase: normalized,
    ageDays: Math.round(phase * 10) / 10,
    illumination,
    key,
    icon,
    daysToFullMoon,
  };
}

function parseTimeToMinutes(timeStr?: string): number | null {
  if (!timeStr) return null;
  const match = timeStr.match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  let h = parseInt(match[1] ?? "0", 10);
  const m = parseInt(match[2] ?? "0", 10);
  // Locale strings such as "05:47 PM" must be converted, otherwise 5:47 PM
  // reads as 5:47 AM and the whole solar arc (and daylight remaining) breaks.
  const ampm = timeStr.match(/([AP])\.?\s*M\.?/i);
  if (ampm) {
    const isPm = (ampm[1] ?? "A").toUpperCase() === "P";
    if (isPm && h < 12) h += 12;
    if (!isPm && h === 12) h = 0;
  }
  return h * 60 + m;
}

function formatMinutes(min: number): string {
  const norm = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = Math.floor(norm % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function formatDuration(minTotal: number): string {
  const h = Math.floor(minTotal / 60);
  const m = minTotal % 60;
  if (h <= 0) return `${m}m`;
  return `${h}h ${m}m`;
}

/**
 * Calculates real-time solar arc metrics, golden hours, and blue hours.
 */
export function getSunArcInfo(
  sunriseRaw?: string,
  sunsetRaw?: string,
  localTimeIso?: string,
  isDayFlag?: number,
): SunArcInfo {
  const srMin = parseTimeToMinutes(sunriseRaw) ?? 360; // Default 06:00
  const ssMin = parseTimeToMinutes(sunsetRaw) ?? 1080; // Default 18:00

  const sunriseStr = formatMinutes(srMin);
  const sunsetStr = formatMinutes(ssMin);

  // Parse current local minutes of day
  let nowMin: number;
  if (localTimeIso && localTimeIso.includes("T")) {
    const timePart = localTimeIso.split("T")[1];
    nowMin = parseTimeToMinutes(timePart) ?? new Date().getHours() * 60 + new Date().getMinutes();
  } else {
    const d = new Date();
    nowMin = d.getHours() * 60 + d.getMinutes();
  }

  const daylightMin = Math.max(60, ssMin - srMin);
  const daylightDurationStr = formatDuration(daylightMin);

  const isDay = isDayFlag !== undefined ? isDayFlag === 1 : nowMin >= srMin && nowMin <= ssMin;

  let sunProgressPercent = 0;
  let daylightRemainingStr: string | null = null;
  let timeUntilSunriseStr: string | null = null;

  if (nowMin < srMin) {
    // Before sunrise (Night)
    sunProgressPercent = 0;
    timeUntilSunriseStr = formatDuration(srMin - nowMin);
  } else if (nowMin > ssMin) {
    // After sunset (Night)
    sunProgressPercent = 100;
    const minUntilNextSr = 1440 - nowMin + srMin;
    timeUntilSunriseStr = formatDuration(minUntilNextSr);
  } else {
    // Daylight
    const elapsed = nowMin - srMin;
    sunProgressPercent = Math.min(100, Math.max(0, Math.round((elapsed / daylightMin) * 100)));
    daylightRemainingStr = formatDuration(Math.max(0, ssMin - nowMin));
  }

  // Golden Hour windows
  // Morning: Sunrise to +50 min
  const morningGoldenHour = {
    start: sunriseStr,
    end: formatMinutes(srMin + 50),
  };
  // Evening: Sunset - 60 min to Sunset
  const eveningGoldenHour = {
    start: formatMinutes(ssMin - 60),
    end: sunsetStr,
  };

  // Blue Hour windows
  // Morning: Sunrise - 35 min to Sunrise - 10 min
  const morningBlueHour = {
    start: formatMinutes(srMin - 35),
    end: formatMinutes(srMin - 10),
  };
  // Evening: Sunset + 10 min to Sunset + 35 min
  const eveningBlueHour = {
    start: formatMinutes(ssMin + 10),
    end: formatMinutes(ssMin + 35),
  };

  // Determine active light state
  let currentLightState: "golden_hour" | "blue_hour" | "daylight" | "night" = isDay
    ? "daylight"
    : "night";

  if ((nowMin >= srMin && nowMin <= srMin + 50) || (nowMin >= ssMin - 60 && nowMin <= ssMin)) {
    currentLightState = "golden_hour";
  } else if (
    (nowMin >= srMin - 35 && nowMin <= srMin - 10) ||
    (nowMin >= ssMin + 10 && nowMin <= ssMin + 35)
  ) {
    currentLightState = "blue_hour";
  }

  return {
    sunriseStr,
    sunsetStr,
    isDay,
    sunProgressPercent,
    daylightDurationStr,
    daylightRemainingStr,
    timeUntilSunriseStr,
    morningGoldenHour,
    eveningGoldenHour,
    morningBlueHour,
    eveningBlueHour,
    currentLightState,
  };
}

// Type definitions for astronomy i18n namespace
export interface AstronomyDictionary {
  celestial_tracker: string;
  solar_path: string;
  lunar_phase: string;
  daylight: string;
  daylight_remaining: string;
  time_to_sunrise: string;
  golden_hour: string;
  blue_hour: string;
  magic_hours: string;
  morning: string;
  evening: string;
  illuminated: string;
  next_full_moon: string;
  moon_age: string;
  in_days: string;
  active_now: string;
  phases: Record<MoonPhaseKey, string>;
}

// Language-agnostic key map for type safety
export const ASTRONOMY_KEYS: Record<keyof AstronomyDictionary, string> = {
  celestial_tracker: "astronomy.celestial_tracker",
  solar_path: "astronomy.solar_path",
  lunar_phase: "astronomy.lunar_phase",
  daylight: "astronomy.daylight",
  daylight_remaining: "astronomy.daylight_remaining",
  time_to_sunrise: "astronomy.time_to_sunrise",
  golden_hour: "astronomy.golden_hour",
  blue_hour: "astronomy.blue_hour",
  magic_hours: "astronomy.magic_hours",
  morning: "astronomy.morning",
  evening: "astronomy.evening",
  illuminated: "astronomy.illuminated",
  next_full_moon: "astronomy.next_full_moon",
  moon_age: "astronomy.moon_age",
  in_days: "astronomy.in_days",
  active_now: "astronomy.active_now",
  phases: "astronomy.phases",
};

export function getAstronomyTexts(lang: string = "en"): AstronomyDictionary {
  const norm = lang.toLowerCase().split("-")[0] ?? "en";
  // This would use the i18n namespace in practice
  // For now, return the English fallback
  return ASTRONOMY_I18N[norm] ?? ASTRONOMY_I18N["en"]!;
}

// Minimal fallback dictionary (actual translations are in locale JSON files)
export const ASTRONOMY_I18N: Record<string, AstronomyDictionary> = {
  en: {
    celestial_tracker: "Sun & Moon Tracker",
    solar_path: "Sun Trajectory",
    lunar_phase: "Moon Phase",
    daylight: "Daylight",
    daylight_remaining: "remaining",
    time_to_sunrise: "until sunrise",
    golden_hour: "Golden Hour",
    blue_hour: "Blue Hour",
    magic_hours: "Photographer's Magic Hours",
    morning: "Morning",
    evening: "Evening",
    illuminated: "illuminated",
    next_full_moon: "Next Full Moon",
    moon_age: "Lunar Age",
    in_days: "in {{days}} days",
    active_now: "ACTIVE NOW",
    phases: {
      new_moon: "New Moon",
      waxing_crescent: "Waxing Crescent",
      first_quarter: "First Quarter",
      waxing_gibbous: "Waxing Gibbous",
      full_moon: "Full Moon",
      waning_gibbous: "Waning Gibbous",
      last_quarter: "Last Quarter",
      waning_crescent: "Waning Crescent",
    },
  },
};

export const ASTRONOMY_NS = "astronomy";