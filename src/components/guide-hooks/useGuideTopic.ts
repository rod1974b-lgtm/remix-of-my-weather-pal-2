// src/components/guide-hooks/useGuideTopic.ts
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { GuideTopic } from "@/components/WeatherGuideTypes";

/**
 * Topics where the "Currently Selected Weather Condition" spotlight belongs.
 *
 * C3 (2026-12-12): the spotlight used to render on every topic. It is a wide
 * bordered card with an icon, a name and a paragraph, and on a phone it pushed
 * the actual UV table / AQI table / Beaufort table below the fold — the reader
 * tapped "UV Index" and the first thing they saw was a card about their current
 * sky condition. It is relevant on Overview and on the Icons tab (that tab is
 * literally the WMO legend the spotlight is drawn from); on the metric tabs it is
 * clutter, so it is hidden there.
 */
export const SPOTLIGHT_TOPICS: readonly GuideTopic[] = ["all", "icons"];

export function spotlightApplies(topic: GuideTopic): boolean {
  return SPOTLIGHT_TOPICS.includes(topic);
}

/**
 * The topic ids GuideTopicTabs can actually highlight.
 *
 * "conditions" is in the GuideTopic union and src/components/QuickActions.tsx
 * sends it for the "Weather Guide" button, but no pill has that id and no section
 * renders for it, so opening the guide that way selected a tab that does not exist
 * and left the body empty. It means "explain my current condition", which is what
 * the Icons & WMO tab does, so it maps there.
 */
const RENDERABLE_TOPICS: readonly GuideTopic[] = [
  "all",
  "icons",
  "astronomy",
  "uv",
  "aqi",
  "pressure",
  "humidity",
  "wind",
];

export function normalizeGuideTopic(topic: GuideTopic | string): GuideTopic {
  if ((RENDERABLE_TOPICS as readonly string[]).includes(topic)) return topic as GuideTopic;
  if (topic === "conditions") return "icons";
  return "all";
}

export function useGuideTopic(
  isOpen: boolean,
  initialTopic: GuideTopic = "all",
  selectedWeatherCode: number | undefined,
) {
  const { i18n } = useTranslation();
  const [topic, setTopic] = useState<GuideTopic>(normalizeGuideTopic(initialTopic));

  // C3 (2026-12-12): this used to be
  //   if (selectedWeatherCode !== undefined) setTopic("icons"); else setTopic(initialTopic);
  // and selectedWeatherCode is ALWAYS defined here — src/components/WeatherView.tsx
  // passes weather.current.code. So the else branch was dead: every guide open
  // landed on "Weather Icons & WMO" no matter what was clicked.
  //
  // Measured before the change (Fixed/verification/group-c/group-c-baseline.check.mjs):
  // opening the guide from the UV tile highlighted the "Weather Icons & WMO" pill.
  // Clicking UV, AQI, Wind, Pressure or Humidity on the main screen showed the
  // wrong section, which is exactly the reported "weather guide points to the
  // wrong guide".
  //
  // Now: the topic the reader clicked wins. The weather code is still what the
  // spotlight card is built from, and it still shows on the Overview and Icons
  // tabs — it just no longer hijacks the tab choice.
  useEffect(() => {
    if (isOpen) setTopic(normalizeGuideTopic(initialTopic));
  }, [isOpen, initialTopic]);

  return { topic, setTopic, lang: i18n.language || "en", showSpotlight: spotlightApplies(topic) };
}
