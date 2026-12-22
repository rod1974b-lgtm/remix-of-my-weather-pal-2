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
      /** Representative daytime WMO code; absent when the hourly data had no day hour. */
      codeDay?: number;
      /** Representative night WMO code; absent when the hourly data had no night hour. */
      codeNight?: number;
      /** Daily rain total in the active unit (mm / inches); absent when dry or no data. */
      rainSum?: number;
    }[];
    unit: "metric" | "imperial";
  };
  /**
   * Opens the forecast detail modal. `index` is which forecast day was tapped
   * (0 = today); the "Details →" link passes nothing, meaning "start at today".
   */
  onOpenDetail: (index?: number) => void;
  theme: CardTheme;
}

/** Same emoji ladder the row has always used, factored out so the two
 *  day/night lines can each show the condition that owns them. */
function condEmoji(code: number): string {
  return code >= 95 ? "⚡" : code >= 51 ? "🌧️" : code >= 1 ? "⛅" : "☀️";
}

/** Rain total -> a short, unit-appropriate number: whole numbers when >= 10,
 *  one decimal below (a 4.2 mm drizzle should not read as "4 mm" or "5 mm"). */
function fmtRain(v: number): string {
  return v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10);
}

export function DailyForecast({ weather, onOpenDetail, theme }: DailyForecastProps) {
  const { t, i18n } = useTranslation();
  const { daily, unit } = weather;
  const rainUnit = unit === "imperial" ? "in" : "mm";

  return (
    <div className={cn("p-4", theme.card)}>
      <div className="flex items-center justify-between mb-3 px-1">
        <span className={cn("text-xs font-semibold uppercase tracking-wider", theme.label)}>
          {t("7_day_forecast", "7-Day Forecast")}
        </span>
        {/* Called with no argument: onClick passes a MouseEvent, and this prop's
            optional argument is an index, not an event. */}
        <button
          type="button"
          onClick={() => onOpenDetail()}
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
          // Day/night split. A day whose hourly window had no daytime hour leaves
          // `codeDay` absent (and no night hour leaves `codeNight` absent); the
          // fallback rule reuses the day's overall `code` for that line so the
          // user never sees "undefined" or a misleading "Clear".
          const dayCode = d.codeDay ?? d.code;
          const nightCode = d.codeNight ?? d.code;
          const dayCond = describe(dayCode, t).label;
          const nightCond = describe(nightCode, t).label;
          const showRain = typeof d.rainSum === "number" && d.rainSum > 0;
          const rainChip = showRain ? fmtRain(d.rainSum as number) + rainUnit : null;
          return (
            <div
              key={d.date}
              role="button"
              tabIndex={0}
              // Same slice the detail modal reads (`daily.slice(0, 7)`), so this
              // row's index is the modal's index.
              onClick={() => onOpenDetail(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenDetail(i);
                }
              }}
              className={cardVariants.dailyItem(theme.style)}
            >
              <span
                className={cn("text-xs font-medium w-14 shrink-0 self-start pt-0.5", theme.text)}
              >
                {dayName}
              </span>
              {/* Two compact lines - must stay readable at a 360px viewport. The
                  temperature moved from the old right-hand column into these lines
                  ("up to X°" / "down to Y°"), so nothing stacks out of the card. */}
              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <div className={cn("flex items-center gap-1 text-[10px] min-w-0", theme.text)}>
                  <span className="shrink-0" aria-hidden="true">
                    {condEmoji(dayCode)}
                  </span>
                  <span className={cn("shrink-0 font-semibold", theme.muted)}>
                    {t("dnd_day", "Day")}
                  </span>
                  <span className={cn("truncate min-w-0", theme.faint)} title={dayCond}>
                    {dayCond}
                  </span>
                  <span className={cn("ml-auto shrink-0", theme.faint)}>
                    {t("dnd_up_to", "up to {{temp}}°", { temp: Math.round(d.max ?? 0) })}
                  </span>
                </div>
                <div className={cn("flex items-center gap-1 text-[10px] min-w-0", theme.text)}>
                  <span className="shrink-0" aria-hidden="true">
                    {condEmoji(nightCode)}
                  </span>
                  <span className={cn("shrink-0 font-semibold", theme.muted)}>
                    {t("dnd_night", "Night")}
                  </span>
                  <span className={cn("truncate min-w-0", theme.faint)} title={nightCond}>
                    {nightCond}
                  </span>
                  <span className={cn("ml-auto shrink-0", theme.faint)}>
                    {t("dnd_down_to", "down to {{temp}}°", { temp: Math.round(d.min ?? 0) })}
                    {rainChip && (
                      <span
                        className={cn("ml-1 shrink-0 font-medium", theme.text)}
                        aria-hidden="true"
                      >
                        💧{rainChip}
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default DailyForecast;
