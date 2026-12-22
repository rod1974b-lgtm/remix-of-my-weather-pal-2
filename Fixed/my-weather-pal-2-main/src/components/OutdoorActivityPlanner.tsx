// src/components/OutdoorActivityPlanner.tsx
import React, { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { Weather, WeatherUnit } from "@/lib/weather";

import { ActivityScoringLogic } from "./ActivityScoringLogic";
import { ActivityTabs, ACTIVITY_PANEL_ID } from "./ActivityTabs";
import { ActivityCard } from "./ActivityCard";
import type {
  ActivityScore,
  ComputedWeatherData,
  OutdoorActivityPlannerProps,
} from "./OutdoorActivityTypes";
import { makeCardTheme, type CardTheme } from "@/lib/cardUtils";
import { cn } from "@/lib/utils";

export const OutdoorActivityPlanner: React.FC<OutdoorActivityPlannerProps> = ({
  weather,
  unit,
  theme,
}) => {
  const activeTheme = theme ?? makeCardTheme();
  const { t } = useTranslation();

  const [activeTab, setActiveTab] = useState<"all" | "fitness" | "household" | "leisure">("all");

  // Core weather metrics
  const cur: Partial<Weather["current"]> = weather?.current ?? {};
  const num = (v: unknown, fb: number) => (typeof v === "number" && !isNaN(v) ? v : fb);
  const now = {
    temp: num(cur.temp, 0),
    humidity: num(cur.humidity, 0),
    wind: num(cur.wind ?? cur.wind_speed, 0),
    uv: num(cur.uv ?? cur.uvIndex, 0),
    aqi: typeof cur.aqi === "number" ? cur.aqi : undefined,
    is_day: typeof cur.is_day === "number" ? cur.is_day : undefined,
    code: num(cur.code, 0),
    precipitation: num(cur.precipitation, 0),
  };
  const daily = Array.isArray(weather?.daily) ? weather.daily : [];
  const temp = now.temp; // in active unit
  const tempC = unit === "imperial" ? ((temp - 32) * 5) / 9 : temp;
  const humidity = now.humidity;
  const windKmh = unit === "imperial" ? now.wind * 1.60934 : now.wind;
  const uv = Math.round(now.uv * 10) / 10;
  const aqi = now.aqi; // undefined when missing - UI will show "--" not fabricated "Good"
  const isDay = now.is_day === 1;

  // Rain probability today and over the next 48 hours.
  //
  // "48h" means "it rains at some point in the next two days", which combines two
  // independent-ish daily chances: 1 - (1 - today) x (1 - tomorrow). The previous
  // line used Math.max(d0, d1) - the single worst day - and called it a 48-hour
  // figure. That understates the risk in the case that matters: today 10 % and
  // tomorrow 70 % used to be reported as 70 % for "next 48 hours", which happens to
  // look right, but today 45 % / tomorrow 45 % reported 45 % when the real chance of
  // rain somewhere in the window is 70 %. Card-wash "avoid" was therefore triggered
  // by one bad day and suppressed by two moderately bad ones.
  const rainToday = daily[0]?.precipProbMax ?? 0;
  const rainTomorrow = daily[1]?.precipProbMax ?? 0;
  const rainNext48h = Math.round(100 * (1 - (1 - rainToday / 100) * (1 - rainTomorrow / 100)));
  const isStormCode = [95, 96, 99].includes(now.code);
  const isRainingCode = [51, 53, 55, 61, 63, 65, 80, 81, 82].includes(now.code);

  const weatherData: ComputedWeatherData = useMemo(
    () => ({
      temp,
      tempC,
      humidity,
      windKmh,
      uv,
      aqi,
      isDay,
      rainToday,
      rainNext48h,
      isStormCode,
      isRainingCode,
      code: now.code,
      precipitation: now.precipitation,
      unit,
    }),
    [
      temp,
      tempC,
      humidity,
      windKmh,
      uv,
      aqi,
      isDay,
      rainToday,
      rainNext48h,
      isStormCode,
      isRainingCode,
      now.code,
      now.precipitation,
      unit,
    ],
  );

  // Filter activities by activeTab - computed outside render prop to avoid hook rules violation
  const filteredActivities = useMemo(() => {
    return (activities: import("./OutdoorActivityTypes").ActivityScore[]) => {
      if (activeTab === "all") return activities;
      return activities.filter((a) => a.category === activeTab);
    };
  }, [activeTab]);

  return (
    <ActivityScoringLogic weatherData={weatherData}>
      {(activities) => {
        const filtered = filteredActivities(activities);

        return (
          <section
            className={cn("p-4 rounded-2xl shadow-xs space-y-4", activeTheme.card)}
            aria-labelledby="activity-planner-title"
          >
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-border/50 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xl">🏃</span>
                <div>
                  <h3
                    id="activity-planner-title"
                    className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    {t("title")}
                  </h3>
                  <p className="text-[11px] text-muted-foreground/80 mt-0.5">{t("subtitle")}</p>
                </div>
              </div>

              {/* Category Tabs */}
              <ActivityTabs activeTab={activeTab} onTabChange={setActiveTab} />
            </div>

            {/* Activity Grid. Carries the id that every tab's aria-controls
                points at - aria-controls naming an element that does not exist is
                reported to assistive tech as a broken control, so the id and the
                reference are imported from one place and cannot drift. */}
            <div
              id={ACTIVITY_PANEL_ID}
              role="tabpanel"
              aria-live="polite"
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              {filtered.map((item) => (
                <ActivityCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        );
      }}
    </ActivityScoringLogic>
  );
};

export default OutdoorActivityPlanner;
