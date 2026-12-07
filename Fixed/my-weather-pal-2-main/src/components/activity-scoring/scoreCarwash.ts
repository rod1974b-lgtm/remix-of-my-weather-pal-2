// src/components/activity-scoring/scoreCarwash.ts
import { useTranslation } from "react-i18next";
import type { ActivityScore, ComputedWeatherData } from "./types";

interface UseScoreCarwashOptions {
  weatherData: ComputedWeatherData;
  t: ReturnType<typeof useTranslation>["t"];
}

export function scoreCarwash({ weatherData, t }: UseScoreCarwashOptions): ActivityScore {
  const {
    rainNext48h,
    isStormCode,
    isRainingCode,
  } = weatherData;

  let level: ActivityScore["level"] = "ideal";
  let score = 95;
  let tip = t("tip_carwash_ideal");

  if (rainNext48h >= 60 || isStormCode || isRainingCode) {
    level = "avoid";
    score = 20;
    tip = t("tip_carwash_rain");
  } else if (rainNext48h >= 35) {
    level = "fair";
    score = 55;
    tip = t("tip_carwash_fair");
  } else if (rainNext48h >= 20) {
    level = "good";
    score = 80;
    tip = t("tip_carwash_fair");
  }

  return {
    id: "carwash",
    category: "household",
    icon: "🚗",
    name: t("carwash"),
    level,
    score,
    summary: tip,
    metrics: [
      { label: t("rain_risk_48h"), value: `${rainNext48h}%`, positive: rainNext48h < 30 },
    ],
  };
}