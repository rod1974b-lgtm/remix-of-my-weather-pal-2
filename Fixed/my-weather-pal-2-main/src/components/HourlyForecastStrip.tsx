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
  /**
   * Opens the forecast detail modal. `index` is the position in the hourly list
   * the user tapped (0 = "Now"); the "24h Details →" link passes nothing, which
   * means "start at the beginning". Kept optional rather than 0 so the link and
   * a tap on tile 0 stay distinguishable in logs, and so the call sites read the
   * same way they always did.
   */
  onOpenDetail: (index?: number) => void;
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
        {/* Called with no argument on purpose: passing the DOM event through would
            hand a MouseEvent to a parameter typed as a number. */}
        <button
          type="button"
          onClick={() => onOpenDetail()}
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
              role="button"
              tabIndex={0}
              // i is this hour's position in the same sliced list the detail modal
              // builds (both `hourly.slice(0, 24)`), so the index lines up 1:1.
              onClick={() => onOpenDetail(i)}
              onKeyDown={(e) => {
                // The tiles used to be plain divs: a keyboard user could not reach
                // them at all. role/tabIndex make them focusable, and Enter or
                // Space now opens the same detail this hour's card describes.
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenDetail(i);
                }
              }}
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
