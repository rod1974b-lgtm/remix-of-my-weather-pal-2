// src/lib/constants.ts
// Centralized constants for My Weather Pal
// Single source of truth for all magic values across the codebase

// =============================================================================
// API Endpoints & Configuration
// =============================================================================

export const API_BASE_URLS = {
  OPEN_METEO: "https://api.open-meteo.com/v1/forecast",
  OPEN_METEO_GEOCODING: "https://geocoding-api.open-meteo.com/v1/search",
  OPEN_METEO_AIR_QUALITY: "https://air-quality-api.open-meteo.com/v1/air-quality",
} as const;

export const API_DEFAULTS = {
  GEOCODING_COUNT: 6,
  GEOCODING_LANGUAGE: "en",
  FORECAST_DAYS: 7,
  TIMEZONE: "auto",
  RETRIES: 2,
  RETRY_DELAY_MS: 600,
  REQUEST_TIMEOUT_MS: 15000,
} as const;

export const UNITS = {
  METRIC: {
    TEMPERATURE: "celsius",
    WIND_SPEED: "kmh",
    PRECIPITATION: "mm",
  },
  IMPERIAL: {
    TEMPERATURE: "fahrenheit",
    WIND_SPEED: "mph",
    PRECIPITATION: "inch",
  },
} as const;

// =============================================================================
// Default Location
// =============================================================================

export const DEFAULT_LOCATION = {
  name: "Bangkok",
  country: "Thailand",
  lat: 13.7563,
  lon: 100.5018,
} as const;

// =============================================================================
// Cache & Storage Keys
// =============================================================================

export const STORAGE_KEYS = {
  // Weather cache
  WEATHER_LEGACY_CACHE: "weather:last",
  WEATHER_UNIT_PREF: "weather:unit-pref",
  WEATHER_LAST_PLACE: "weather:last-place",
  WEATHER_FAVORITES: "weather:favorites:v1",
  WEATHER_CACHE_PREFIX: "weather:cache:v2:",

  // User preferences
  LANGUAGE: "weather:lang",
  FONT_SIZE: "weather:font-size",
  SKY_SCHEME: "weather:sky-scheme",

  // Pro/Subscription
  PRO_TIER: "weather:pro_tier",
  PRO_SLOTS: "weather:pro_slots",
  PRO_ADFREE: "weather:pro_adfree",
  PRO_TIER_ID: "weather:pro_tier_id",
  PRO_UNTIL: "weather:pro_until",
  PRO_LIFETIME: "weather:pro_lifetime",
  PRO_PLAN: "weather:pro_plan",
  ADFREE: "weather:adfree",

  // Gallery & Wallpapers
  WALLPAPER_CACHE: "weather:wallpaper_cache",
  CUSTOM_BG: "weather:custom_bg",
  CUSTOM_HERO_ART: "weather:custom-hero-art",

  // Alerts
  ALERT_WATCHER_CONFIG: "weather:alert_watcher_config",
  ALERT_WATCHER_LAST_SENT: "weather:alert_watcher_last_sent",

  // Monetization
  GALLERY_AD_BONUS_TIME: "weather:gallery-ad-bonus-time",

  // i18next
  I18N_LANGUAGE: "i18nextLng",
} as const;

// =============================================================================
// Cache Configuration
// =============================================================================

export const CACHE_CONFIG = {
  FRESH_TTL_MS: 10 * 60 * 1000, // 10 minutes
  MAX_OFFLINE_AGE_MS: 24 * 60 * 60 * 1000, // 24 hours
  MAX_CACHE_ENTRIES: 20,
  SEARCH_CACHE_TTL_MS: 30 * 60 * 1000, // 30 minutes
  SEARCH_CACHE_MAX_SIZE: 40,
  COORDINATE_PRECISION: 2, // decimal places for cache key
} as const;

// =============================================================================
// Storage Quota Configuration (Safari ~5MB limit)
// =============================================================================

export const STORAGE_QUOTA = {
  SAFARI_QUOTA_BYTES: 5 * 1024 * 1024, // 5MB
  WARNING_THRESHOLD_PERCENT: 70,
  CRITICAL_THRESHOLD_PERCENT: 90,
  BASE_ESTIMATED_USAGE: 500000, // 500KB base estimate
} as const;

