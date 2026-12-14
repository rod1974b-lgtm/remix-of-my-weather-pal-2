// src/components/HourlyForecastStrip.tsx
//
// B4 (2026-12-12): the card shell, title, link and hour rows now come from the
// theme instead of the hardcoded `rounded-3xl p-4 bg-black/35 border
// border-white/15 backdrop-blur-md shadow-xl` this file repeated. The strip is
// also rendered directly below the severe-weather watcher now (see
// WeatherView.tsx), which is what makes the warnings sit above the 24 hours.
import React from "react";
import { useTranslation } from "react-i18next";
import type { Weather } from "@/lib/weather";
import { cardVariants, type CardTheme } from "@/lib/cardUtils";
import { cn } from "@/lib/utils";

interface HourlyForecastStripProps {
  weather: Weather;
  onOpenDetail: () => void;
  theme: CardTheme;
}

export function HourlyForecastStrip({ weather, onOpenDetail, theme }: HourlyForecastStripProps) {
  const { t } = useTranslation();
  const { hourly } = weather;

  return (
    <div className={cn("p-4", theme.card)}>
      <div className="flex items-center justify-between mb-3 px-1">
        <span className={cn("text-xs font-semibold uppercase tracking-wider", theme.label)}>
          {t("hourly_forecast", "Hourly Forecast")}
        </span>
        <button
          type="button"
          onClick={onOpenDetail}
          className={cn("text-xs underline cursor-pointer hover:text-white", theme.muted)}
        >
          {t("see_more", "24h Details →")}
        </button>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
        {hourly?.slice(0, 24).map((h, i) => {
          const hourLabel = i === 0 ? t("now", "Now") : h.time.slice(11, 16);
          return (
            <div
              key={h.time || i}
              onClick={onOpenDetail}
              className={cardVariants.hourlyItem(theme.style)}
            >
              <span className={cn("text-[11px] font-medium mb-1", theme.muted)}>{hourLabel}</span>
              {/* The old `title` said "Thunderstorm"/"Rain"/"Cloudy"/"Clear" in
                  English regardless of the app language. The emoji is aria-hidden
                  and the temperature carries the information, so a hardcoded
                  English tooltip is dropped rather than left untranslated. */}
              <span className="text-lg mb-1" aria-hidden="true">
                {h.code >= 95 ? "⚡" : h.code >= 51 ? "🌧️" : h.code >= 1 ? "⛅" : "☀️"}
              </span>
              <span className={cn("text-xs font-bold", theme.text)}>
                {Math.round(h.temp ?? 0)}°
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default HourlyForecastStrip;
