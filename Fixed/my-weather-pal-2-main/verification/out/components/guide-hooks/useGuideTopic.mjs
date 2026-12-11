// src/components/guide-hooks/useGuideTopic.ts
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
export function useGuideTopic(isOpen, initialTopic = "all", selectedWeatherCode) {
  const { i18n } = useTranslation();
  const [topic, setTopic] = useState(initialTopic);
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
