// src/components/CurrentMetricsGrid.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { aqiCategory } from "@/lib/weather";

interface CurrentMetricsGridProps {
  weather: {
    current: {
      uv: number;
      aqi?: number | undefined;
    };
  };
  onOpenGuide: (topic: "uv" | "aqi") => void;
}

export function CurrentMetricsGrid({ weather, onOpenGuide }: CurrentMetricsGridProps) {
  const { t } = useTranslation();
  const { current } = weather;
  const { uv, aqi } = current;

  return (
    <div className="grid grid-cols-2 gap-3">
      <div
        onClick={() => onOpenGuide("uv")}
        className="rounded-2xl p-3.5 border transition cursor-pointer hover:border-amber-400/50 bg-black/35 border-white/15 backdrop-blur-md shadow-xl"
      >
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-white/70">☀️ {t("uv_index", "UV Index")}</span>
          <span className="text-[10px] text-white/50">ℹ️</span>
        </div>
        <div className="text-xl font-bold">{uv}</div>
        <span className="text-[10px] text-white/60">
          {uv >= 8
            ? t("very_high", "Very High")
            : uv >= 6
              ? t("high", "High")
              : t("moderate", "Moderate")}
        </span>
      </div>

      <div
        onClick={() => onOpenGuide("aqi")}
        className="rounded-2xl p-3.5 border transition cursor-pointer hover:border-amber-400/50 bg-black/35 border-white/15 backdrop-blur-md shadow-xl"
      >
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-white/70">🍃 {t("air_quality", "Air Quality")}</span>
          <span className="text-[10px] text-white/50">ℹ️</span>
        </div>
        <div className="text-xl font-bold">{aqi ?? "—"}</div>
        <span className="text-[10px] text-white/60">
          {aqi !== undefined
            ? aqi <= 50
              ? t("good", "Good")
              : aqi <= 100
                ? t("moderate", "Moderate")
                : t("unhealthy", "Unhealthy")
            : t("unavailable", "N/A")}
        </span>
      </div>
    </div>
  );
}

export default CurrentMetricsGrid;
