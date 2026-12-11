// src/hooks/useWeatherView.ts
// Custom hook to extract logic from WeatherView component
import { useState, useEffect, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { getTmdAlertsFn } from "@/lib/tmdAlerts.functions";
import type { Place, Weather, WeatherUnit } from "@/lib/weather";
import type { TickerAlertItem } from "@/components/WeatherView";
import { describe } from "@/lib/weather";
import {
  CARD_STYLE_KEY,
  readCardStyle,
  getCardClasses,
  isCardStyleKey,
  type CardStyleKey,
} from "@/lib/cardUtils";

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
  cardStyle: string;
  setCardStyle: React.Dispatch<React.SetStateAction<CardStyleKey>>;
  cardClasses: string;
  buttonClasses: string;

  // Weather computed values
  conditionLabel: string;
  tempC: number;
  isRaining: boolean;
  windKmh: number;

  // Modal states
  galleryOpen: boolean;
  setGalleryOpen: React.Dispatch<React.SetStateAction<boolean>>;
  postcardOpen: boolean;
  setPostcardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  guideTopic: string | null;
  setGuideTopic: React.Dispatch<React.SetStateAction<string | null>>;
  forecastModalTab: "hourly" | "daily" | null;
  setForecastModalTab: React.Dispatch<React.SetStateAction<"hourly" | "daily" | null>>;
  isPaymentOpen: boolean;
  setIsPaymentOpen: React.Dispatch<React.SetStateAction<boolean>>;

  // Handlers
  handleOpenGuide: (topic: string) => void;
  handleOpenHourly: () => void;
  handleOpenDaily: () => void;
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
  // Card Appearance state synced from AppMenu
  const [cardStyle, setCardStyle] = useState<CardStyleKey>(() => {
    if (typeof window === "undefined") return "glass-dark";
    try {
      return readCardStyle(CARD_STYLE_KEY, "WeatherView:cardStyle");
    } catch {
      return "glass-dark";
    }
  });

  useEffect(() => {
    const handleCardStyleChange = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (isCardStyleKey(customEvent.detail)) {
        setCardStyle(customEvent.detail);
      }
    };
    window.addEventListener("weather:card-style-change", handleCardStyleChange as EventListener);
    return () => {
      window.removeEventListener(
        "weather:card-style-change",
        handleCardStyleChange as EventListener,
      );
    };
  }, []);

  // Compute CSS styling based on selected cardStyle
  const { card: cardClasses, button: buttonClasses } = useMemo(() => {
    return getCardClasses(cardStyle);
  }, [cardStyle]);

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

  const w: Weather = weather!;
  const curr = w?.current;
  const isRaining = curr ? [51, 53, 55, 61, 63, 65, 80, 81, 82].includes(curr.code) : false;
  // curr.wind arrives in the ACTIVE unit - weather.ts requests wind_speed_unit=mph for
  // imperial and kmh otherwise - so it is normalised to km/h exactly once, here.
  // Anything downstream that compares wind against a fixed threshold needs km/h, or the
  // same number silently means a different speed for imperial users. That is the same
  // defect class as the millimetre rain threshold in AlertHazardDetection.
  const windKmh = unit === "imperial" ? (curr.wind ?? 0) * 1.60934 : (curr.wind ?? 0);
  const conditionLabel = curr ? describe(curr.code, t).label : "";
  const currTemp = curr?.temp ?? 0;
  const tempC = unit === "imperial" ? ((currTemp - 32) * 5) / 9 : currTemp;

  // Modals state
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [postcardOpen, setPostcardOpen] = useState(false);
  const [guideTopic, setGuideTopic] = useState<string | null>(null);
  const [forecastModalTab, setForecastModalTab] = useState<"hourly" | "daily" | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);

  const handleOpenGuide = (topic: string) => {
    setGuideTopic(topic);
  };

  const handleOpenHourly = () => {
    setForecastModalTab("hourly");
  };

  const handleOpenDaily = () => {
    setForecastModalTab("daily");
  };

  const handleOpenCompare = () => {
    const el = document.getElementById("city-comparison-section");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return {
    cardStyle,
    setCardStyle,
    cardClasses,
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
    isPaymentOpen,
    setIsPaymentOpen,
    handleOpenGuide,
    handleOpenHourly,
    handleOpenDaily,
    handleOpenCompare,
  };
}
