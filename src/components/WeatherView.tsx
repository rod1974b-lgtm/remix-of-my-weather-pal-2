// src/components/WeatherView.tsx
import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { type Weather, type Place, type WeatherUnit, describe } from "@/lib/weather";
import { saveWallpaperToDownloads } from "@/lib/saveWallpaper";
import { OutdoorActivityPlanner } from "./OutdoorActivityPlanner";
import { WeatherPostcardModal } from "./WeatherPostcardModal";
import { WeatherGuideModal } from "./WeatherGuideModal";
import type { GuideTopic } from "./WeatherGuideTypes";
import { ForecastDetailModal } from "./ForecastDetailModal";
import { AiGalleryModal } from "./AiGalleryModal";
import { PaymentModal } from "./PaymentModal";
import { WeatherRadar } from "./WeatherRadar";
import { AstronomyTracker } from "./AstronomyTracker";
import { WeatherAlertWatcher } from "./WeatherAlertWatcher";
import { ErrorBoundary } from "./ErrorBoundary";
import { getTmdAlertsFn } from "@/lib/tmdAlerts.functions";

import { WeatherHeader } from "./WeatherHeader";
import { WeatherHero } from "./WeatherHero";
import { WeatherWallpaper } from "./WeatherWallpaper";
import { QuickActions } from "./QuickActions";
import { HourlyForecastStrip } from "./HourlyForecastStrip";
import { OutfitRecommendation } from "./OutfitRecommendation";
import { CurrentMetricsGrid } from "./CurrentMetricsGrid";
import { DailyForecast } from "./DailyForecast";

export interface TickerAlertItem {
  id: string;
  headline: string;
  severity?: "info" | "warning" | "severe";
  metricValue?: string;
  source?: string;
  tagKey?: string;
  details?: string;
  area?: string;
}

