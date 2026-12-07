// src/components/activity-scoring/useActivityScoring.ts
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { ActivityScore, ComputedWeatherData } from "./types";
import { scoreRunning } from "./scoreRunning";
import { scoreLaundry } from "./scoreLaundry";
import { scoreCarwash } from "./scoreCarwash";
import { scorePicnic } from "./scorePicnic";
import { scoreStargazing } from "./scoreStargazing";
import { scoreDogWalking } from "./scoreDogWalking";
import { scoreSwimming } from "./scoreSwimming";

export function useActivityScoring(weatherData: ComputedWeatherData): ActivityScore[] {
  const { t } = useTranslation();

  return useMemo(() => {
    const activities: ActivityScore[] = [
      scoreRunning({ weatherData, t }),
      scoreLaundry({ weatherData, t }),
      scoreCarwash({ weatherData, t }),
      scorePicnic({ weatherData, t }),
      scoreStargazing({ weatherData, t }),
      scoreDogWalking({ weatherData, t }),
      scoreSwimming({ weatherData, t }),
    ];

    return activities;
  }, [
    weatherData.tempC,
    weatherData.humidity,
    weatherData.windKmh,
    weatherData.uv,
    weatherData.aqi,
    weatherData.isDay,
    weatherData.rainToday,
    weatherData.rainNext48h,
    weatherData.isStormCode,
    weatherData.isRainingCode,
    weatherData.code,
    weatherData.precipitation,
    weatherData.unit,
    t,
  ]);
}