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
import {
  CARD_STYLE_KEY,
  getCardClasses,
  isCardStyleKey,
  readCardStyle,
  cardVariants,
  type CardStyleKey,
} from "@/lib/cardUtils";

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

  // Card Appearance state synced from AppMenu.
  // Same key, same validator as AppMenu (lib/cardUtils.readCardStyle) so the two
  // components can never disagree about what a stored style means. The event
  // listener validates too: a CustomEvent dispatched by any other script on the
  // page is not trusted input.
  const [cardStyle, setCardStyle] = useState<CardStyleKey>(() =>
    readCardStyle(CARD_STYLE_KEY, "WeatherView:cardStyle"),
  );

  useEffect(() => {
    const handleCardStyleChange = (e: Event) => {
      const customEvent = e as CustomEvent<unknown>;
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

  // Compute CSS styling based on selected cardStyle using centralized cardUtils
  const { cardClasses, buttonClasses } = useMemo(() => {
    // cardStyle is already a CardStyleKey (validated at read and at the event),
    // so the old `as keyof typeof import(...)` cast is gone.
    const cardStyleClasses = getCardClasses(cardStyle);
    return {
      cardClasses: cardStyleClasses.card,
      buttonClasses: cardStyleClasses.button,
    };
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
  const currentTemp = curr.temp ?? 0;
  const tempC = unit === "imperial" ? ((currentTemp - 32) * 5) / 9 : currentTemp;
  // curr.wind arrives in the ACTIVE unit (weather.ts requests wind_speed_unit=mph
  // for imperial, kmh otherwise), so normalise once here. Anything that compares
  // wind against a fixed threshold needs km/h or it silently means a different
  // speed for imperial users - the same defect class as the rain threshold in
  // AlertHazardDetection.
  const windKmh = unit === "imperial" ? (curr.wind ?? 0) * 1.60934 : (curr.wind ?? 0);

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
      {/* 0. Offline / stale-data notice.
          WHY: the offline restore path is real (weather.ts returns isStale: true
          from the cache, then a neighbouring key, then the legacy key, all gated by
          MAX_OFFLINE_AGE_MS) and it works. But `isStale` was never read anywhere
          outside weather.ts, and the `offline_cached` string existed in all 14
          locale files plus i18nNamespaces.ts with no component referencing it. The
          net effect: cached data looked identical to fresh data, so a user reading
          yesterday's temperature had no way to know it was yesterday's.
          The key is already translated in all 14 locales, so nothing new is added
          to the translation layer. */}
      {w.isStale && (
        <div
          role="status"
          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[11px] font-semibold text-amber-200"
        >
          <span aria-hidden="true">📴</span>
          <span>
            {t(
              "offline_cached",
              "Offline — showing cached weather. Pull to refresh when back online.",
            )}
          </span>
        </div>
      )}

      {/* 1. Header Card: City Name & Favorite Star */}
      <WeatherHeader
        place={place}
        weather={{
          current: {
            temp: curr.temp ?? 0,
            code: curr.code,
          },
          unit,
        }}
        isFavorite={isFavorite}
        onToggleFavorite={onToggleFavorite}
        conditionLabel={conditionLabel}
      />

      {/* 2. Hero Weather Card: Conditions & Details */}
      <WeatherHero
        weather={{
          current: {
            temp: curr.temp ?? 0,
            feels: curr.feels ?? curr.temp ?? 0,
            humidity: curr.humidity,
            wind: curr.wind,
            code: curr.code,
          },
          unit,
        }}
        conditionLabel={conditionLabel}
        isRaining={isRaining}
      />

      {/* 3. Hero Atmospheric Wallpaper Card with AI Gallery tap */}
      <WeatherWallpaper
        place={place}
        weather={{
          current: {
            code: curr.code,
          },
        }}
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
      <OutfitRecommendation
        tempC={tempC}
        weatherCode={curr.code}
        isRaining={isRaining}
        windKmh={windKmh}
      />

      {/* 7. Current Metrics Grid */}
      <CurrentMetricsGrid weather={w} onOpenGuide={handleOpenGuide} />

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
            temp: w.current.temp ?? 0,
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
