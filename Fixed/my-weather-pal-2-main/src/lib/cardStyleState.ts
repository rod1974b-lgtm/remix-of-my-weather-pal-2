// src/lib/cardStyleState.ts
//
// Single place for the two things the card theme needs outside React's prop
// tree: reading the stored style, and telling the rest of the page it changed.
//
// WHY THIS EXISTS
//   The style picker is in AppMenu (rendered in the page header at
//   src/routes/index.tsx) while the cards it should restyle are rendered deep
//   inside WeatherView, which is a sibling subtree. The only thing joining them
//   was a hand-written `window.dispatchEvent(new CustomEvent(...))` in AppMenu
//   and a hand-written `addEventListener` in useWeatherView, with the event
//   name spelled as a string literal in each - "weather:card-style-change" in
//   both, never checked. Add a third subscriber and it has to copy the literal
//   correctly. The name, the storage write and the validation are here now, so
//   every producer and subscriber goes through the same code.
//
//   It also lets a component that lives outside WeatherView (the page header,
//   the search drawer, CityComparison) read the theme at all, which they could
//   not before - that is why those three stayed hardcoded no matter what the
//   menu said.

import {
  CARD_STYLE_KEY,
  DEFAULT_CARD_STYLE,
  isCardStyleKey,
  readCardStyle,
  type CardStyleKey,
} from "@/lib/cardUtils";

/** The event every theme subscriber listens for and every picker dispatches. */
export const CARD_STYLE_EVENT = "weather:card-style-change";

/** Read the stored style through the shared allow-list validator. */
export function readStoredCardStyle(context = "cardStyleState"): CardStyleKey {
  return readCardStyle(CARD_STYLE_KEY, context);
}

/**
 * Persist a style and notify subscribers.
 *
 * Returns null when `style` is not one of the keys cardStyles actually defines,
 * without writing or dispatching anything - an unvalidated value used to reach
 * getCardClasses() and silently fall back to the default while the caller
 * believed its choice had applied.
 */
export function publishCardStyle(style: unknown, context = "cardStyleState"): CardStyleKey | null {
  if (!isCardStyleKey(style)) return null;

  try {
    localStorage.setItem(CARD_STYLE_KEY, style);
  } catch {
    // Storage full or blocked: the in-memory listeners still restyle the page,
    // and the next mount reads the default. Logged, not swallowed.
    console.warn(`[cardStyleState:${context}] could not persist ${CARD_STYLE_KEY}`);
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CARD_STYLE_EVENT, { detail: style }));
  }
  return style;
}

/** Subscribe to theme changes. Returns the unsubscribe function. */
export function subscribeToCardStyle(onChange: (style: CardStyleKey) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => {
    const detail = (e as CustomEvent<unknown>).detail;
    if (isCardStyleKey(detail)) onChange(detail);
  };
  window.addEventListener(CARD_STYLE_EVENT, handler as EventListener);
  return () => window.removeEventListener(CARD_STYLE_EVENT, handler as EventListener);
}

export { DEFAULT_CARD_STYLE };