export const STORAGE_KEY_INFO = [
  { key: "weather:favorites", estimatedSize: 2000, prefersIndexedDB: false },
  { key: "weather:alert_watcher_config", estimatedSize: 500, prefersIndexedDB: false },
  { key: "weather:alert_watcher_last_sent", estimatedSize: 100, prefersIndexedDB: false },
  { key: "weather:sky-scheme", estimatedSize: 50, prefersIndexedDB: false },
  { key: "weather:wallpaper_cache", estimatedSize: 100000, prefersIndexedDB: true },
  { key: "weather:custom_bg", estimatedSize: 5000, prefersIndexedDB: true },
  { key: "weather:custom-hero-art", estimatedSize: 5000, prefersIndexedDB: true },
  { key: "weather:font-size", estimatedSize: 20, prefersIndexedDB: false },
  { key: "weather:gallery-ad-bonus-time", estimatedSize: 50, prefersIndexedDB: false },
] as const;

// =============================================================================
// IndexedDB Configuration
// =============================================================================

export const INDEXED_DB = {
  NAME: "my-weather-pal-db",
  VERSION: 1,
  STORES: {
    WALLPAPERS: "wallpapers",
    AI_ART: "ai-art",
    CUSTOM_BG: "custom-bg",
  },
  DEFAULT_KEEP_COUNT: 20,
} as const;

// =============================================================================
// Pro Tier Configuration
// =============================================================================

export const PRO_TIERS = {
  SMALL: {
    id: "small",
    name: "Small Root Beer",
    slots: 2,
    adFree: false,
    priceDollars: 1,
  },
  MEDIUM: {
    id: "medium",
    name: "Medium Root Beer",
    slots: 4,
    adFree: true,
    adFreeDays: 30,
    priceDollars: 3,
  },
  LARGE: {
    id: "large",
    name: "Large Root Beer",
    slots: 6,
    adFree: true,
    adFreeDays: 365,
    priceDollars: 5,
  },
  PARTY: {
    id: "party",
    name: "Party Pack",
    slots: "Unlimited",
    adFree: true,
    adFreeDays: "forever",
    priceDollars: 10,
    isLifetime: true,
  },
} as const;

export const FREE_TIER = {
  slots: 1,
  adFree: false,
} as const;

// =============================================================================
// UI Constants
// =============================================================================

export const UI = {
  // Font sizes
  FONT_SIZES: ["100%", "115%", "130%"] as const,
  DEFAULT_FONT_SIZE: "100%",

  // Theme colors
  THEME_COLOR: "#0284c7",

  // Animation durations
  ANIMATION_DURATION: {
    FAST: 150,
    NORMAL: 300,
    SLOW: 500,
  },

  // Breakpoints (Tailwind)
  BREAKPOINTS: {
    SM: 640,
    MD: 768,
    LG: 1024,
    XL: 1280,
  },
} as const;

// =============================================================================
// Supported Languages
// =============================================================================

export const SUPPORTED_LANGUAGES = [
  "en",
  "th",
  "es",
  "ja",
  "zh",
  "hi",
  "fr",
  "de",
  "pt",
  "ru",
  "ar",
  "ko",
  "id",
  "vi",
] as const;

export const RTL_LANGUAGES = ["ar", "he", "fa", "ur"] as const;

export function isRTL(lang: string): boolean {
  const code = (lang || "en").toLowerCase().split("-")[0];
  return RTL_LANGUAGES.includes(code as (typeof RTL_LANGUAGES)[number]);
}

// =============================================================================
// Weather Condition Codes (WMO)
// =============================================================================

export const WEATHER_CODES = {
  CLEAR: [0, 1],
  PARTLY_CLOUDY: [2, 3],
  FOG: [45, 48],
  FREEZING_DRIZZLE: [56, 57],
  DRIZZLE: [51, 52, 53, 54, 55],
  FREEZING_RAIN: [66, 67],
  RAIN: [61, 63, 65],
  SNOW: [71, 73, 75, 76, 77],
  RAIN_SHOWERS: [80, 81, 82],
  SNOW_SHOWERS: [85, 86],
  THUNDERSTORM: [95, 96, 99],
} as const;

// =============================================================================
// UV Index Categories
// =============================================================================

export const UV_CATEGORIES = [
  { max: 2, label: "uv_low", color: "text-emerald-500" },
  { max: 5, label: "uv_moderate", color: "text-amber-500" },
  { max: 7, label: "uv_high", color: "text-orange-500" },
  { max: 10, label: "uv_very_high", color: "text-rose-500" },
  { max: Infinity, label: "uv_extreme", color: "text-purple-500" },
] as const;

// =============================================================================
// AQI Categories (US EPA)
// =============================================================================

