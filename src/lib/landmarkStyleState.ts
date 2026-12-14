// src/lib/landmarkStyleState.ts
//
// Which art style the gallery's Landmarks tab is showing: the curated
// watercolors, or real photographs of the actual landmarks.
//
// WHY A SEPARATE MODULE
// Same reason cardStyleState.ts exists: the picker (GalleryCityTab) and the data
// fetch (useAiGalleryModal) are in different subtrees, and the choice has to
// survive closing the modal, reloading the app, and switching cities. Keeping the
// key, the allow-list and the validation in one file means a third subscriber
// cannot misspell them, and an unvalidated value cannot reach the fetch.
//
// WHY WATERCOLOR IS THE DEFAULT
// The feature is called the Atmospheric Art Gallery and its style is watercolor.
// Real photos are an addition, not a replacement, so the first open must look
// exactly like it always has — and must still work on a plane.

import { readString, writeAllowedString } from "@/lib/storageSchema";

export const LANDMARK_STYLES = ["watercolor", "real"] as const;
export type LandmarkStyle = (typeof LANDMARK_STYLES)[number];

export const LANDMARK_STYLE_KEY = "weather:gallery-landmark-style";
export const DEFAULT_LANDMARK_STYLE: LandmarkStyle = "watercolor";

export function isLandmarkStyle(value: unknown): value is LandmarkStyle {
  return typeof value === "string" && (LANDMARK_STYLES as readonly string[]).includes(value);
}

/** Read the stored style, defaulting to watercolor for anything else. */
export function readLandmarkStyle(context = "landmarkStyleState"): LandmarkStyle {
  return readString(
    LANDMARK_STYLE_KEY,
    LANDMARK_STYLES,
    DEFAULT_LANDMARK_STYLE,
    context,
  ) as LandmarkStyle;
}

/**
 * Persist a style. Returns false — writing nothing — when `style` is not one of
 * the two known values, so a caller can fall back to watercolor knowingly.
 */
export function saveLandmarkStyle(style: unknown, context = "landmarkStyleState"): boolean {
  if (!isLandmarkStyle(style)) return false;
  return writeAllowedString(LANDMARK_STYLE_KEY, style, LANDMARK_STYLES);
}
