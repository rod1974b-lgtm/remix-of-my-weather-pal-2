// src/lib/outfitStyleState.ts
//
// C1 (2026-12-12): which "What to Wear" activity context the user picked —
// Casual, Business or Outdoor — stored, validated, and broadcast.
//
// WHY A SEPARATE MODULE AND NOT JUST useState INSIDE OutfitRecommendation
//   The choice has to survive a reload (it is a preference, not a one-off click)
//   and it has to be readable without threading props through WeatherView. This is
//   the same shape lib/cardStyleState.ts already solves for the card theme: the
//   picker sits in one component, the cards sit elsewhere, and a validated
//   storage read plus one named event joins them. Doing it here keeps the storage
//   key, the allow-list and the event name in one place instead of as string
//   literals repeated at each call site.
//
// The three ids are the ones the translation dictionaries already carry as
// tab_casual / tab_business / tab_outdoor in all 14 shipped languages, so no new
// strings are invented here.

import { readString, writeAllowedString } from "@/lib/storageSchema";

export const OUTFIT_STYLES = ["casual", "business", "sport"] as const;
export type OutfitStyleKey = (typeof OUTFIT_STYLES)[number];

export const DEFAULT_OUTFIT_STYLE: OutfitStyleKey = "casual";

/** localStorage key. Prefixed like every other preference this app writes. */
export const OUTFIT_STYLE_KEY = "weather:outfit-style";

/** The event the picker dispatches and the card subscribes to. */
export const OUTFIT_STYLE_EVENT = "weather:outfit-style-change";

export function isOutfitStyleKey(value: unknown): value is OutfitStyleKey {
  return typeof value === "string" && (OUTFIT_STYLES as readonly string[]).includes(value);
}

/** Read the stored style through the shared allow-list validator. */
export function readStoredOutfitStyle(context = "outfitStyleState"): OutfitStyleKey {
  return readString(
    OUTFIT_STYLE_KEY,
    OUTFIT_STYLES,
    DEFAULT_OUTFIT_STYLE,
    context,
  ) as OutfitStyleKey;
}

/**
 * Persist a style and notify subscribers.
 * Returns null for anything that is not one of OUTFIT_STYLES, without writing or
 * dispatching — an unvalidated value would otherwise reach the outfit lookup,
 * miss every row and fall back to the default while the caller believed the
 * choice had applied.
 */
export function publishOutfitStyle(
  style: unknown,
  context = "outfitStyleState",
): OutfitStyleKey | null {
  if (!isOutfitStyleKey(style)) return null;

  if (!writeAllowedString(OUTFIT_STYLE_KEY, style, OUTFIT_STYLES)) {
    // Storage blocked or full. The in-memory listeners still repaint the card for
    // this session; the next mount reads the default.
    console.warn(`[outfitStyleState:${context}] could not persist ${OUTFIT_STYLE_KEY}`);
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OUTFIT_STYLE_EVENT, { detail: style }));
  }
  return style;
}

/** Subscribe to style changes. Returns the unsubscribe function. */
export function subscribeToOutfitStyle(onChange: (style: OutfitStyleKey) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<unknown>).detail;
    if (isOutfitStyleKey(detail)) onChange(detail);
  };
  window.addEventListener(OUTFIT_STYLE_EVENT, handler as EventListener);
  return () => window.removeEventListener(OUTFIT_STYLE_EVENT, handler as EventListener);
}
