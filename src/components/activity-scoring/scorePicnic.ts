// src/components/activity-scoring/scorePicnic.ts
import { useTranslation } from "react-i18next";
import type { ActivityScore, ComputedWeatherData } from "./types";

interface UseScorePicnicOptions {
  weatherData: ComputedWeatherData;
  t: ReturnType<typeof useTranslation>["t"];
}

export function scorePicnic({ weatherData, t }: UseScorePicnicOptions): ActivityScore {
  const {
    windKmh,
    tempC,
    isStormCode,
    isRainingCode,
    rainToday,
  } = weatherData;

  let level: ActivityScore["level"] = "ideal";
  let score = 90;
  let tip = t("tip_picnic_ideal");

  if (isStormCode || isRainingCode || rainToday > 50) {
    level = "avoid";
    score = 25;
    tip = t("tip_picnic_rain");
  } else if (windKmh > 35) {
    level = "fair";
    score = 55;
    tip = t("tip_picnic_wind");
  } else if (tempC > 33 || tempC < 14 || rainToday > 25) {
    level = "good";
    score = 75;
    tip = t("tip_picnic_ideal");
  }

  return {
    id: "picnic",
    category: "leisure",
    icon: "🥪",
    name: t("picnic"),
    level,
    score,
    summary: tip,
    metrics: [
      { label: t("wind_speed"), value: `${Math.round(windKmh)} km/h`, positive: windKmh < 25 },
      { label: t("rain_risk_48h"), value: `${rainToday}%`, positive: rainToday < 25 },
    ],
  };
}