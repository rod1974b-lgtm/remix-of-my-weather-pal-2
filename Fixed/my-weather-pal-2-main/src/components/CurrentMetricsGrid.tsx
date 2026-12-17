// src/components/CurrentMetricsGrid.tsx
//
// C2 (2026-12-12): every metric tile is a button that opens the Weather Guide on
// the topic that explains it.
//
// WHAT WAS WRONG BEFORE
//   Two of the six things a reader might want explained were clickable (UV and
//   Air Quality) and the click target was a bare <div> with an onClick — no
//   role, no tabindex, no keyboard access, and the only hint was a faint ℹ️.
//   Wind, Pressure, Humidity and the sky condition itself had no link at all, so
//   the guide's own Beaufort, barometric-pressure and dew-point sections were
//   unreachable from the numbers they describe.
//
//   The condition tile matters most: opening the guide on the Icons tab is how a
//   reader finds out what "WMO 61" actually means, and that path did not exist.
//
// Each tile's topic is one of the GuideTopic ids the guide actually defines
// (src/components/WeatherGuideTypes.ts). No new topic strings are invented, so a
// click can never select a tab that does not exist.

import React from "react";
import { useTranslation } from "react-i18next";
import type { CardTheme } from "@/lib/cardUtils";
import type { GuideTopic } from "./WeatherGuideTypes";
import { cn } from "@/lib/utils";

interface CurrentMetricsGridProps {
  weather: {
    current: {
      uv: number;
      aqi?: number | undefined;
      /** km/h or mph depending on the active unit — displayed as-is, labelled. */
      wind?: number | undefined;
      /** hPa. */
      pressure?: number | undefined;
      humidity?: number | undefined;
      /** WMO code, so the Icons tile can open the guide on the reader's own condition. */
      code?: number | undefined;
    };
    unit?: "metric" | "imperial";
  };
  onOpenGuide: (topic: GuideTopic) => void;
  theme: CardTheme;
}

interface Tile {
  topic: GuideTopic;
  icon: string;
  labelKey: string;
  labelFallback: string;
  value: string;
  level: string;
  /** Translation key for the action (e.g. "guide_action_uv"). Added so the
   *  aria-label is fully translated rather than concatenating a raw fallback. */
  actionKey: string;
  /** Fallback text if the actionKey is missing from the locale (should not happen). */
  actionFallback: string;
}

export function CurrentMetricsGrid({ weather, onOpenGuide, theme }: CurrentMetricsGridProps) {
  const { t } = useTranslation();
  const { current } = weather;
  const { uv, aqi, wind, pressure, humidity, code } = current;
  const speedUnit = weather.unit === "imperial" ? "mph" : "km/h";

  const tiles: Tile[] = [
    {
      topic: "uv",
      icon: "☀️",
      labelKey: "uv_index",
      labelFallback: "UV Index",
      value: String(uv),
      level:
        uv >= 8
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
      level:
        aqi !== undefined && aqi !== null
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
      level:
        wind !== undefined && wind !== null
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
      level:
        pressure !== undefined && pressure !== null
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
      level:
        humidity !== undefined && humidity !== null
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

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {tiles.map((tile) => (
        <button
          key={tile.topic}
          type="button"
          onClick={() => onOpenGuide(tile.topic)}
          aria-label={
            t(tile.labelKey, tile.labelFallback) +
            ": " +
            tile.value +
            " — " +
            t(tile.actionKey, tile.actionFallback)
          }
          className={cn(
            "flex flex-col items-start gap-1 text-left transition cursor-pointer",
            theme.metric,
            theme.rowHover,
          )}
        >
          <span
            className={cn("flex w-full items-center justify-between gap-1 text-xs", theme.muted)}
          >
            <span>
              <span aria-hidden="true">{tile.icon}</span> {t(tile.labelKey, tile.labelFallback)}
            </span>
            {/* The affordance was white/50 before and effectively invisible.
                aria-hidden because the button's own aria-label already says it. */}
            <span aria-hidden="true" className={cn("text-[10px]", theme.accent)}>
              📖
            </span>
          </span>
          <span className={cn("text-xl font-bold", theme.text)}>{tile.value}</span>
          <span className={cn("text-[10px]", theme.faint)}>{tile.level}</span>
        </button>
      ))}
    </div>
  );
}

export default CurrentMetricsGrid;
