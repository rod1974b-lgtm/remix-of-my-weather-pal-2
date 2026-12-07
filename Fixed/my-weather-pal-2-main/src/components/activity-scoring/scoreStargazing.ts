// src/components/activity-scoring/scoreStargazing.ts
import { useTranslation } from "react-i18next";
import type { ActivityScore, ComputedWeatherData } from "./types";

interface UseScoreStargazingOptions {
  weatherData: ComputedWeatherData;
  t: ReturnType<typeof useTranslation>["t"];
}

export function scoreStargazing({ weatherData, t }: UseScoreStargazingOptions): ActivityScore {
  const {
    isDay,
    code,
    isRainingCode,
    isStormCode,
  } = weatherData;

  let level: ActivityScore["level"] = "ideal";
  let score = 90;
  let tip = t("tip_stargazing_clear");

  if (isDay) {
    level = "fair";
    score = 50;
    tip = t("tip_stargazing_day");
  } else if (isRainingCode || isStormCode || [2, 3, 45, 48].includes(code)) {
    level = "avoid";
    score = 20;
    tip = t("tip_stargazing_clouds");
  } else if (code === 1) {
    level = "good";
    score = 80;
    tip = t("tip_stargazing_clear");
  }

  return {
    id: "stargazing",
    category: "leisure",
    icon: "✨",
    name: t("stargazing"),
    level,
    score,
    summary: tip,
    metrics: [
      {
        label: t("label_night_sky"),
        value: isDay ? t("val_daytime") : t("val_night"),
        positive: !isDay,
      },
      {
        label: t("label_clouds"),
        value: code === 0 ? t("val_clear") : t("val_cloudy"),
        positive: code === 0,
      },
    ],
  };
}