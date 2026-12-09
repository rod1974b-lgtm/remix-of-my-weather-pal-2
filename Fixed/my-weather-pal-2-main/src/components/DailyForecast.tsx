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
  // `i18n` comes from the same hook call ForecastDetailModal uses, so both
  // components read the weekday in the language the app is displaying.
  const { t, i18n } = useTranslation();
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
          // Open-Meteo's `date` is a LOCAL calendar date ("2026-12-07") with no
          // time and no zone, and `new Date("2026-12-07")` reads it as UTC
          // midnight. West of UTC that instant is still the previous evening
          // locally, so the weekday rendered a day early: for 2026-12-07,
          // TZ=America/New_York gave "Sun" here while ForecastDetailModal (which
          // appends T12:00:00) gave "Mon" - two components disagreeing about the
          // same day. Bangkok hides it, because UTC midnight there is 07:00 local.
          // Local noon is the safe middle: no zone on Earth is ±12h from it.
          const dateObj = new Date(`${d.date}T12:00:00`);
          const dayName =
            i === 0
              ? t("today", "Today")
              : // `undefined` meant "the device's locale", not the language the app
                // is displaying. A Thai user on an en-US device got English weekday
                // names here while every other label on the card was Thai.
                // ForecastDetailModal and WeatherPostcardModal already pass the app
                // language; this now matches them.
                dateObj.toLocaleDateString(i18n.language || "en", { weekday: "short" });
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
