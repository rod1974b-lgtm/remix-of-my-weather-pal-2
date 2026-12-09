// src/components/guide-hooks/useMatchedIcon.ts
import { useMemo } from "react";
import { getLang, iconCatalog } from "@/components/WeatherGuideHelpers";
import type { IconGuideItem } from "@/components/WeatherGuideTypes";

export function useMatchedIcon(
  selectedWeatherCode: number | undefined,
  lang: string,
): IconGuideItem | undefined {
  return useMemo(() => {
    if (selectedWeatherCode === undefined) return undefined;
    const currentLang = getLang(lang);
    return iconCatalog.find((item) => item.wmoCodes?.includes(selectedWeatherCode));
  }, [selectedWeatherCode, lang]);
}
