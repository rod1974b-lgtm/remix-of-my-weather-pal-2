// src/components/OutdoorActivityPlanner.tsx
import React, { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { Weather, WeatherUnit } from "@/lib/weather";

import { ActivityScoringLogic } from "./ActivityScoringLogic";
import { ActivityTabs } from "./ActivityTabs";
import { ActivityCard } from "./ActivityCard";
import type {
  ActivityScore,
  ComputedWeatherData,
  OutdoorActivityPlannerProps,
} from "./OutdoorActivityTypes";

export const OutdoorActivityPlanner: React.FC<OutdoorActivityPlannerProps> = ({
  weather,
  unit,
}) => {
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
    is_day: num(cur.is_day, 1),
    code: num(cur.code, 0),
    precipitation: num(cur.precipitation, 0),
  };
  const daily = Array.isArray(weather?.daily) ? weather.daily : [];
  const temp = now.temp; // in active unit
  const tempC = unit === "imperial" ? ((temp - 32) * 5) / 9 : temp;
  const humidity = now.humidity;
  const windKmh = unit === "imperial" ? now.wind * 1.60934 : now.wind;
  const uv = Math.round(now.uv * 10) / 10;
  const aqi = now.aqi ?? 30;
  const isDay = now.is_day === 1;

  // Rain probability today and over next 48 hours
  const rainToday = daily[0]?.precipProbMax ?? 0;
  const rainNext48h = Math.max(daily[0]?.precipProbMax ?? 0, daily[1]?.precipProbMax ?? 0);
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
          <section className="p-4 rounded-2xl bg-card border border-border/70 shadow-xs text-card-foreground space-y-4">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-border/50 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xl">🏃</span>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("title")}
                  </h3>
                  <p className="text-[11px] text-muted-foreground/80 mt-0.5">{t("subtitle")}</p>
                </div>
              </div>

              {/* Category Tabs */}
              <ActivityTabs activeTab={activeTab} onTabChange={setActiveTab} />
            </div>

            {/* Activity Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