export const AQI_CATEGORIES = [
  {
    max: 50,
    label: "aqi_good",
    color: "text-emerald-500",
    bg: "bg-emerald-500/10 border-emerald-500/30",
    level: "good",
  },
  {
    max: 100,
    label: "aqi_moderate",
    color: "text-amber-500",
    bg: "bg-amber-500/10 border-amber-500/30",
    level: "moderate",
  },
  {
    max: 150,
    label: "aqi_sensitive",
    color: "text-orange-500",
    bg: "bg-orange-500/10 border-orange-500/30",
    level: "sensitive",
  },
  {
    max: 200,
    label: "aqi_unhealthy",
    color: "text-rose-500",
    bg: "bg-rose-500/10 border-rose-500/30",
    level: "unhealthy",
  },
  {
    max: 300,
    label: "aqi_very_unhealthy",
    color: "text-purple-500",
    bg: "bg-purple-500/10 border-purple-500/30",
    level: "very_unhealthy",
  },
  {
    max: Infinity,
    label: "aqi_hazardous",
    color: "text-rose-900 dark:text-rose-400",
    bg: "bg-rose-950/25 border-rose-900/40",
    level: "hazardous",
  },
] as const;

// =============================================================================
// Sky Key Mapping (for background images)
// =============================================================================

export type SkyKey =
  "clear-day" | "clear-night" | "cloudy-day" | "cloudy-night" | "fog" | "rain" | "snow" | "storm";

export const SKY_KEY_MAP: Record<string, SkyKey[]> = {
  clear: ["clear-day", "clear-night"],
  cloudy: ["cloudy-day", "cloudy-night"],
  fog: ["fog"],
  rain: ["rain"],
  snow: ["snow"],
  storm: ["storm"],
} as const;

// =============================================================================
// Application Metadata
// =============================================================================

export const APP_META = {
  NAME: "My Weather Pal",
  SHORT_NAME: "Weather Pal",
  DESCRIPTION: "Private local weather with atmospheric art. No accounts, no trackers.",
  THEME_COLOR: "#0284c7",
  BACKGROUND_COLOR: "#ffffff",
} as const;

/**
 * Returns the application origin URL from environment variable or falls back to production URL
 * Uses VITE_APP_URL env var (set in .env.local or hosting platform)
 * Falls back to window.location.origin in browser, then hardcoded production URL
 */
export function getAppOrigin(): string {
  if (typeof import.meta !== "undefined" && import.meta.env?.["VITE_APP_URL"]) {
    return String(import.meta.env["VITE_APP_URL"]);
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return "https://myweatherpal.app";
}

/**
 * Returns the canonical URL for a given path
 */
export function getCanonicalUrl(path: string = "/"): string {
  const origin = getAppOrigin();
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

// =============================================================================
// Feature Flags (can be overridden via env)
// =============================================================================

/**
 * PWA / installability (P1 fix).
 *
 * These two flags used to be opt-IN (`env === "true"`). Because no hosting
 * platform — including Lovable — was setting VITE_ENABLE_PWA, the app shipped
 * with the feature flag permanently false: the service worker in public/sw.js
 * was never registered, and src/routes/__root.tsx actively *unregistered* any
 * SW a device already had and deleted its caches. That is why "Not installable
 * as PWA" stayed only partially fixed.
 *
 * They are now opt-OUT: on unless someone explicitly sets the env var to
 * "false". Every other value (unset, empty, "1", "on", a typo) means ON, so a
 * missing or mistyped variable can never silently disable installability again.
 * Set VITE_ENABLE_PWA=false to disable the SW (and get the old cache-purge
 * behaviour back); set VITE_ENABLE_OFFLINE=false to keep the SW but drop the
 * offline/last-known-data layer.
 */
function envFlagOn(key: string): boolean {
  // Dotted access, not import.meta["env"]: Vite's define step only rewrites the
  // dotted form, so bracket access would survive into the bundle and be read at
  // runtime where no env object exists. The ?? {} keeps a bare ESM import (a
  // Node/vitest harness with no Vite injection) from throwing on undefined —
  // missing env means "not explicitly disabled", which is ON.
  const env = (import.meta.env ?? {}) as Record<string, string | undefined>;
  const raw = env[key];
  // Only an explicit "false" (any casing, surrounding spaces allowed) turns
  // the flag off. Unset / empty / anything else = on.
  if (typeof raw !== "string") return true;
  return raw.trim().toLowerCase() !== "false";
}

export const FEATURE_FLAGS = {
  ENABLE_PWA: envFlagOn("VITE_ENABLE_PWA"),
  ENABLE_OFFLINE: envFlagOn("VITE_ENABLE_OFFLINE"),
} as const;

// =============================================================================
// Validation Helpers
// =============================================================================

export function isValidLatitude(lat: unknown): lat is number {
  return typeof lat === "number" && Number.isFinite(lat) && lat >= -90 && lat <= 90;
}

export function isValidLongitude(lon: unknown): lon is number {
  return typeof lon === "number" && Number.isFinite(lon) && lon >= -180 && lon <= 180;
}

export function isValidCoordinates(lat: unknown, lon: unknown): boolean {
  return isValidLatitude(lat) && isValidLongitude(lon);
}
