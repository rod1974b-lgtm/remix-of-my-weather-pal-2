// src/hooks/useWeatherView.ts
// Custom hook to extract logic from WeatherView component
import { useState, useEffect, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { getTmdAlertsFn } from "@/lib/tmdAlerts.functions";
import type { Place, Weather, WeatherUnit } from "@/lib/weather";
import type { TickerAlertItem } from "@/components/WeatherView";
import { describe } from "@/lib/weather";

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
  setCardStyle: React.Dispatch<React.SetStateAction<string>>;
  cardClasses: string;
  buttonClasses: string;

  // Weather computed values
  conditionLabel: string;
  tempC: number;
  isRaining: boolean;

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
  const [cardStyle, setCardStyle] = useState<string>(() => {
    if (typeof window === "undefined") return "glass-dark";
    try {
      return localStorage.getItem("weather:card-style") || "glass-dark";
    } catch {
      return "glass-dark";
    }
  });

  useEffect(() => {
    const handleCardStyleChange = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent.detail) {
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
  const { cardClasses, buttonClasses } = useMemo(() => {
    switch (cardStyle) {
      case "glass-deep":
        return {
          cardClasses: "bg-black/60 border border-white/10 backdrop-blur-xl shadow-2xl",
          buttonClasses: "bg-black/50 hover:bg-black/70 border-white/15 text-white",
        };
      case "glass-light":
        return {
          cardClasses: "bg-white/20 border border-white/30 backdrop-blur-lg shadow-xl text-white",
          buttonClasses: "bg-white/20 hover:bg-white/30 border-white/30 text-white",
        };
      case "glass-vibrant":
        return {
          cardClasses:
            "bg-gradient-to-br from-amber-500/20 via-sky-500/20 to-purple-500/20 border border-white/25 backdrop-blur-md shadow-2xl",
          buttonClasses: "bg-white/15 hover:bg-white/25 border-white/25 text-white",
        };
      case "glass-clear":
        return {
          cardClasses: "bg-transparent border border-white/20 backdrop-blur-xs shadow-md",
          buttonClasses: "bg-white/10 hover:bg-white/20 border-white/20 text-white",
        };
      case "glass-dark":
      default:
        return {
          cardClasses: "bg-black/35 border border-white/15 backdrop-blur-md shadow-xl",
          buttonClasses: "bg-white/10 hover:bg-white/20 border-white/15 text-white",
        };
    }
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