import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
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
import { useWeatherView } from "../hooks/useWeatherView.mjs";
import { CurrentConditionsCard } from "./CurrentConditionsCard.mjs";
import { WeatherWallpaper } from "./WeatherWallpaper.mjs";
import { QuickActions } from "./QuickActions.mjs";
import { HourlyForecastStrip } from "./HourlyForecastStrip.mjs";
import { OutfitRecommendation } from "./OutfitRecommendation.mjs";
import { CurrentMetricsGrid } from "./CurrentMetricsGrid.mjs";
import { DailyForecast } from "./DailyForecast.mjs";
export function WeatherView({ place, weather, loading, unit, isFavorite, onToggleFavorite, tickerAlerts, customBgUrl, wallpaperOnScreen, onOpenSettings, onAlertsDiscovered, }) {
    const { t } = useTranslation();
    const { theme, buttonClasses, conditionLabel, tempC, isRaining, windKmh, galleryOpen, setGalleryOpen, postcardOpen, setPostcardOpen, guideTopic, setGuideTopic, outfitStyle, setOutfitStyle, forecastModalTab, setForecastModalTab, forecastDetailIndex, isPaymentOpen, setIsPaymentOpen, handleOpenGuide, handleOpenHourly, handleOpenDaily, handleOpenCompare, } = useWeatherView({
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
        return (_jsxs("div", { className: "flex flex-col items-center justify-center min-h-[50vh] text-center space-y-3", children: [_jsx("div", { className: "w-10 h-10 border-3 border-white/30 border-t-white rounded-full animate-spin" }), _jsx("p", { className: "text-xs text-white/70 font-medium", children: t("loading_weather", "Retrieving weather data...") })] }));
    }
    if (!weather || !weather.current) {
        return (_jsx("div", { className: "text-center py-12 px-4 rounded-3xl bg-black/30 backdrop-blur-md border border-white/15", children: _jsx("p", { className: "text-sm font-semibold text-white/90", children: t("weather_unavailable", "Weather data is currently unavailable.") }) }));
    }
    const w = weather;
    const curr = w.current;
    return (_jsxs("div", { className: "space-y-4", children: [w.isStale && (_jsxs("div", { role: "status", className: "flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[11px] font-semibold text-amber-200", children: [_jsx("span", { "aria-hidden": "true", children: "\uD83D\uDCF4" }), _jsx("span", { children: t("offline_cached", "Offline — showing cached weather. Pull to refresh when back online.") })] })), _jsx(CurrentConditionsCard, { place: place, weather: {
                    current: {
                        temp: weather.current.temp ?? 0,
                        feels: weather.current.feels ?? weather.current.temp ?? 0,
                        humidity: weather.current.humidity ?? 0,
                        wind: weather.current.wind,
                        code: weather.current.code,
                    },
                    unit,
                }, isFavorite: isFavorite, onToggleFavorite: onToggleFavorite, conditionLabel: conditionLabel, theme: theme }), _jsx(WeatherWallpaper, { place: place, weather: weather, conditionLabel: conditionLabel, customBgUrl: customBgUrl, onOpenGallery: () => setGalleryOpen(true), cardStyle: theme.style, wallpaperOnScreen: wallpaperOnScreen ?? true }), _jsx(QuickActions, { onOpenGallery: () => setGalleryOpen(true), onOpenPostcard: () => setPostcardOpen(true), onOpenCompare: handleOpenCompare, onOpenGuide: handleOpenGuide, onOpenSettings: onOpenSettings || (() => { }), buttonClasses: buttonClasses }), _jsx(ErrorBoundary, { section: "Weather Alert Watcher", children: _jsx(WeatherAlertWatcher, { weather: weather, unit: unit, activeAlerts: tickerAlerts ?? [], cityName: place.name, cardStyle: theme.style }) }), _jsx(HourlyForecastStrip, { weather: weather, onOpenDetail: handleOpenHourly, theme: theme }), _jsx(OutfitRecommendation, { tempC: tempC, weatherCode: weather.current.code, isRaining: isRaining, windKmh: windKmh, theme: theme, outfitStyle: outfitStyle, onOutfitStyleChange: setOutfitStyle }), _jsx(CurrentMetricsGrid, { weather: {
                    current: {
                        uv: weather.current.uv,
                        aqi: weather.current.aqi,
                        wind: weather.current.wind,
                        pressure: weather.current.pressure ?? 0,
                        humidity: weather.current.humidity ?? 0,
                        code: weather.current.code,
                    },
                    unit,
                }, onOpenGuide: handleOpenGuide, theme: theme }), _jsx(DailyForecast, { weather: weather, onOpenDetail: handleOpenDaily, theme: theme }), _jsx(ErrorBoundary, { section: "Weather Radar", children: _jsx(WeatherRadar, { weather: weather, lat: place.lat, lon: place.lon, cityName: place.name, unit: unit, theme: theme }) }), _jsx(ErrorBoundary, { section: "Astronomy Tracker", children: _jsx(AstronomyTracker, { weather: weather, onOpenGuide: () => handleOpenGuide("astronomy"), theme: theme }) }), _jsx(ErrorBoundary, { section: "Outdoor Activity Planner", children: weather && _jsx(OutdoorActivityPlanner, { weather: weather, unit: unit, theme: theme }) }), galleryOpen && (_jsx(AiGalleryModal, { isOpen: galleryOpen, onClose: () => setGalleryOpen(false), cityName: place.name, currentWeather: {
                    temp: weather.current.temp ?? undefined,
                    weatherCode: weather.current.code,
                    description: conditionLabel,
                    windSpeed: weather.current.wind,
                    humidity: weather.current.humidity,
                }, currentPlace: place, onOpenPaymentModal: () => setIsPaymentOpen(true) })), postcardOpen && (_jsx(WeatherPostcardModal, { isOpen: postcardOpen, onClose: () => setPostcardOpen(false), weather: weather, unit: unit, backgroundUrl: customBgUrl ||
                    (place?.name?.toLowerCase().includes("ratchaburi")
                        ? "/backgrounds/vibrant/ratchaburi_haze.jpg"
                        : "/backgrounds/vibrant/bangkok_sunny.jpg") })), guideTopic && (_jsx(WeatherGuideModal, { isOpen: true, onClose: () => setGuideTopic(null), initialTopic: guideTopic, selectedWeatherCode: weather.current.code })), forecastModalTab && (_jsx(ForecastDetailModal, { isOpen: !!forecastModalTab, onClose: () => setForecastModalTab(null), weather: weather, unit: unit, type: forecastModalTab, 
                // The modal has supported this since it was written but no caller ever
                // passed it, so a tap on "3 PM" opened on "Now". Left uncontrolled on
                // purpose: the modal owns its own stepper state, and because it is
                // mounted only while a tab is open, its useState(initialIndex) is fresh
                // on every open — no stale index can carry over from the last visit.
                initialIndex: forecastDetailIndex })), isPaymentOpen && (_jsx(PaymentModal, { tierId: "medium_root_beer_tier", onClose: () => setIsPaymentOpen(false) }))] }));
}
export default WeatherView;
