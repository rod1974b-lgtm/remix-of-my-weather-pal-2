// src/lib/skyTheme.ts
//
// The sky-theme preference, in one place.
//
// WHY: the allow-list lived in AppMenu.tsx (SKY_VALUES + normalizeSkyPref) while
// routes/index.tsx - the component that actually paints the gradient - read the
// same keys with `safeGetItem<string>(...) || ...` and no allow-list at all. It
// survived only because its switch statement falls through to a default. Two
// copies of a list that must match is the same defect class as the font-size
// allow-list in __root.tsx that claimed to be "the same as AppMenu" and was not.
//
// The legacy remap is preserved: older builds stored "cloudy" / "rain" / "fog"
// etc., so those still resolve instead of silently dropping the user to "auto".

import { readString } from "@/lib/storageSchema";

export const SKY_PREF_KEY = "weather:sky-theme";
export const LEGACY_SKY_PREF_KEY = "weather:sky-pref";
/** Key written by an even older build; still read for compatibility. */
export const LEGACY_SKY_SCHEME_KEY = "weather:sky-scheme";

export const SKY_VALUES = [
  "auto",
  "clear-day",
  "clear-night",
  "cloudy-day",
  "cloudy-night",
  "rain-day",
  "rain-night",
  "thunderstorm",
  "snow-day",
  "snow-night",
  "mist-day",
  "mist-night",
] as const;

export type SkyValue = (typeof SKY_VALUES)[number];

const LEGACY_MAP: Record<string, SkyValue> = {
  cloudy: "cloudy-day",
  rain: "rain-day",
  snow: "snow-day",
  fog: "mist-day",
  mist: "mist-day",
  clear: "clear-day",
  night: "clear-night",
};

export function isSkyValue(value: unknown): value is SkyValue {
  return typeof value === "string" && (SKY_VALUES as readonly string[]).includes(value);
}

/**
 * Bridge from the WEATHER-derived vocabulary to this module's vocabulary.
 *
 * WHY THIS EXISTS: src/lib/weather.ts `skyKey()` answers in `fog | rain | snow |
 * storm`, while the sky allow-list above spells the same conditions
 * `mist-day | rain-day | snow-day | thunderstorm`. Nothing converted between the
 * two, so a weather-derived key hit `normalizeSkyPref` and came back "auto" -
 * which is why `skyKey()` has never had a production caller: the mapping did not
 * exist, so feeding it in was pointless.
 *
 * `LEGACY_MAP` above already remaps rain/fog/snow but deliberately omits `storm`,
 * because for a free-text preference an unknown string should fall back to "auto"
 * rather than be reinterpreted. Here the input is not free text: it is one of the
 * eight values `skyKey()` can return, so `storm` maps to `thunderstorm` and the
 * four weather keys that carry no day/night part land on their DAY spellings -
 * `skyKey()` already emits `clear-night` / `cloudy-night` when it wants night, and
 * fog/rain/snow/storm are day-shaped by construction.
 *
 * This is the mapping only, NOT the wiring. Adopting it in the renderer would make
 * the sky background follow the weather whenever the user has left the preference
 * on "auto" - a visible design change, so it is left as your call. See CHECKLIST
 * §6 "Dead vocabulary mismatch".
 */
export function skyValueFromWeatherKey(key: unknown): SkyValue {
  if (typeof key !== "string") return "auto";
  const trimmed = key.trim();
  const fromWeather: Record<string, SkyValue> = {
    "clear-day": "clear-day",
    "clear-night": "clear-night",
    "cloudy-day": "cloudy-day",
    "cloudy-night": "cloudy-night",
    fog: "mist-day",
    rain: "rain-day",
    snow: "snow-day",
    storm: "thunderstorm",
  };
  return fromWeather[trimmed] ?? normalizeSkyPref(trimmed);
}

/** Map anything (including legacy spellings) to a valid SkyValue, or "auto". */
export function normalizeSkyPref(val: unknown): SkyValue {
  if (typeof val !== "string") return "auto";
  const trimmed = val.trim();
  const remapped = LEGACY_MAP[trimmed];
  if (remapped) return remapped;
  return isSkyValue(trimmed) ? trimmed : "auto";
}

/**
 * Read the preference across the current key then the two legacy keys, exactly as
 * the previous call site did, but through the allow-list. `readString` never
 * throws and returns "auto" when nothing valid is stored.
 */
export function readSkyPref(context = "readSkyPref"): SkyValue {
  const keys = [SKY_PREF_KEY, LEGACY_SKY_SCHEME_KEY, LEGACY_SKY_PREF_KEY];
  for (const key of keys) {
    // readString returns either a member of SKY_VALUES or the "" fallback, so the
    // narrowing below is a formality for the compiler, not a trust decision.
    const value = readString(key, SKY_VALUES, "", `${context}:${key}`);
    if (isSkyValue(value)) return value;
  }
  return "auto";
}
