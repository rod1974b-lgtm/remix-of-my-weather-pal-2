// src/components/HourlyForecastStrip.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import type { Weather } from "@/lib/weather";

interface HourlyForecastStripProps {
  weather: Weather;
  onOpenDetail: () => void;
}

export function HourlyForecastStrip({ weather, onOpenDetail }: HourlyForecastStripProps) {
  const { t } = useTranslation();
  const { hourly, unit } = weather;

  return (
    <div className="rounded-3xl p-4 bg-black/35 border border-white/15 backdrop-blur-md shadow-xl">
      <div className="flex items-center justify-between mb-3 px-1">
        <span className="text-xs font-semibold text-white/80 uppercase tracking-wider">
          {t("hourly_forecast", "Hourly Forecast")}
        </span>
        <button
          type="button"
          onClick={onOpenDetail}
          className="text-xs text-white/70 hover:text-white underline cursor-pointer"
        >
          {t("see_more", "24h Details →")}
        </button>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
        {hourly?.slice(0, 24).map((h, i) => {
          const hCond =
            h.code >= 95
              ? "Thunderstorm"
              : h.code >= 51
                ? "Rain"
                : h.code >= 1
                  ? "Cloudy"
                  : "Clear";
          const hourLabel = i === 0 ? t("now", "Now") : h.time.slice(11, 16);
          return (
            <div
              key={h.time || i}
              onClick={onOpenDetail}
              className="flex flex-col items-center min-w-[56px] py-2 px-1.5 rounded-xl hover:bg-white/10 cursor-pointer transition-colors"
            >
              <span className="text-[11px] text-white/70 font-medium mb-1">{hourLabel}</span>
              <span className="text-lg mb-1" title={hCond}>
                {h.code >= 95 ? "⚡" : h.code >= 51 ? "🌧️" : h.code >= 1 ? "⛅" : "☀️"}
              </span>
              <span className="text-xs font-bold">{Math.round(h.temp ?? 0)}°</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default HourlyForecastStrip;
