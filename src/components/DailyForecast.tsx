// src/components/DailyForecast.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { describe } from "@/lib/weather";

interface DailyForecastProps {
  weather: {
    daily: {
      date: string;
      max: number | null;
      min: number | null;
      code: number;
    }[];
    unit: "metric" | "imperial";
  };
  onOpenDetail: () => void;
}

export function DailyForecast({ weather, onOpenDetail }: DailyForecastProps) {
  const { t } = useTranslation();
  const { daily, unit } = weather;

  return (
    <div className="rounded-3xl p-4 bg-black/35 border border-white/15 backdrop-blur-md shadow-xl">
      <div className="flex items-center justify-between mb-3 px-1">
        <span className="text-xs font-semibold text-white/80 uppercase tracking-wider">
          {t("7_day_forecast", "7-Day Forecast")}
        </span>
        <button
          type="button"
          onClick={onOpenDetail}
          className="text-xs text-white/70 hover:text-white underline cursor-pointer"
        >
          {t("see_more", "Details →")}
        </button>
      </div>
      <div className="space-y-2">
        {daily?.slice(0, 7).map((d, i) => {
          const dateObj = new Date(d.date);
          const dayName =
            i === 0
              ? t("today", "Today")
              : dateObj.toLocaleDateString(undefined, { weekday: "short" });
          const condName = describe(d.code, t).label;
          return (
            <div
              key={d.date}
              onClick={onOpenDetail}
              className="flex items-center justify-between py-2 px-2.5 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
            >
              <span className="text-xs font-medium w-16">{dayName}</span>
              <div className="flex items-center gap-2 flex-1 justify-center">
                <span className="text-base">
                  {d.code >= 95 ? "⚡" : d.code >= 51 ? "🌧️" : d.code >= 1 ? "⛅" : "☀️"}
                </span>
                <span className="text-xs text-white/70 hidden sm:inline truncate max-w-[100px]">
                  {condName}
                </span>
              </div>
              <div className="text-xs font-semibold space-x-2 text-right w-20">
                <span>{Math.round(d.max ?? 0)}°</span>
                <span className="text-white/50">{Math.round(d.min ?? 0)}°</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default DailyForecast;
