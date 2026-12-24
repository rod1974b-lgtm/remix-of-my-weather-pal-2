// src/hooks/useWeatherView.ts
// Custom hook to extract logic from WeatherView component
import { useState, useEffect, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { getTmdAlertsFn } from "@/lib/tmdAlerts.functions";
import type { Place, Weather, WeatherUnit } from "@/lib/weather";
import type { TickerAlertItem } from "@/components/WeatherView";
import { describe } from "@/lib/weather";
import { makeCardTheme, type CardStyleKey, type CardTheme } from "@/lib/cardUtils";
import { readStoredCardStyle, subscribeToCardStyle } from "@/lib/cardStyleState";
import {
  publishOutfitStyle,
  readStoredOutfitStyle,
  type OutfitStyleKey,
} from "@/lib/outfitStyleState";
import type { GuideTopic } from "@/components/WeatherGuideTypes";

export interface UseWeatherViewOptions {
  place: Place;
  weather: Weather | null;
  loading: boolean;
  unit: WeatherUnit;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onAlertsDiscovered?: (items: TickerAlertItem[]) => void;
  tickerAlerts?: TickerAlertItem[];
  customBgUrl?: string | null;
  onOpenSettings?: () => void;
}

export interface UseWeatherViewReturn {
  // Card style state
  cardStyle: CardStyleKey;
  setCardStyle: React.Dispatch<React.SetStateAction<CardStyleKey>>;
  /**
   * The full theme object every card on this screen must render with. Added
   * 2026-12-12: `cardClasses` / `buttonClasses` existed but only
   * WeatherWallpaper and QuickActions used them, so the other cards kept their
   * own hardcoded glass and the AppMenu picker changed 2 of 9 things.
   */
  theme: CardTheme;
  /** Kept for the existing QuickActions call site. Same value as theme.button. */
  buttonClasses: string;

  // Weather computed values
  conditionLabel: string;
  tempC: number;
  isRaining: boolean;
  windKmh: number;

  /** C1: which "What to Wear" activity context is selected (persisted). */
  outfitStyle: OutfitStyleKey;
  setOutfitStyle: (style: OutfitStyleKey) => void;

  // Modal states
  galleryOpen: boolean;
  setGalleryOpen: React.Dispatch<React.SetStateAction<boolean>>;
  postcardOpen: boolean;
  setPostcardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  /**
   * Guide topic. Typed as GuideTopic rather than string: `string | null` let any
   * caller pass any string, and WeatherView had to write `guideTopic as GuideTopic`
   * to satisfy the modal. A typo in a topic id then selected a tab that does not
   * exist and the guide opened with an empty body — which is what happened with
   * "conditions". Now the compiler checks the topic against the union.
   */
  guideTopic: GuideTopic | null;
  setGuideTopic: React.Dispatch<React.SetStateAction<GuideTopic | null>>;
  forecastModalTab: "hourly" | "daily" | null;
  setForecastModalTab: React.Dispatch<React.SetStateAction<"hourly" | "daily" | null>>;
  isPaymentOpen: boolean;
  setIsPaymentOpen: React.Dispatch<React.SetStateAction<boolean>>;

  /**
   * Which item the forecast modal should open on, set by the hour tile / day row
   * that was tapped. 0 means "Now" / "Today" — the same thing the "Details →"
   * link has always produced.
   */
  forecastDetailIndex: number;
  setForecastDetailIndex: React.Dispatch<React.SetStateAction<number>>;

  // Handlers
  handleOpenGuide: (topic: GuideTopic) => void;
  handleOpenHourly: (index?: number) => void;
  handleOpenDaily: (index?: number) => void;
  handleOpenCompare: () => void;
}

export function useWeatherView({
  place,
  weather,
  loading,
  unit,
  isFavorite,
  onToggleFavorite,
  onAlertsDiscovered,
  tickerAlerts,
  customBgUrl,
  onOpenSettings,
}: UseWeatherViewOptions): UseWeatherViewReturn {
  // Card Appearance state synced from AppMenu. The read, the event name and the
  // validation all live in lib/cardStyleState.ts now, so this subscriber and
  // AppMenu's producer cannot drift apart.
  const [cardStyle, setCardStyle] = useState<CardStyleKey>(() => {
    if (typeof window === "undefined") return "glass-dark";
    try {
      return readStoredCardStyle("WeatherView:cardStyle");
    } catch {
      return "glass-dark";
    }
  });

  useEffect(() => subscribeToCardStyle(setCardStyle), []);

  // The theme every card on this screen renders with. makeCardTheme returns the
  // full set (card shell + text tints + chips + overlays), not just the two
  // strings the wallpaper and quick actions used.
  const theme = useMemo(() => makeCardTheme(cardStyle), [cardStyle]);
  const buttonClasses = theme.button;

  // Fetch TMD alerts periodically and pass to parent via onAlertsDiscovered
  const fetchTmdAlerts = useCallback(async () => {
    if (!onAlertsDiscovered) return;
    try {
      const alerts = await getTmdAlertsFn();
      if (alerts.length > 0) {
        const tickerItems: TickerAlertItem[] = alerts.map((a) => ({
          id: a.id,
          headline: a.headline,
          severity: a.severity === "warning" ? "warning" : "severe",
          source: a.source,
          tagKey: a.tagKey ?? "alert_advisory",
          area: a.category,
          // Carry the per-language headline data so resolveOfficialAlertCopy →
          // resolveAlertHeadline can serve the reader's own language instead of
          // always falling back to the English `headline`.
          ...(a.headlineEn !== undefined ? { headlineEn: a.headlineEn } : {}),
          ...(a.headlineTh !== undefined ? { headlineTh: a.headlineTh } : {}),
          ...(a.headlines !== undefined ? { headlines: a.headlines } : {}),
        }));
        onAlertsDiscovered(tickerItems);
      }
    } catch (err) {
      console.warn("[WeatherView] TMD alerts fetch failed:", err);
    }
  }, [onAlertsDiscovered]);

  useEffect(() => {
    fetchTmdAlerts();
    // Refresh TMD alerts every 15 minutes
    const interval = setInterval(fetchTmdAlerts, 15 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchTmdAlerts]);

  // Weather computed values
  const { t } = useTranslation();

  // `Weather | null`, not `weather!`. On a cold start (and on a failed fetch) this
  // hook runs with weather === null; the assertion is only a type-level lie, but it
  // tells every reader below that `curr` is guaranteed when it is not.
  const w: Weather | null = weather;
  const curr = w?.current;
  const isRaining = curr ? [51, 53, 55, 61, 63, 65, 80, 81, 82].includes(curr.code) : false;
  // curr.wind arrives in the ACTIVE unit - weather.ts requests wind_speed_unit=mph for
  // imperial and kmh otherwise - so it is normalised to km/h exactly once, here.
  // Guarded with optional chaining so initial null-weather loads never crash.
  // Anything downstream that compares wind against a fixed threshold needs km/h,
  // or the same number silently means a different speed for imperial users — the
  // same defect class as the millimetre rain threshold in AlertHazardDetection.
  const windKmh = unit === "imperial" ? (curr?.wind ?? 0) * 1.60934 : (curr?.wind ?? 0);
  // Haze label: pass visibility AND the current US AQI, so "Hazy" can fire
  // on a poor-air-quality day even when the model reports plenty of visibility
  // (the user's own AccuWeather screenshot showed 16 km visibility alongside a
  // "Poor" air-quality callout).
  const conditionLabel = curr ? describe(curr.code, t, curr.vis, curr.aqi).label : "";
  const currTemp = curr?.temp ?? 0;
  const tempC = unit === "imperial" ? ((currTemp - 32) * 5) / 9 : currTemp;

  // C1: the outfit context lives here rather than inside OutfitRecommendation so
  // the weather card and (later) the activity planner can share one selection.
  const [outfitStyle, setOutfitStyleState] = useState<OutfitStyleKey>(() => {
    try {
      return readStoredOutfitStyle("useWeatherView");
    } catch {
      return "casual";
    }
  });
  const setOutfitStyle = useCallback((style: OutfitStyleKey) => {
    // publishOutfitStyle validates and returns null for anything outside the
    // allow-list, so an unknown value cannot reach the outfit table.
    if (publishOutfitStyle(style, "useWeatherView")) setOutfitStyleState(style);
  }, []);

  // Modals state
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [postcardOpen, setPostcardOpen] = useState(false);
  const [guideTopic, setGuideTopic] = useState<GuideTopic | null>(null);
  const [forecastModalTab, setForecastModalTab] = useState<"hourly" | "daily" | null>(null);
  // Which hour/day the modal should open on. Reset to 0 by every "Details →"
  // click, so an index set by one tile cannot leak into the next open.
  const [forecastDetailIndex, setForecastDetailIndex] = useState(0);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);

  const handleOpenGuide = (topic: GuideTopic) => {
    setGuideTopic(topic);
  };

  /**
   * `index` comes from the tile that was tapped. It is validated rather than
   * trusted: the modal clamps nothing, so a negative or fractional index would
   * render a blank detail card, and an event object (which is what a bare
   * `onClick={handler}` passes) would do the same. Anything that is not a whole
   * number 0 or above means "open at the start", exactly like the Details link.
   */
  const normaliseDetailIndex = (index: number | undefined): number => {
    if (typeof index !== "number" || !Number.isFinite(index)) return 0;
    const rounded = Math.trunc(index);
    return rounded > 0 ? rounded : 0;
  };

  const handleOpenHourly = (index?: number) => {
    setForecastDetailIndex(normaliseDetailIndex(index));
    setForecastModalTab("hourly");
  };

  const handleOpenDaily = (index?: number) => {
    setForecastDetailIndex(normaliseDetailIndex(index));
    setForecastModalTab("daily");
  };

  const handleOpenCompare = () => {
    const el = document.getElementById("city-comparison-section");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return {
    cardStyle,
    setCardStyle,
    theme,
    buttonClasses,
    conditionLabel,
    tempC,
    isRaining,
    windKmh,
    galleryOpen,
    setGalleryOpen,
    postcardOpen,
    setPostcardOpen,
    guideTopic,
    setGuideTopic,
    forecastModalTab,
    setForecastModalTab,
    forecastDetailIndex,
    setForecastDetailIndex,
    isPaymentOpen,
    setIsPaymentOpen,
    outfitStyle,
    setOutfitStyle,
    handleOpenGuide,
    handleOpenHourly,
    handleOpenDaily,
    handleOpenCompare,
  };
}
