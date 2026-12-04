// src/components/WeatherHero.tsx
import React from "react";
import { useTranslation } from "react-i18next";

interface WeatherHeroProps {
  weather: {
    current: {
      temp: number;
      feels: number;
      humidity: number;
      wind: number;
      code: number;
    };
    unit: "metric" | "imperial";
  };
  conditionLabel: string;
  isRaining: boolean;
}

export function WeatherHero({ weather, conditionLabel, isRaining }: WeatherHeroProps) {
  const { t } = useTranslation();
  const { current, unit } = weather;

  return (
    <div className="rounded-3xl p-5 bg-black/35 border border-white/15 backdrop-blur-md shadow-xl">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/15 border border-white/20">
            {conditionLabel}
          </span>
          <div className="text-xs text-white/75 pt-1">
            {t("feels_like", "Feels like")}:{" "}
            <span className="font-semibold text-white">
              {Math.round(current.feels)}°{unit === "metric" ? "C" : "F"}
            </span>
          </div>
        </div>

        <div className="text-right space-y-1 text-xs text-white/75">
          <div>
            💧 {t("humidity", "Humidity")}:{" "}
            <span className="font-semibold text-white">{current.humidity}%</span>
          </div>
          <div>
            💨 {t("wind", "Wind")}:{" "}
            <span className="font-semibold text-white">
              {current.wind} {unit === "metric" ? "km/h" : "mph"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WeatherHero;
