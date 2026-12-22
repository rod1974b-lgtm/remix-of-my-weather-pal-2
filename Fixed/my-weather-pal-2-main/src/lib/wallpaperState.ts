// src/lib/wallpaperState.ts
//
// Item 4 (2026-12-21): one place for what "a wallpaper is applied" means.
//
// WHY THIS EXISTS
//   Applying a wallpaper wrote five storage keys (wallpaperStorage.applyCustomWallpaper) and the
//   home screen read three of them (routes/index.tsx), with every key spelled by hand in both
//   files. Nothing checked that a key the writer wrote was a key the reader read — the same defect
//   class as the card-style event that was spelled "weather:card-style-change" twice (see
//   cardStyleState.ts). Adding a fourth reader meant copying the strings correctly a fourth time.
//
//   Two more things this round needed and the app did not have:
//   1. No way to UNDO an applied wallpaper. Every "Set Wallpaper" / "Apply" button in the gallery
//      painted the whole screen and the only escape was AppMenu → Clear Cache, which also throws
//      away the forecast cache and the map tiles. The wallpaper was effectively permanent.
//   2. The wallpaper card's "Size" picker was pure component state (`useState("medium")`), so it
//      resized the card and was gone on the next mount. Once the applied art is shown
//      full-bleed, the picker decides how much of the screen that preview covers, so the choice
//      has to survive a reload — otherwise the card is tall on one visit and short on the next.
//
// WHAT LIVES HERE
//   - The applied-wallpaper storage keys, in one export both the writer and the readers use.
//   - The preview-size vocabulary + its read/write, validated through storageSchema like every
//     other stored preference in this app.
//   - wallpaperBackdropVisible(): THE rule for whether the applied art may paint the screen, so
//     the two places that decide it (the container's `background` in index.tsx and the fixed
//     wallpaper layer) cannot disagree. An explicit Sky Theme must win over a wallpaper; "auto"
//     must not.
//   - WALLPAPER_CHANGE_EVENT, the event name the writer dispatches and the readers subscribe to.
//
// What deliberately does NOT live here: the IndexedDB payload handling. That stays in
// wallpaperStorage.ts. This module is imported BY it, never the other way round, so the
// dependency graph stays one-directional (no import cycle, no TDZ risk).

import { STORAGE_KEYS } from "@/lib/constants";
import { readString } from "@/lib/storageSchema";

/**
 * Keys that hold "the wallpaper the user applied".
 *
 * `current` is the source of truth (applyCustomWallpaper writes the payload there in IndexedDB);
 * `legacyMirror` / `legacyHero` are the older keys still written for compatibility and still read
 * by routes/index.tsx on mount.
 */
export const APPLIED_WALLPAPER_KEYS = {
  current: "weather:custom-bg:current",
  legacyMirror: STORAGE_KEYS.CUSTOM_BG, // "weather:custom_bg"
  legacyHero: STORAGE_KEYS.CUSTOM_HERO_ART, // "weather:custom-hero-art"
} as const;

/** Dispatched by applyCustomWallpaper / removeCustomWallpaper, subscribed to by the pages. */
export const WALLPAPER_CHANGE_EVENT = "weather:custom-bg-change";

// =============================================================================
// Preview size
// =============================================================================

/**
 * How much of the screen the applied wallpaper's preview strip covers.
 *
 *   compact — a short band, the forecast cards dominate.
 *   tall    — roughly the top third of the screen (the default).
 *   full    — the whole viewport; the forecast scrolls over the artwork.
 *
 * Names rather than the old small/medium/large: the control used to resize a bounded card and the
 * letters "S/M/L" were enough. Now it chooses between a band and a full-screen backdrop, and a
 * word says which. The <option> text still comes from i18next keys.
 */
export const WALLPAPER_PREVIEW_SIZES = ["compact", "tall", "full"] as const;
export type WallpaperPreviewSize = (typeof WALLPAPER_PREVIEW_SIZES)[number];

export const DEFAULT_WALLPAPER_PREVIEW_SIZE: WallpaperPreviewSize = "tall";
export const WALLPAPER_PREVIEW_SIZE_KEY = "weather:wallpaper-preview-size";

