// src/components/DailyForecast.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { describe } from "@/lib/weather";
import { cardVariants, type CardTheme } from "@/lib/cardUtils";
import { cn } from "@/lib/utils";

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
  theme: CardTheme;
}

export function DailyForecast({ weather, onOpenDetail, theme }: DailyForecastProps) {
  const { t, i18n } = useTranslation();
  const { daily } = weather;

  return (
    <div className={cn("p-4", theme.card)}>
      <div className="flex items-center justify-between mb-3 px-1">
        <span className={cn("text-xs font-semibold uppercase tracking-wider", theme.label)}>
          {t("7_day_forecast", "7-Day Forecast")}
        </span>
        <button
          type="button"
          onClick={onOpenDetail}
          className={cn("text-xs underline cursor-pointer hover:text-white", theme.muted)}
        >
          {t("see_more", "Details →")}
        </button>
      </div>
      <div className="space-y-2">
        {daily?.slice(0, 7).map((d, i) => {
          // Open-Meteo's `date` is a LOCAL calendar date at the weather location.
          // Parsing with T12:00:00Z (UTC noon) and formatting in UTC gives the correct
          // weekday for the forecast day, regardless of the user's timezone.
          // Using device locale (undefined) previously gave English names on non-English devices.
          const dateObj = new Date(`${d.date}T12:00:00Z`);
          const dayName =
            i === 0
              ? t("today", "Today")
              : dateObj.toLocaleDateString(i18n.language || "en", {
                  weekday: "short",
                  timeZone: "UTC",
                });
          const condName = describe(d.code, t).label;
          return (
            <div
              key={d.date}
              onClick={onOpenDetail}
              className={cardVariants.dailyItem(theme.style)}
            >
              <span className={cn("text-xs font-medium w-16", theme.text)}>{dayName}</span>
              <div className="flex items-center gap-2 flex-1 justify-center">
                <span className="text-base" aria-hidden="true">
                  {d.code >= 95 ? "⚡" : d.code >= 51 ? "🌧️" : d.code >= 1 ? "⛅" : "☀️"}
                </span>
                <span
                  className={cn("text-xs hidden sm:inline truncate max-w-[100px]", theme.faint)}
                >
                  {condName}
                </span>
              </div>
              <div className={cn("text-xs font-semibold space-x-2 text-right w-20", theme.text)}>
                <span>{Math.round(d.max ?? 0)}°</span>
                <span className={cn("", theme.faint)}>{Math.round(d.min ?? 0)}°</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default DailyForecast;
