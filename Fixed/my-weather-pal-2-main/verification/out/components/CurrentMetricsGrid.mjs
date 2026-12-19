import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { cn } from "../lib/utils.mjs";
export function CurrentMetricsGrid({ weather, onOpenGuide, theme }) {
    const { t } = useTranslation();
    const { current } = weather;
    const { uv, aqi, wind, pressure, humidity, code } = current;
    const speedUnit = weather.unit === "imperial" ? "mph" : "km/h";
    const tiles = [
        {
            topic: "uv",
            icon: "☀️",
            labelKey: "uv_index",
            labelFallback: "UV Index",
            value: String(uv),
            level: uv >= 8
                ? t("very_high", "Very High")
                : uv >= 6
                    ? t("high", "High")
                    : uv >= 3
                        ? t("moderate", "Moderate")
                        : t("low", "Low"),
            actionKey: "guide_action_uv",
            actionFallback: "Open the guide: UV Index scale and protection",
        },
        {
            topic: "aqi",
            icon: "🍃",
            labelKey: "air_quality",
            labelFallback: "Air Quality",
            value: aqi !== undefined && aqi !== null ? String(aqi) : "—",
            level: aqi !== undefined && aqi !== null
                ? aqi <= 50
                    ? t("good", "Good")
                    : aqi <= 100
                        ? t("moderate", "Moderate")
                        : t("unhealthy", "Unhealthy")
                : t("unavailable", "N/A"),
            actionKey: "guide_action_aqi",
            actionFallback: "Open the guide: air quality and PM2.5",
        },
        {
            topic: "icons",
            icon: "🌤️",
            labelKey: "sky_condition",
            labelFallback: "Condition",
            value: code !== undefined && code !== null ? `WMO ${code}` : "—",
            level: t("view_weather_explanation", "What this code means"),
            actionKey: "guide_action_icons",
            actionFallback: "Open the guide: weather icons and WMO codes",
        },
        {
            topic: "wind",
            icon: "💨",
            labelKey: "wind_speed",
            labelFallback: "Wind",
            value: wind !== undefined && wind !== null ? `${Math.round(wind)} ${speedUnit}` : "—",
            level: wind !== undefined && wind !== null
                ? wind >= 40
                    ? t("very_high", "Very High")
                    : wind >= 20
                        ? t("high", "High")
                        : t("moderate", "Moderate")
                : t("unavailable", "N/A"),
            actionKey: "guide_action_wind",
            actionFallback: "Open the guide: wind speed and the Beaufort scale",
        },
        {
            topic: "pressure",
            icon: "🧭",
            labelKey: "pressure",
            labelFallback: "Pressure",
            value: pressure !== undefined && pressure !== null ? `${Math.round(pressure)} hPa` : "—",
            level: pressure !== undefined && pressure !== null
                ? pressure >= 1020
                    ? t("high", "High")
                    : pressure <= 1000
                        ? t("low", "Low")
                        : t("moderate", "Moderate")
                : t("unavailable", "N/A"),
            actionKey: "guide_action_pressure",
            actionFallback: "Open the guide: barometric pressure and weather trends",
        },
        {
            topic: "humidity",
            icon: "💧",
            labelKey: "humidity",
            labelFallback: "Humidity",
            value: humidity !== undefined && humidity !== null ? `${Math.round(humidity)}%` : "—",
            level: humidity !== undefined && humidity !== null
                ? humidity >= 80
                    ? t("very_high", "Very High")
                    : humidity >= 50
                        ? t("moderate", "Moderate")
                        : t("low", "Low")
                : t("unavailable", "N/A"),
            actionKey: "guide_action_humidity",
            actionFallback: "Open the guide: humidity and dew point",
        },
    ];
    return (_jsx("div", { className: "grid grid-cols-2 gap-3 sm:grid-cols-3", children: tiles.map((tile) => (_jsxs("button", { type: "button", onClick: () => onOpenGuide(tile.topic), "aria-label": t(tile.labelKey, tile.labelFallback) +
                ": " +
                tile.value +
                " — " +
                t(tile.actionKey, tile.actionFallback), className: cn("flex flex-col items-start gap-1 text-left transition cursor-pointer", theme.metric, theme.rowHover), children: [_jsxs("span", { className: cn("flex w-full items-center justify-between gap-1 text-xs", theme.muted), children: [_jsxs("span", { children: [_jsx("span", { "aria-hidden": "true", children: tile.icon }), " ", t(tile.labelKey, tile.labelFallback)] }), _jsx("span", { "aria-hidden": "true", className: cn("text-[10px]", theme.accent), children: "\uD83D\uDCD6" })] }), _jsx("span", { className: cn("text-xl font-bold", theme.text), children: tile.value }), _jsx("span", { className: cn("text-[10px]", theme.faint), children: tile.level })] }, tile.topic))) }));
}
export default CurrentMetricsGrid;
