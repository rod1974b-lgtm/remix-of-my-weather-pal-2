// verification/group-c/fixtures/guide-topic-legacy.ts
//
// NEGATIVE CONTROL — the pre-fix guide topic selector, frozen.
//
// This is src/components/guide-hooks/useGuideTopic.ts as it stood before C2/C3.
// Kept so group-c-main.check.mjs can prove its guide assertions detect the defect
// instead of passing because nothing was checked.

import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";

// Inlined rather than imported: this fixture compiles with tsconfig.groupc.json,
// whose include list holds only fixtures/**, so an `@/components/...` import would
// not resolve. The ids are the ones in src/components/WeatherGuideTypes.ts.
type GuideTopic =
  | "all"
  | "icons"
  | "astronomy"
  | "uv"
  | "aqi"
  | "pressure"
  | "humidity"
  | "wind"
  | "conditions";

export function useGuideTopicLegacy(
  isOpen: boolean,
  initialTopic: GuideTopic = "all",
  selectedWeatherCode: number | undefined,
) {
  const { i18n } = useTranslation();
  const [topic, setTopic] = useState<GuideTopic>(initialTopic);

  // THE DEFECT: selectedWeatherCode is always defined in practice
  // (src/components/WeatherView.tsx passes weather.current.code), so this always
  // overrode the topic the reader clicked and the else branch was dead.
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
