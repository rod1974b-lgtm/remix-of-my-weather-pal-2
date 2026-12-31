// src/components/WeatherView.tsx
import React, { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { type Weather, type Place, type WeatherUnit } from "@/lib/weather";
import { OutdoorActivityPlanner } from "./OutdoorActivityPlanner";
import { WeatherRadar } from "./WeatherRadar";
import { AstronomyTracker } from "./AstronomyTracker";
import { WeatherAlertWatcher } from "./WeatherAlertWatcher";
import { ErrorBoundary } from "./ErrorBoundary";
import { importWithRecovery } from "@/lib/chunkLoadRecovery";
import { useWeatherView } from "@/hooks/useWeatherView";

import { CurrentConditionsCard } from "./CurrentConditionsCard";
import { WeatherWallpaper } from "./WeatherWallpaper";
import { QuickActions } from "./QuickActions";
import { HourlyForecastStrip } from "./HourlyForecastStrip";
import { DailySummaryCard } from "./DailySummaryCard";
import { CurrentMetricsGrid } from "./CurrentMetricsGrid";
import { DailyForecast } from "./DailyForecast";

// 2026-12-26: modal lazy-loading. The five modal components and their whole
// import graphs (gallery, guide sections, payment, postcard, forecast detail)
// are separate chunks now, so the initial page load no longer pays for UI the
// user only reaches after opening a modal. Each wrapper resolves to the
// module's DEFAULT export; ForecastDetailModal has no default export, so its
// wrapper adapts the named export. ModalLoadingFallback is trivially small
// and stays in the main bundle.
import ModalLoadingFallback from "./ModalLoadingFallback";

// 2026-12-29: each loader is wrapped in importWithRecovery(). When one of these chunks
// cannot be fetched — the reported symptom was a 404 on ForecastDetailModal-<hash>.js
// followed by "Failed to fetch dynamically imported module" — the old code handed the
// rejection straight to React, and the user got the "Something went wrong" error card
// with no modal and no hint. The wrapper drops the cached shell and retries once (which
// covers the mid-load-abort case, where the file is on the host and only the request
// died), and reloads at most once per cooldown if that fails too (which covers a
// genuinely superseded shell). See src/lib/chunkLoadRecovery.ts.
const AiGalleryModalLazy = lazy(() =>
  importWithRecovery(() => import("./AiGalleryModal"), "AiGalleryModal"),
);
const WeatherGuideModalLazy = lazy(() =>
  importWithRecovery(() => import("./WeatherGuideModal"), "WeatherGuideModal"),
);
const PaymentModalLazy = lazy(() =>
  importWithRecovery(() => import("./PaymentModal"), "PaymentModal"),
);
const WeatherPostcardModalLazy = lazy(() =>
  importWithRecovery(() => import("./WeatherPostcardModal"), "WeatherPostcardModal"),
);
const ForecastDetailModalLazy = lazy(() =>
  importWithRecovery(
    () => import("./ForecastDetailModal").then((m) => ({ default: m.ForecastDetailModal })),
    "ForecastDetailModal",
  ),
);

export interface TickerAlertItem {
  id: string;
  headline: string;
  severity?: "info" | "warning" | "severe";
  metricValue?: string;
  source?: string;
  tagKey?: string;
  details?: string;
  area?: string;
  /**
   * Authority headline in a specific language. The TMD server function localises
   * each warning into every shipped language (plus the original Thai + English).
   * `headlines` is the full per-locale map, `headlineEn`/`headlineTh` the two
   * most-used. Without these the ticker item only carried the English
   * `headline`, so `resolveAlertHeadline()` had no per-locale value to pick and
   * always fell back to English — that is why a Thai reader saw an English
   * advisory.
   */
  headlineEn?: string;
  headlineTh?: string;
  headlines?: Record<string, string>;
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
  /**
   * Item 4 (2026-12-21): whether the applied wallpaper is actually painting the
   * screen (true only while Sky Background is "auto"). Computed by
   * wallpaperBackdropVisible() in src/routes/index.tsx, which owns the sky
   * preference. Passed down rather than read inside the card so the app has ONE
   * decision — before this, the gradient and the JSX layer each had their own
   * copy of the rule and the card had none at all.
   * Optional so a caller with no sky preference still renders the card.
   */
  wallpaperOnScreen?: boolean;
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
  wallpaperOnScreen,
  onOpenSettings,
  onAlertsDiscovered,
}: WeatherViewProps) {
  const { t } = useTranslation();

  const {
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
    outfitStyle,
    setOutfitStyle,
    forecastModalTab,
    setForecastModalTab,
    forecastDetailIndex,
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
      {/* 1. Current Conditions: city + favourite + icon + temp + condition,
          divider, 3-up strip (Feels like / Humidity / Wind) — replaces
          WeatherHeader + WeatherHero as a single card (B1). */}
      <CurrentConditionsCard
        place={place}
        weather={{
          current: {
            temp: weather.current.temp ?? 0,
            feels: weather.current.feels ?? weather.current.temp ?? 0,
            humidity: weather.current.humidity ?? 0,
            wind: weather.current.wind,
            code: weather.current.code,
            // Haze inputs: the same visibility/AQI the "Hazy" label below is
            // computed from (conditionLabel in useWeatherView), so the icon
            // and the word always agree.
            vis: weather.current.vis,
            aqi: weather.current.aqi,
          },
          unit,
        }}
        isFavorite={isFavorite}
        onToggleFavorite={onToggleFavorite}
        conditionLabel={conditionLabel}
        theme={theme}
      />

      {/* 2. Hero wallpaper strip with AI Gallery tap (B2: controls above image;
          item 4 2026-12-21: full-bleed, viewport-sized preview, Remove).
          `?? true` because exactOptionalPropertyTypes is on: an absent
          wallpaperOnScreen must not be handed to the card as `undefined`, and a
          host that has no sky preference should not make the card claim the
          wallpaper is hidden. */}
      <WeatherWallpaper
        place={place}
        weather={weather}
        conditionLabel={conditionLabel}
        customBgUrl={customBgUrl}
        onOpenGallery={() => setGalleryOpen(true)}
        cardStyle={theme.style}
        wallpaperOnScreen={wallpaperOnScreen ?? true}
      />

      {/* 3. Quick Action Buttons: 2 Lines (3 buttons top, 2 buttons bottom) */}
      <QuickActions
        onOpenGallery={() => setGalleryOpen(true)}
        onOpenPostcard={() => setPostcardOpen(true)}
        onOpenCompare={handleOpenCompare}
        onOpenGuide={handleOpenGuide}
        onOpenSettings={onOpenSettings || (() => {})}
        buttonClasses={buttonClasses}
      />

      {/* 4. Severe Weather Alert Watcher — now ABOVE the 24-hour hourly strip (B3). */}
      <ErrorBoundary section="Weather Alert Watcher">
        <WeatherAlertWatcher
          weather={weather}
          unit={unit}
          activeAlerts={tickerAlerts ?? []}
          cityName={place.name}
          cardStyle={theme.style}
        />
      </ErrorBoundary>

      {/* 5. 24-Hour Hourly Forecast Strip */}
      <HourlyForecastStrip weather={weather} onOpenDetail={handleOpenHourly} theme={theme} />

      {/* 6. Daily Summary & What to Wear (2026-12-31): opener + Today & Tomorrow
          + Looking Ahead + per-period wear. The What to Wear tabs (Casual /
          Business / Outdoor) that used to live in OutfitRecommendation folded in
          here — the standalone card was a duplicate of this section. */}
      <DailySummaryCard
        weather={weather}
        theme={theme}
        outfitStyle={outfitStyle}
        onOutfitStyleChange={setOutfitStyle}
      />

      {/* 7. Current Metrics Grid (C2: every tile opens the guide on its own topic). */}
      <CurrentMetricsGrid
        weather={{
          current: {
            uv: weather.current.uv,
            aqi: weather.current.aqi,
            wind: weather.current.wind,
            pressure: weather.current.pressure ?? 0,
            humidity: weather.current.humidity ?? 0,
            code: weather.current.code,
          },
          unit,
        }}
        onOpenGuide={handleOpenGuide}
        theme={theme}
      />

      {/* 8. 7-Day Forecast */}
      <DailyForecast weather={weather} onOpenDetail={handleOpenDaily} theme={theme} />

      {/* 9. Interactive Rain Radar.
          THE 6-HOUR OUTLOOK IS WIRED HERE. WeatherRadar has carried a "Future Rain
          Timeline (Next 6 Hours)" block since it existed, but this call site never
          passed `weather` — only lat/lon/cityName — so `weather?.hourly` inside the
          component was always undefined and the whole block rendered nothing, in
          every language, on every screen. Passing the forecast (and the unit, since
          Open-Meteo answers amounts in the requested unit) is what makes it appear. */}
      <ErrorBoundary section="Weather Radar">
        <WeatherRadar
          weather={weather}
          lat={place.lat}
          lon={place.lon}
          cityName={place.name}
          unit={unit}
          theme={theme}
        />
      </ErrorBoundary>

      {/* 10. Astronomy Tracker. C2: AstronomyTracker has rendered a "📖 Trajectory
          Guide ↗" button since it existed, but only ever showed it when an
          onOpenGuide prop was passed — and nothing ever passed one, so the guide
          link was invisible. It now opens the Sun & Moon topic. */}
      <ErrorBoundary section="Astronomy Tracker">
        <AstronomyTracker
          weather={weather}
          onOpenGuide={() => handleOpenGuide("astronomy")}
          theme={theme}
        />
      </ErrorBoundary>

      {/* 11. Outdoor Activity Planner */}
      <ErrorBoundary section="Outdoor Activity Planner">
        {weather && <OutdoorActivityPlanner weather={weather} unit={unit} theme={theme} />}
      </ErrorBoundary>

      {/* Modals — lazy chunks, shared Suspense boundary (2026-12-26) */}
      <Suspense fallback={<ModalLoadingFallback />}>
        {galleryOpen && (
          <AiGalleryModalLazy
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
          <WeatherPostcardModalLazy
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
          <WeatherGuideModalLazy
            isOpen={true}
            onClose={() => setGuideTopic(null)}
            initialTopic={guideTopic}
            selectedWeatherCode={weather.current.code}
          />
        )}

        {forecastModalTab && (
          <ForecastDetailModalLazy
            isOpen={!!forecastModalTab}
            onClose={() => setForecastModalTab(null)}
            weather={weather}
            unit={unit}
            type={forecastModalTab}
            // The modal has supported this since it was written but no caller ever
            // passed it, so a tap on "3 PM" opened on "Now". Left uncontrolled on
            // purpose: the modal owns its own stepper state, and because it is
            // mounted only while a tab is open, its useState(initialIndex) is fresh
            // on every open — no stale index can carry over from the last visit.
            initialIndex={forecastDetailIndex}
          />
        )}

        {isPaymentOpen && (
          <PaymentModalLazy
            tierId="medium_root_beer_tier"
            onClose={() => setIsPaymentOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}

export default WeatherView;
