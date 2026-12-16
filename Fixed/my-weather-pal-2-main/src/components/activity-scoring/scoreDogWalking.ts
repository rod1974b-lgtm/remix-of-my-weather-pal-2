// src/components/activity-scoring/scoreDogWalking.ts
import { useTranslation } from "react-i18next";
import type { ActivityScore, ComputedWeatherData } from "./types";

interface UseScoreDogWalkingOptions {
  weatherData: ComputedWeatherData;
  t: ReturnType<typeof useTranslation>["t"];
}

export function scoreDogWalking({ weatherData, t }: UseScoreDogWalkingOptions): ActivityScore {
  const { tempC, isStormCode, isRainingCode, precipitation, aqi } = weatherData;

  let level: ActivityScore["level"] = "ideal";
  let score = 92;
  let tip = t("tip_dogwalking_ideal");

  if (isStormCode || (isRainingCode && precipitation > 2)) {
    level = "avoid";
    score = 30;
    tip = t("tip_dogwalking_wet");
  } else if (tempC > 32) {
    level = "fair";
    score = 55;
    tip = t("tip_dogwalking_hot");
  } else if (isRainingCode || tempC > 28) {
    level = "good";
    score = 78;
    tip = isRainingCode ? t("tip_dogwalking_wet") : t("tip_dogwalking_hot");
  }

  return {
    id: "dogwalking",
    category: "leisure",
    icon: "🐕",
    name: t("dogwalking"),
    level,
    score,
    summary: tip,
    metrics: [
      {
        label: t("label_ground_heat"),
        value: tempC > 30 ? t("val_warm") : t("val_safe"),
        positive: tempC <= 30,
      },
      {
        label: t("air_quality"),
        value: aqi !== undefined ? `AQI ${aqi}` : "--",
        positive: aqi !== undefined && aqi < 100,
      },
    ],
  };
}
