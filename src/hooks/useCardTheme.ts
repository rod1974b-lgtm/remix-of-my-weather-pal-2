// src/hooks/useCardTheme.ts
//
// React hook that gives any component the card theme the user picked in the
// AppMenu, kept live while the menu changes it.
//
// useWeatherView already does this for the cards inside WeatherView. Components
// rendered outside that subtree - the page header and search drawer in
// src/routes/index.tsx, CityComparison below the weather - had no way to ask,
// so they were hardcoded and never followed the setting. This is that way to ask.

import { useMemo, useState, useEffect } from "react";
import { makeCardTheme, type CardTheme, type CardStyleKey } from "@/lib/cardUtils";
import { readStoredCardStyle, subscribeToCardStyle } from "@/lib/cardStyleState";

export interface UseCardThemeResult {
  theme: CardTheme;
  /** The raw key, for components that branch on it rather than just styling. */
  cardStyle: CardStyleKey;
}

export function useCardTheme(context = "useCardTheme"): UseCardThemeResult {
  const [cardStyle, setCardStyle] = useState<CardStyleKey>(() => {
    if (typeof window === "undefined") return "glass-dark";
    try {
      return readStoredCardStyle(context);
    } catch {
      return "glass-dark";
    }
  });

  useEffect(() => subscribeToCardStyle(setCardStyle), []);

  const theme = useMemo(() => makeCardTheme(cardStyle), [cardStyle]);
  return { theme, cardStyle };
}

export default useCardTheme;
