// src/components/WeatherView.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { type Weather, type Place, type WeatherUnit } from "@/lib/weather";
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
import { useWeatherView } from "@/hooks/useWeatherView";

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

  const {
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
  } = useWeatherView({
    place,
    weather,
    loading,
    unit,
    isFavorite,
    onToggleFavorite,
    ...(tickerAlerts !== undefined ? { tickerAlerts } : {}),
    ...(customBgUrl !== undefined ? { customBgUrl } : {}),
    ...(onOpenSettings !== undefined ? { onOpenSettings } : {}),
    ...(onAlertsDiscovered !== undefined ? { onAlertsDiscovered } : {}),
  });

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
  return (
    <div className="space-y-4">
      {/* 0. Offline / stale-data notice */}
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
          current: { temp: weather.current.temp ?? 0, code: weather.current.code },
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
            temp: weather.current.temp ?? 0,
            feels: weather.current.feels ?? weather.current.temp ?? 0,
            humidity: weather.current.humidity,
            wind: weather.current.wind,
            code: weather.current.code,
          },
          unit,
        }}
        conditionLabel={conditionLabel}
        isRaining={isRaining}
      />

      {/* 3. Hero Atmospheric Wallpaper Card with AI Gallery tap */}
      <WeatherWallpaper
        place={place}
        weather={weather}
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
      <HourlyForecastStrip weather={weather} onOpenDetail={handleOpenHourly} />

      {/* 6. What to Wear Recommendation Section */}
      <OutfitRecommendation
        tempC={tempC}
        weatherCode={weather.current.code}
        isRaining={isRaining}
        windKmh={windKmh}
      />

      {/* 7. Current Metrics Grid */}
      <CurrentMetricsGrid
        weather={weather as { current: { uv: number; aqi?: number | undefined } }}
        onOpenGuide={handleOpenGuide}
      />

      {/* 8. 7-Day Forecast */}
      <DailyForecast weather={weather} onOpenDetail={handleOpenDaily} />

      {/* 9. Interactive Rain Radar */}
      <ErrorBoundary section="Weather Radar">
        <WeatherRadar lat={place.lat} lon={place.lon} cityName={place.name} />
      </ErrorBoundary>

      {/* 10. Astronomy Tracker */}
      <ErrorBoundary section="Astronomy Tracker">
        <AstronomyTracker weather={weather} />
      </ErrorBoundary>

      {/* 11. Outdoor Activity Planner */}
      <ErrorBoundary section="Outdoor Activity Planner">
        {weather && <OutdoorActivityPlanner weather={weather} unit={unit} />}
      </ErrorBoundary>

      {/* 12. Severe Weather Alert Watcher */}
      <ErrorBoundary section="Weather Alert Watcher">
        <WeatherAlertWatcher weather={weather} unit={unit} activeAlerts={tickerAlerts ?? []} />
      </ErrorBoundary>

      {/* Modals */}
      {galleryOpen && (
        <AiGalleryModal
          isOpen={galleryOpen}
          onClose={() => setGalleryOpen(false)}
          cityName={place.name}
          currentWeather={{
            temp: weather.current.temp ?? undefined,
            weatherCode: weather.current.code,
            description: conditionLabel,
            windSpeed: weather.current.wind,
            humidity: weather.current.humidity,
          }}
          currentPlace={place}
          onOpenPaymentModal={() => setIsPaymentOpen(true)}
        />
      )}

      {postcardOpen && (
        <WeatherPostcardModal
          isOpen={postcardOpen}
          onClose={() => setPostcardOpen(false)}
          weather={weather}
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
          initialTopic={guideTopic as GuideTopic}
          selectedWeatherCode={weather.current.code}
        />
      )}

      {forecastModalTab && (
        <ForecastDetailModal
          isOpen={!!forecastModalTab}
          onClose={() => setForecastModalTab(null)}
          weather={weather}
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
