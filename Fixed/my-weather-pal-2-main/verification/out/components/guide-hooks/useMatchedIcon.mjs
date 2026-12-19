// src/components/guide-hooks/useMatchedIcon.ts
import { useMemo } from "react";
import { getLang, iconCatalog } from "../WeatherGuideHelpers.mjs";
export function useMatchedIcon(selectedWeatherCode, lang) {
    return useMemo(() => {
        if (selectedWeatherCode === undefined)
            return undefined;
        const currentLang = getLang(lang);
        return iconCatalog.find((item) => item.wmoCodes?.includes(selectedWeatherCode));
    }, [selectedWeatherCode, lang]);
}
