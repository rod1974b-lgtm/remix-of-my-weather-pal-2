// src/components/GuideTopicTabs.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import type { GuideTopicItem } from "./WeatherGuideTypes";

import type { GuideTopic } from "./WeatherGuideTypes";

interface GuideTopicTabsProps {
  activeTopic: GuideTopic;
  onTopicChange: (topic: GuideTopic) => void;
  i18nLanguage: string;
}

// i18nLanguage is accepted for API symmetry with the other guide sections but the
// labels now come from the i18n instance via t(), so it is intentionally unused.
export function GuideTopicTabs({ activeTopic, onTopicChange }: GuideTopicTabsProps) {
  const { t } = useTranslation();

  const topics: GuideTopicItem[] = [
    {
      id: "all",
      label: t("guide_all", "All Topics"),
      icon: "📖",
    },
    {
      id: "icons",
      label: t("guide_icons", "Weather Icons"),
      icon: "🌤️",
    },
    {
      id: "astronomy",
      label: t("guide_astronomy", "Sun & Moon Tracker"),
      icon: "☀️🌙",
    },
    {
      id: "uv",
      label: t("guide_uv", "UV Index"),
      icon: "🧴",
    },
    {
      id: "aqi",
      label: t("guide_aqi", "Air Quality"),
      icon: "🍃",
    },
    {
      id: "pressure",
      label: t("guide_pressure", "Pressure"),
      icon: "🧭",
    },
    {
      id: "humidity",
      label: t("guide_humidity", "Humidity"),
      icon: "💧",
    },
    {
      id: "wind",
      label: t("guide_wind", "Wind"),
      icon: "💨",
    },
  ];

  return (
    <div className="px-3 sm:px-4 py-2.5 border-b border-border/50 bg-card/20 flex gap-2 overflow-x-auto scrollbar-none">
      {topics.map((tItem) => (
        <button
          key={tItem.id}
          type="button"
          onClick={() => onTopicChange(tItem.id)}
          className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 min-h-[44px] ${
            activeTopic === tItem.id
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-muted/40 text-muted-foreground hover:bg-muted/70 hover:text-foreground"
          }`}
        >
          <span className="shrink-0">{tItem.icon}</span>
          <span>{tItem.label}</span>
        </button>
      ))}
    </div>
  );
}

export default GuideTopicTabs;
