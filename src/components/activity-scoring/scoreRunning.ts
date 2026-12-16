// src/components/activity-scoring/scoreRunning.ts
import { useTranslation } from "react-i18next";
import { useMemo } from "react";
import type { ActivityScore, ComputedWeatherData } from "./types";

interface UseScoreRunningOptions {
  weatherData: ComputedWeatherData;
  t: ReturnType<typeof useTranslation>["t"];
}

export function scoreRunning({ weatherData, t }: UseScoreRunningOptions): ActivityScore {
  const { tempC, uv, aqi, isStormCode, isRainingCode, rainToday, windKmh } = weatherData;

  let level: ActivityScore["level"] = "ideal";
  let score = 95;
  let tip = t("tip_running_ideal");

  if (isStormCode || isRainingCode || rainToday > 70) {
    level = "avoid";
    score = 20;
    tip = t("tip_running_rain");
  } else if (aqi !== undefined && aqi > 150) {
    level = "avoid";
    score = 30;
    tip = t("tip_running_aqi");
  } else if (tempC > 34 || uv > 9) {
    level = "fair";
    score = 55;
    tip = t("tip_running_hot");
  } else if (tempC > 29 || uv > 6 || (aqi !== undefined && aqi > 100) || rainToday > 35) {
    level = "good";
    score = 75;
    tip = t("tip_running_hot");
  }

  return {
    id: "running",
    category: "fitness",
    icon: "🏃",
    name: t("running"),
    level,
    score,
    summary: tip,
    metrics: [
      { label: t("uv_index"), value: `${uv}`, positive: uv < 6 },
      {
        label: t("air_quality"),
        value: aqi !== undefined ? `AQI ${aqi}` : "--",
        positive: aqi !== undefined && aqi < 100,
      },
      { label: t("wind_speed"), value: `${Math.round(windKmh)} km/h`, positive: windKmh < 30 },
    ],
  };
}