export function isWallpaperPreviewSize(value: unknown): value is WallpaperPreviewSize {
  return (
    typeof value === "string" && (WALLPAPER_PREVIEW_SIZES as readonly string[]).includes(value)
  );
}

/** Maps the old stored spellings onto the new vocabulary, so an existing choice survives. */
const LEGACY_PREVIEW_MAP: Record<string, WallpaperPreviewSize> = {
  small: "compact",
  medium: "tall",
  large: "full",
};

export function normalizeWallpaperPreviewSize(value: unknown): WallpaperPreviewSize {
  if (isWallpaperPreviewSize(value)) return value;
  if (typeof value === "string") {
    const mapped = LEGACY_PREVIEW_MAP[value.trim().toLowerCase()];
    if (mapped) return mapped;
  }
  return DEFAULT_WALLPAPER_PREVIEW_SIZE;
}

/**
 * The allow-list readString enforces: the current spellings plus the legacy ones, so an
 * older build's stored "large" is remapped rather than rejected (and logged) as junk.
 */
const READABLE_PREVIEW_VALUES: readonly string[] = [
  ...WALLPAPER_PREVIEW_SIZES,
  ...Object.keys(LEGACY_PREVIEW_MAP),
];

/**
 * Read the stored preview size. Never throws; anything unexpected becomes the default.
 *
 * Goes through storageSchema.readString like every other stored preference in this app
 * (readString / readFontSize / readSkyPref), so SSR and blocked-storage cases return the
 * default instead of touching `window`.
 */
export function readWallpaperPreviewSize(context = "wallpaperState"): WallpaperPreviewSize {
  const value = readString(WALLPAPER_PREVIEW_SIZE_KEY, READABLE_PREVIEW_VALUES, "", context);
  if (value === "") return DEFAULT_WALLPAPER_PREVIEW_SIZE;
  return normalizeWallpaperPreviewSize(value);
}

/**
 * Persist a preview size.
 *
 * Returns the stored value, or null when `size` is not one of WALLPAPER_PREVIEW_SIZES — a rejected
 * write changes nothing, exactly like publishCardStyle().
 */
export function setWallpaperPreviewSize(
  size: unknown,
  context = "wallpaperState",
): WallpaperPreviewSize | null {
  if (!isWallpaperPreviewSize(size)) return null;
  if (typeof window === "undefined") return size;
  try {
    window.localStorage.setItem(WALLPAPER_PREVIEW_SIZE_KEY, size);
  } catch {
    // Storage blocked or full. The in-memory state still updates for this session and the next
    // mount reads the default; logged rather than swallowed.
    console.warn(`[wallpaperState:${context}] could not persist ${WALLPAPER_PREVIEW_SIZE_KEY}`);
  }
  return size;
}

// =============================================================================
// Which background wins
// =============================================================================

/**
 * May the applied wallpaper paint the screen?
 *
 * Rule (unchanged from 2026-12-17, now in code instead of two `if`s): an explicit Sky Theme
 * choice always wins over a wallpaper; the wallpaper paints only while the sky preference is
 * "auto". Before this round the rule was written twice in routes/index.tsx — once in
 * getSkyBackgroundStyle() and once in the JSX that renders the fixed layer — and the wallpaper
 * card showed "Atmospheric Wallpaper" regardless of either, so the card could advertise a
 * background that was not painted.
 *
 * `skyPref` is deliberately loose here (string | null | undefined): index.tsx owns the SkyValue
 * type, and this function only needs to know "is it auto-or-absent". Anything that is not "auto"
 * counts as an explicit choice.
 */
export function wallpaperBackdropVisible(
  skyPref: string | null | undefined,
  appliedUrl: string | null | undefined,
): boolean {
  if (!appliedUrl) return false;
  return skyPref === undefined || skyPref === null || skyPref === "auto";
}

export default {
  APPLIED_WALLPAPER_KEYS,
  WALLPAPER_CHANGE_EVENT,
  WALLPAPER_PREVIEW_SIZES,
  WALLPAPER_PREVIEW_SIZE_KEY,
  DEFAULT_WALLPAPER_PREVIEW_SIZE,
  isWallpaperPreviewSize,
  normalizeWallpaperPreviewSize,
  readWallpaperPreviewSize,
  setWallpaperPreviewSize,
  wallpaperBackdropVisible,
};
