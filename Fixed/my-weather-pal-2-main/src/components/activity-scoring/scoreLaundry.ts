// src/components/activity-scoring/scoreLaundry.ts
import { useTranslation } from "react-i18next";
import type { ActivityScore, ComputedWeatherData } from "./types";

interface UseScoreLaundryOptions {
  weatherData: ComputedWeatherData;
  t: ReturnType<typeof useTranslation>["t"];
}

export function scoreLaundry({ weatherData, t }: UseScoreLaundryOptions): ActivityScore {
  const {
    humidity,
    isStormCode,
    isRainingCode,
    rainToday,
  } = weatherData;

  let level: ActivityScore["level"] = "ideal";
  let score = 95;
  let tip = t("tip_laundry_ideal");

  if (isRainingCode || isStormCode || rainToday > 50) {
    level = "avoid";
    score = 15;
    tip = t("tip_laundry_rain");
  } else if (humidity > 78 || rainToday > 30) {
    level = "fair";
    score = 50;
    tip = t("tip_laundry_slow");
  } else if (humidity > 65) {
    level = "good";
    score = 78;
    tip = t("tip_laundry_slow");
  }

  return {
    id: "laundry",
    category: "household",
    icon: "🧺",
    name: t("laundry"),
    level,
    score,
    summary: tip,
    metrics: [
      { label: t("humidity"), value: `${humidity}%`, positive: humidity < 65 },
      { label: t("rain_risk_48h"), value: `${rainToday}%`, positive: rainToday < 30 },
    ],
  };
}