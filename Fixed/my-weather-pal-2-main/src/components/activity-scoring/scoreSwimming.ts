// src/components/activity-scoring/scoreSwimming.ts
import { useTranslation } from "react-i18next";
import type { ActivityScore, ComputedWeatherData } from "./types";

interface UseScoreSwimmingOptions {
  weatherData: ComputedWeatherData;
  t: ReturnType<typeof useTranslation>["t"];
}

export function scoreSwimming({ weatherData, t }: UseScoreSwimmingOptions): ActivityScore {
  const {
    tempC,
    isStormCode,
    isRainingCode,
    uv,
    windKmh,
  } = weatherData;

  let level: ActivityScore["level"] = "ideal";
  let score = 88;
  let tip = t("tip_swimming_ideal");

  if (isStormCode) {
    level = "avoid";
    score = 10;
    tip = t("tip_swimming_storm");
  } else if (tempC < 21) {
    level = "fair";
    score = 50;
    tip = t("tip_swimming_cool");
  } else if (isRainingCode || tempC < 25) {
    level = "good";
    score = 75;
    tip = t("tip_swimming_cool");
  }

  return {
    id: "swimming",
    category: "fitness",
    icon: "🏊",
    name: t("swimming"),
    level,
    score,
    summary: tip,
    metrics: [
      { label: t("uv_index"), value: `${uv}`, positive: uv >= 4 },
      { label: t("wind_speed"), value: `${Math.round(windKmh)} km/h`, positive: windKmh < 30 },
    ],
  };
}