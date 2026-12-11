import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/WeatherView.tsx
import { useState, useMemo, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { describe } from "../lib/weather.mjs";
import { OutdoorActivityPlanner } from "./OutdoorActivityPlanner.mjs";
import { WeatherPostcardModal } from "./WeatherPostcardModal.mjs";
import { WeatherGuideModal } from "./WeatherGuideModal.mjs";
import { ForecastDetailModal } from "./ForecastDetailModal.mjs";
import { AiGalleryModal } from "./AiGalleryModal.mjs";
import { PaymentModal } from "./PaymentModal.mjs";
import { WeatherRadar } from "./WeatherRadar.mjs";
import { AstronomyTracker } from "./AstronomyTracker.mjs";
import { WeatherAlertWatcher } from "./WeatherAlertWatcher.mjs";
import { ErrorBoundary } from "./ErrorBoundary.mjs";
import { getTmdAlertsFn } from "../lib/tmdAlerts.functions.mjs";
import { WeatherHeader } from "./WeatherHeader.mjs";
import { WeatherHero } from "./WeatherHero.mjs";
import { WeatherWallpaper } from "./WeatherWallpaper.mjs";
import { QuickActions } from "./QuickActions.mjs";
import { HourlyForecastStrip } from "./HourlyForecastStrip.mjs";
import { OutfitRecommendation } from "./OutfitRecommendation.mjs";
import { CurrentMetricsGrid } from "./CurrentMetricsGrid.mjs";
import { DailyForecast } from "./DailyForecast.mjs";
import {
  CARD_STYLE_KEY,
  getCardClasses,
  isCardStyleKey,
  readCardStyle,
} from "../lib/cardUtils.mjs";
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
}) {
  const { t } = useTranslation();
  // Card Appearance state synced from AppMenu.
  // Same key, same validator as AppMenu (lib/cardUtils.readCardStyle) so the two
  // components can never disagree about what a stored style means. The event
  // listener validates too: a CustomEvent dispatched by any other script on the
  // page is not trusted input.
  const [cardStyle, setCardStyle] = useState(() =>
    readCardStyle(CARD_STYLE_KEY, "WeatherView:cardStyle"),
  );
  useEffect(() => {
    const handleCardStyleChange = (e) => {
      const customEvent = e;
      if (isCardStyleKey(customEvent.detail)) {
        setCardStyle(customEvent.detail);
      }
    };
    window.addEventListener("weather:card-style-change", handleCardStyleChange);
    return () => {
      window.removeEventListener("weather:card-style-change", handleCardStyleChange);
    };
  }, []);
  // Fetch TMD alerts periodically and pass to parent via onAlertsDiscovered
  const fetchTmdAlerts = useCallback(async () => {
    if (!onAlertsDiscovered) return;
    try {
      const alerts = await getTmdAlertsFn();
      if (alerts.length > 0) {
        const tickerItems = alerts.map((a) => ({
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
  const [guideTopic, setGuideTopic] = useState(null);
  const [forecastModalTab, setForecastModalTab] = useState(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  if (loading) {
    return _jsxs("div", {
      className: "flex flex-col items-center justify-center min-h-[50vh] text-center space-y-3",
      children: [
        _jsx("div", {
          className: "w-10 h-10 border-3 border-white/30 border-t-white rounded-full animate-spin",
        }),
        _jsx("p", {
          className: "text-xs text-white/70 font-medium",
          children: t("loading_weather", "Retrieving weather data..."),
        }),
      ],
    });
  }
  if (!weather || !weather.current) {
    return _jsx("div", {
      className:
        "text-center py-12 px-4 rounded-3xl bg-black/30 backdrop-blur-md border border-white/15",
      children: _jsx("p", {
        className: "text-sm font-semibold text-white/90",
        children: t("weather_unavailable", "Weather data is currently unavailable."),
      }),
    });
  }
  const w = weather;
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
  const handleOpenGuide = (topic) => {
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
  return _jsxs("div", {
    className: "space-y-4",
    children: [
      w.isStale &&
        _jsxs("div", {
          role: "status",
          className:
            "flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[11px] font-semibold text-amber-200",
          children: [
            _jsx("span", { "aria-hidden": "true", children: "\uD83D\uDCF4" }),
            _jsx("span", {
              children: t(
                "offline_cached",
                "Offline — showing cached weather. Pull to refresh when back online.",
              ),
            }),
          ],
        }),
      _jsx(WeatherHeader, {
        place: place,
        weather: {
          current: {
            temp: curr.temp ?? 0,
            code: curr.code,
          },
          unit,
        },
        isFavorite: isFavorite,
        onToggleFavorite: onToggleFavorite,
        conditionLabel: conditionLabel,
      }),
      _jsx(WeatherHero, {
        weather: {
          current: {
            temp: curr.temp ?? 0,
            feels: curr.feels ?? curr.temp ?? 0,
            humidity: curr.humidity,
            wind: curr.wind,
            code: curr.code,
          },
          unit,
        },
        conditionLabel: conditionLabel,
        isRaining: isRaining,
      }),
      _jsx(WeatherWallpaper, {
        place: place,
        weather: {
          current: {
            code: curr.code,
          },
        },
        conditionLabel: conditionLabel,
        customBgUrl: customBgUrl,
        onOpenGallery: () => setGalleryOpen(true),
      }),
      _jsx(QuickActions, {
        onOpenGallery: () => setGalleryOpen(true),
        onOpenPostcard: () => setPostcardOpen(true),
        onOpenCompare: handleOpenCompare,
        onOpenGuide: handleOpenGuide,
        onOpenSettings: onOpenSettings || (() => {}),
        buttonClasses: buttonClasses,
      }),
      _jsx(HourlyForecastStrip, { weather: w, onOpenDetail: handleOpenHourly }),
      _jsx(OutfitRecommendation, {
        tempC: tempC,
        weatherCode: curr.code,
        isRaining: isRaining,
        windKmh: windKmh,
      }),
      _jsx(CurrentMetricsGrid, { weather: w, onOpenGuide: handleOpenGuide }),
      _jsx(DailyForecast, { weather: w, onOpenDetail: handleOpenDaily }),
      _jsx(ErrorBoundary, {
        section: "Weather Radar",
        children: _jsx(WeatherRadar, { lat: place.lat, lon: place.lon, cityName: place.name }),
      }),
      _jsx(ErrorBoundary, {
        section: "Astronomy Tracker",
        children: _jsx(AstronomyTracker, { weather: w }),
      }),
      _jsx(ErrorBoundary, {
        section: "Outdoor Activity Planner",
        children: w && _jsx(OutdoorActivityPlanner, { weather: w, unit: unit }),
      }),
      _jsx(ErrorBoundary, {
        section: "Weather Alert Watcher",
        children: _jsx(WeatherAlertWatcher, {
          weather: w,
          unit: unit,
          activeAlerts: tickerAlerts ?? [],
        }),
      }),
      galleryOpen &&
        _jsx(AiGalleryModal, {
          isOpen: galleryOpen,
          onClose: () => setGalleryOpen(false),
          cityName: place.name,
          currentWeather: {
            temp: w.current.temp ?? 0,
            weatherCode: w.current.code,
            description: describe(w.current.code, t).label,
            windSpeed: w.current.wind,
            humidity: w.current.humidity,
          },
          currentPlace: place,
          onOpenPaymentModal: () => setIsPaymentOpen(true),
        }),
      postcardOpen &&
        _jsx(WeatherPostcardModal, {
          isOpen: postcardOpen,
          onClose: () => setPostcardOpen(false),
          weather: w,
          unit: unit,
          backgroundUrl:
            customBgUrl ||
            (place?.name?.toLowerCase().includes("ratchaburi")
              ? "/backgrounds/vibrant/ratchaburi_haze.jpg"
              : "/backgrounds/vibrant/bangkok_sunny.jpg"),
        }),
      guideTopic &&
        _jsx(WeatherGuideModal, {
          isOpen: true,
          onClose: () => setGuideTopic(null),
          initialTopic: guideTopic,
          selectedWeatherCode: curr.code,
        }),
      forecastModalTab &&
        _jsx(ForecastDetailModal, {
          isOpen: !!forecastModalTab,
          onClose: () => setForecastModalTab(null),
          weather: w,
          unit: unit,
          type: forecastModalTab,
        }),
      isPaymentOpen &&
        _jsx(PaymentModal, {
          tierId: "medium_root_beer_tier",
          onClose: () => setIsPaymentOpen(false),
        }),
    ],
  });
}
export default WeatherView;
