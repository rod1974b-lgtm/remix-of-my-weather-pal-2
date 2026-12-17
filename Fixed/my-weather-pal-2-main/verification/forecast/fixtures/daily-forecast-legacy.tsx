// verification/forecast/fixtures/daily-forecast-legacy.tsx
//
// NEGATIVE CONTROL — DailyForecast before the 2026-12-17 fix: zero-argument
// onOpenDetail, day rows as plain divs. Frozen copy of shipped code; see the
// note in hourly-strip-legacy.tsx for why a frozen copy and not a git ref, and
// why the styling imports are inlined.

import React from "react";
import { useTranslation } from "react-i18next";

interface DailyForecastProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  weather: any;
  onOpenDetail: () => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: any;
}

export function DailyForecastLegacy({ weather, onOpenDetail, theme }: DailyForecastProps) {
  const { t } = useTranslation();
  const { daily } = weather;

  return (
    <div className={`p-4 ${theme.card}`}>
      <div className="flex items-center justify-between mb-3 px-1">
        <span className={`text-xs font-semibold uppercase tracking-wider ${theme.label}`}>
          {t("7_day_forecast", "7-Day Forecast")}
        </span>
        <button type="button" onClick={onOpenDetail} className="text-xs underline cursor-pointer">
          {t("see_more", "Details →")}
        </button>
      </div>
      <div className="space-y-2">
        {daily
          ?.slice(0, 7)
          .map((d: { date: string; max: number; min: number; code: number }, i: number) => (
            <div
              key={d.date}
              onClick={onOpenDetail}
              className="flex items-center justify-between py-2 px-2.5 rounded-xl cursor-pointer"
            >
              <span className={`text-xs font-medium w-16 ${theme.text}`}>
                {i === 0 ? t("today", "Today") : d.date}
              </span>
              <span className="text-base" aria-hidden="true">
                {d.code >= 95 ? "⚡" : d.code >= 51 ? "🌧️" : d.code >= 1 ? "⛅" : "☀️"}
              </span>
              <span className={`text-xs font-semibold ${theme.text}`}>
                <span>{Math.round(d.max ?? 0)}°</span>
                <span>{Math.round(d.min ?? 0)}°</span>
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}
