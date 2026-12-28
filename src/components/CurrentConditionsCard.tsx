// src/components/CurrentConditionsCard.tsx
//
// B1 (2026-12-12): the current-weather card. This replaces WeatherHeader.tsx
// and WeatherHero.tsx, which were two separate cards stacked one under the
// other with a 16px gap: the first held city + favourite + icon + temperature
// + condition, the second held the condition chip again + "feels like" +
// humidity + wind. Two borders, two shadows, and the condition label printed
// twice on the same screen.
//
// Layout on a phone (~400px wide):
//   row 1  city name + favourite star, country underneath   |   icon + temperature
//   divider
//   row 2  Feels like  •  Humidity  •  Wind      (3 equal columns)
//
// The condition chip sits under the temperature instead of repeating.
// Everything is rendered with the theme from useWeatherView, so the card follows
// the AppMenu "Card Style" picker (B4) instead of the hardcoded
// `bg-black/35 border border-white/15` its two predecessors each repeated.

import React from "react";
import { useTranslation } from "react-i18next";
import type { Place, WeatherUnit } from "@/lib/weather";
import { WeatherIcon } from "@/lib/weatherIcons";
import type { CardTheme } from "@/lib/cardUtils";
import { cn } from "@/lib/utils";
import { isHazyCondition } from "@/lib/weatherIconHelpers";

interface CurrentConditionsCardProps {
  place: Place;
  weather: {
    current: {
      temp: number;
      feels: number;
      humidity: number;
      wind: number;
      code: number;
      /** Visibility in km; null = missing data (same shape as Weather.current.vis). */
      vis?: number | null;
      /** Current US AQI (absent when the API had none). */
      aqi?: number | undefined;
    };
    unit: WeatherUnit;
  };
  isFavorite: boolean;
  onToggleFavorite: () => void;
  conditionLabel: string;
  theme: CardTheme;
}

/** One of the three columns under the divider. */
function DetailCell({
  icon,
  label,
  value,
  theme,
}: {
  icon: string;
  label: string;
  value: string;
  theme: CardTheme;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 text-center">
      <span className={cn("text-[10px] font-medium uppercase tracking-wider", theme.faint)}>
        <span aria-hidden="true">{icon}</span> {label}
      </span>
      <span className={cn("text-sm font-bold", theme.text)}>{value}</span>
    </div>
  );
}

export function CurrentConditionsCard({
  place,
  weather,
  isFavorite,
  onToggleFavorite,
  conditionLabel,
  theme,
}: CurrentConditionsCardProps) {
  const { t } = useTranslation();
  const { current, unit } = weather;
  const tempUnit = unit === "metric" ? "C" : "F";
  const speedUnit = unit === "metric" ? "km/h" : "mph";

  // `feels` can be null in the payload; the caller passes temp as the fallback.
  const feelsValue = current.feels ?? current.temp;

  return (
    <section
      aria-label={t("current_conditions_aria", "Current conditions for {city}", {
        city: place.name,
      })}
      className={cn("p-4", theme.card)}
    >
      {/* Row 1 — city, favourite, icon, temperature, condition */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1
              className={cn(
                "text-2xl font-bold tracking-tight truncate max-w-[150px] sm:max-w-none",
                theme.text,
              )}
            >
              {place.name}
            </h1>
            <button
              type="button"
              onClick={onToggleFavorite}
              className="touch-tiny text-lg hover:scale-125 transition-transform active:scale-95 cursor-pointer shrink-0"
              aria-label={
                isFavorite ? t("unfavorite", "Remove favorite") : t("favorite", "Add favorite")
              }
            >
              {isFavorite ? "⭐" : "☆"}
            </button>
          </div>
          {place.country ? (
            <p className={cn("text-xs truncate max-w-[150px] sm:max-w-none", theme.muted)}>
              {place.country}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* The haze flag is the SAME rule that describe() uses for the "Hazy"
              label shown on this very card, so icon and word can't drift apart:
              clear/partly-cloudy codes under poor visibility or AQI. */}
          <WeatherIcon
            code={current.code}
            isHaze={isHazyCondition(current.code, current.vis, current.aqi)}
            className="w-12 h-12"
          />
          <div className="text-right">
            <div className={cn("text-3xl font-extrabold tracking-tight", theme.text)}>
              {Math.round(current.temp)}°{tempUnit}
            </div>
            <span
              className={cn(
                "inline-block mt-1 px-2.5 py-1 rounded-full text-[11px] font-semibold",
                theme.chip,
              )}
            >
              {conditionLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className={cn("my-3 border-t", theme.divider)} role="presentation" />

      {/* Row 2 — Feels like / Humidity / Wind */}
      <div className="grid grid-cols-3 gap-2">
        <DetailCell
          icon="🌡️"
          label={t("feels_like", "Feels like")}
          value={`${Math.round(feelsValue)}°${tempUnit}`}
          theme={theme}
        />
        <DetailCell
          icon="💧"
          label={t("humidity", "Humidity")}
          value={`${current.humidity}%`}
          theme={theme}
        />
        <DetailCell
          icon="💨"
          label={t("wind", "Wind")}
          value={`${current.wind} ${speedUnit}`}
          theme={theme}
        />
      </div>
    </section>
  );
}

export default CurrentConditionsCard;