interface WeatherViewProps {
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

export function WeatherView({
  place,
  weather,
  loading,
  unit,
  isFavorite,
  onToggleFavorite,
  tickerAlerts,
  customBgUrl,
  onOpenSettings,
  onAlertsDiscovered,
}: WeatherViewProps) {
  const { t } = useTranslation();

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

  // Modals state
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [postcardOpen, setPostcardOpen] = useState(false);
  const [guideTopic, setGuideTopic] = useState<GuideTopic | null>(null);
  const [forecastModalTab, setForecastModalTab] = useState<"hourly" | "daily" | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center space-y-3">
        <div className="w-10 h-10 border-3 border-white/30 border-t-white rounded-full animate-spin" />
        <p className="text-xs text-white/70 font-medium">
          {t("loading_weather", "Retrieving weather data...")}
        </p>
      </div>
    );
  }

  if (!weather || !weather.current) {
    return (
      <div className="text-center py-12 px-4 rounded-3xl bg-black/30 backdrop-blur-md border border-white/15">
        <p className="text-sm font-semibold text-white/90">
          {t("weather_unavailable", "Weather data is currently unavailable.")}
        </p>
      </div>
    );
  }

  const w: Weather = weather!;
  const curr = w.current;
  const isRaining = [51, 53, 55, 61, 63, 65, 80, 81, 82].includes(curr.code);
  const conditionLabel = describe(curr.code, t).label;
  const tempC = unit === "imperial" ? ((curr.temp - 32) * 5) / 9 : curr.temp;

  const handleOpenGuide = (topic: GuideTopic) => {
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

  return (
    <div className="space-y-4">
      {/* 1. Header Card: City Name & Favorite Star */}
      <WeatherHeader
        place={place}
        weather={w}
        isFavorite={isFavorite}
        onToggleFavorite={onToggleFavorite}
        conditionLabel={conditionLabel}
      />

      {/* 2. Hero Weather Card: Conditions & Details */}
      <WeatherHero weather={w} conditionLabel={conditionLabel} isRaining={isRaining} />

      {/* 3. Hero Atmospheric Wallpaper Card with AI Gallery tap */}
      <WeatherWallpaper
        place={place}
        weather={w}
        conditionLabel={conditionLabel}
        customBgUrl={customBgUrl}
        onOpenGallery={() => setGalleryOpen(true)}
      />

      {/* 4. Quick Action Buttons: 2 Lines (3 buttons top, 2 buttons bottom) */}
      <QuickActions
        onOpenGallery={() => setGalleryOpen(true)}
        onOpenPostcard={() => setPostcardOpen(true)}
        onOpenCompare={handleOpenCompare}
        onOpenGuide={handleOpenGuide}
        onOpenSettings={onOpenSettings || (() => {})}
        buttonClasses={buttonClasses}
      />

      {/* 5. 24-Hour Hourly Forecast Strip */}
      <HourlyForecastStrip weather={w} onOpenDetail={handleOpenHourly} />

      {/* 6. What to Wear Recommendation Section */}
      <OutfitRecommendation tempC={tempC} weatherCode={curr.code} isRaining={isRaining} />

      {/* 7. Current Metrics Grid */}
      <CurrentMetricsGrid weather={w as { current: { uv: number; aqi?: number | undefined } }} onOpenGuide={handleOpenGuide} />

      {/* 8. 7-Day Forecast */}
      <DailyForecast weather={w} onOpenDetail={handleOpenDaily} />

      {/* 9. Interactive Rain Radar */}
      <ErrorBoundary section="Weather Radar">
        <WeatherRadar lat={place.lat} lon={place.lon} cityName={place.name} />
      </ErrorBoundary>

      {/* 10. Astronomy Tracker */}
      <ErrorBoundary section="Astronomy Tracker">
        <AstronomyTracker weather={w} />
      </ErrorBoundary>

      {/* 11. Outdoor Activity Planner */}
      <ErrorBoundary section="Outdoor Activity Planner">
        {w && <OutdoorActivityPlanner weather={w} unit={unit} />}
      </ErrorBoundary>

      {/* 12. Severe Weather Alert Watcher */}
      <ErrorBoundary section="Weather Alert Watcher">
        <WeatherAlertWatcher weather={w} unit={unit} activeAlerts={tickerAlerts ?? []} />
      </ErrorBoundary>

      {/* Modals */}
      {galleryOpen && (
        <AiGalleryModal
          isOpen={galleryOpen}
          onClose={() => setGalleryOpen(false)}
          cityName={place.name}
          currentWeather={{
            temp: w.current.temp,
            weatherCode: w.current.code,
            description: describe(w.current.code, t).label,
            windSpeed: w.current.wind,
            humidity: w.current.humidity,
          }}
          currentPlace={place}
          onOpenPaymentModal={() => setIsPaymentOpen(true)}
        />
      )}

      {postcardOpen && (
        <WeatherPostcardModal
          isOpen={postcardOpen}
          onClose={() => setPostcardOpen(false)}
          weather={w}
          unit={unit}
          backgroundUrl={
            customBgUrl ||
            (place?.name?.toLowerCase().includes("ratchaburi")
              ? "/backgrounds/vibrant/ratchaburi_haze.jpg"
              : "/backgrounds/vibrant/bangkok_sunny.jpg")
          }
        />
      )}

      {guideTopic && (
        <WeatherGuideModal
          isOpen={true}
          onClose={() => setGuideTopic(null)}
          initialTopic={guideTopic}
          selectedWeatherCode={curr.code}
        />
      )}

      {forecastModalTab && (
        <ForecastDetailModal
          isOpen={!!forecastModalTab}
          onClose={() => setForecastModalTab(null)}
          weather={w}
          unit={unit}
          type={forecastModalTab}
        />
      )}

      {isPaymentOpen && (
        <PaymentModal tierId="medium_root_beer_tier" onClose={() => setIsPaymentOpen(false)} />
      )}
    </div>
  );
}

export default WeatherView;
