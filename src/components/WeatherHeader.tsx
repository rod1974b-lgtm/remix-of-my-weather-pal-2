// src/components/WeatherHeader.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import type { Place } from "@/lib/weather";
import { WeatherIcon } from "@/lib/weatherIcons";

interface WeatherHeaderProps {
  place: Place;
  weather: {
    current: {
      temp: number;
      code: number;
    };
    unit: "metric" | "imperial";
  };
  isFavorite: boolean;
  onToggleFavorite: () => void;
  conditionLabel: string;
}

export function WeatherHeader({
  place,
  weather,
  isFavorite,
  onToggleFavorite,
  conditionLabel,
}: WeatherHeaderProps) {
  const { t } = useTranslation();
  const { current, unit } = weather;

  return (
    <div className="rounded-3xl p-4 flex items-center justify-between bg-black/35 border border-white/15 backdrop-blur-md shadow-xl">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-white drop-shadow-sm">
            {place.name}
          </h1>
          <button
            type="button"
            onClick={onToggleFavorite}
            className="text-lg hover:scale-125 transition-transform active:scale-95 cursor-pointer"
            aria-label={
              isFavorite ? t("unfavorite", "Remove favorite") : t("favorite", "Add favorite")
            }
          >
            {isFavorite ? "⭐" : "☆"}
          </button>
        </div>
        <p className="text-xs text-white/70">{place.country}</p>
      </div>

      <div className="flex items-center gap-4">
        <WeatherIcon code={current.code} className="w-12 h-12" />
        <div className="text-right">
          <div className="text-3xl font-extrabold tracking-tight drop-shadow-sm">
            {Math.round(current.temp)}°{unit === "metric" ? "C" : "F"}
          </div>
          <p className="text-xs text-white/80 font-medium">{conditionLabel}</p>
        </div>
      </div>
    </div>
  );
}

export default WeatherHeader;
