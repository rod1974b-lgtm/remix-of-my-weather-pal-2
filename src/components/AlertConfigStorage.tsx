// src/components/AlertConfigStorage.tsx
import { safeSetItem } from "@/lib/storage";
import {
  parseJsonString,
  readJsonSafe,
  readNumberInRange,
  writeNumberInRange,
} from "@/lib/storageSchema";
import {
  DEFAULT_CONFIG,
  STORAGE_KEY_CONFIG,
  STORAGE_KEY_LAST_NOTIFIED,
  type AlertWatcherConfig,
} from "./WeatherAlertTypes";

/**
 * The eight switches the watcher has, listed explicitly. Written out rather than
 * derived from DEFAULT_CONFIG so that adding a field to AlertWatcherConfig
 * without adding it here is a visible gap, not an invisible one.
 */
const CONFIG_FIELDS = [
  "soundEnabled",
  "notificationsEnabled",
  "notifyThunderstorm",
  "notifyWind",
  "notifyHeat",
  "notifyCold",
  "notifyRain",
  "notifyAir",
] as const;

/**
 * Coerce anything read out of storage into a complete AlertWatcherConfig.
 * A field is kept only if it is a real boolean; everything else falls back to
 * DEFAULT_CONFIG. The result always has exactly the eight keys, so no caller can
 * read `undefined` where it expects a boolean.
 * Exported so tests can assert the coercion without touching storage.
 */
export function validateAlertConfig(input: unknown): AlertWatcherConfig {
  const out: AlertWatcherConfig = { ...DEFAULT_CONFIG };
  if (input === null || typeof input !== "object" || Array.isArray(input)) return out;
  const rec = input as Record<string, unknown>;
  for (const field of CONFIG_FIELDS) {
    const value = rec[field];
    if (typeof value === "boolean") out[field] = value;
  }
  return out;
}

/**
 * FIXED (found while verifying the S4 localStorage row of the security table).
 *
 * The previous version wrote the config with
 *   safeSetItem(key, JSON.stringify(config))            -> a JSON string
 * but read it with
 *   safeGetItem<AlertWatcherConfig>(key)                -> the RAW STRING
 * because lib/storage.ts safeGetItem does no JSON.parse despite being generic.
 * The cast made it type-check, and then:
 *   { ...DEFAULT_CONFIG, ...saved }                     -> spreading a STRING
 * which yields its characters as {"0":…, "1":…}. Verified in Node:
 *   typeof saved: string
 *   merged keys: ['0','1',…,'notifyThunderstorm',…]     -> defaults win
 * Net effect: a user who switched off thunderstorm alerts had all eight switches
 * reverted to their defaults on every page load, with nothing logged.
 *
 * Now: parse, unwrap one legacy double-encoding layer, validate every field.
 */
export function loadConfig(): AlertWatcherConfig {
  const parsed = readJsonSafe<unknown>(STORAGE_KEY_CONFIG, "AlertConfigStorage:loadConfig");
  if (parsed === null) return DEFAULT_CONFIG;

  // An older build could have stored an already-stringified payload, so the parsed
  // value can itself be a JSON string. Unwrap exactly one layer - note this parses
  // the STRING, it is not a second read of a storage key.
  if (typeof parsed === "string") {
    return validateAlertConfig(parseJsonString<unknown>(parsed));
  }

  return validateAlertConfig(parsed);
}

export function saveConfig(config: AlertWatcherConfig): void {
  // safeSetItem keeps the quota-aware eviction behaviour in lib/storage.ts.
  safeSetItem(STORAGE_KEY_CONFIG, JSON.stringify(validateAlertConfig(config)));
}

/**
 * "Never notified" is 0. The upper bound rejects a future timestamp, which would
 * otherwise freeze the watcher until wall-clock caught up; +10 minutes tolerates
 * a small client/server clock skew.
 */
const LAST_NOTIFIED_MIN = 0;
function lastNotifiedMax(): number {
  return Date.now() + 10 * 60 * 1000;
}

export function getLastNotified(): number {
  const value = readNumberInRange(
    STORAGE_KEY_LAST_NOTIFIED,
    { min: LAST_NOTIFIED_MIN, max: lastNotifiedMax(), rejectFuture: true },
    "AlertConfigStorage:getLastNotified",
  );
  return value ?? 0;
}

export function setLastNotified(timestamp: number): void {
  writeNumberInRange(STORAGE_KEY_LAST_NOTIFIED, timestamp, {
    min: LAST_NOTIFIED_MIN,
    max: lastNotifiedMax(),
    rejectFuture: true,
  });
}
