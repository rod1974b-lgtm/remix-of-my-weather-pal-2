// src/components/guide-hooks/useGuideTopic.ts
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";

import type { WeatherGuideModalProps } from "@/components/WeatherGuideTypes";

type GuideTopic = Exclude<WeatherGuideModalProps["initialTopic"], undefined>;

export function useGuideTopic(
  isOpen: boolean,
  initialTopic: GuideTopic = "all",
  selectedWeatherCode: number | undefined,
) {
  const { i18n } = useTranslation();
  const [topic, setTopic] = useState<GuideTopic>(initialTopic);

  useEffect(() => {
    if (isOpen) {
      if (selectedWeatherCode !== undefined) {
        setTopic("icons");
      } else {
        setTopic(initialTopic);
      }
    }
  }, [isOpen, initialTopic, selectedWeatherCode]);

  return { topic, setTopic, lang: i18n.language || "en" };
}
