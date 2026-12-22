// src/components/GuideSpotlightCard.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers";
import { LocalImage } from "./LocalImage";
import type { IconGuideItem } from "./WeatherGuideTypes";

interface GuideSpotlightCardProps {
  matchedItem: IconGuideItem | undefined;
  selectedWeatherCode: number | undefined;
  i18nLanguage: string;
}

export function GuideSpotlightCard({
  matchedItem,
  selectedWeatherCode,
  i18nLanguage,
}: GuideSpotlightCardProps) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);

  if (!matchedItem) return null;

  const getItemName = (item: IconGuideItem): string => {
    if (item.nameKey) {
      const translated = t(item.nameKey);
      if (translated && translated !== item.nameKey) return translated;
    }
    return tDict(item.names, lang);
  };

  return (
    <div className="p-3 sm:p-4 lg:p-5 rounded-2xl border-2 border-sky-500/40 bg-sky-500/10 dark:bg-sky-500/5 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider flex items-center gap-1.5 flex-shrink-0">
          <span>🎯</span>
          <span className="hidden sm:inline">
            {tDict(
              {
                en: "Currently Selected Weather Condition",
                th: "สภาพอากาศปัจจุบันที่เลือกดู",
                ja: "現在選択中の気象コンディション",
                ko: "현재 선택된 기상 조건",
                zh: "当前选中的天气状况",
                es: "Condición Meteorológica Seleccionada",
                fr: "Condition Météorologique Actuelle",
                de: "Aktuell ausgewählte Wetterbedingung",
                id: "Kondisi Cuaca yang Sedang Dipilih",
                vi: "Điều kiện thời tiết đang chọn",
                pt: "Condição Meteorológica Selecionada",
                ru: "Выбранное погодное явление",
                ar: "الظاهرة الجوية المحددة حالياً",
                hi: "वर्तमान में चुनी गई मौसम स्थिति",
              },
              lang,
            )}
          </span>
        </span>
        <span className="text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-700 dark:text-sky-300 font-bold shrink-0">
          WMO #{selectedWeatherCode}
        </span>
      </div>

      <div className="flex items-center gap-3 pt-1">
        <LocalImage
          src={matchedItem.dayIcon}
          alt={getItemName(matchedItem)}
          width={48}
          height={48}
          className="w-12 h-12 object-contain filter drop-shadow-md shrink-0"
          fallbackGlyph={matchedItem.emoji}
        />
        <div className="min-w-0">
          <h3 className="text-base font-extrabold text-foreground flex items-center gap-2">
            <span>{matchedItem.emoji}</span>
            <span className="truncate">{getItemName(matchedItem)}</span>
          </h3>
          <p className="text-xs text-sky-600 dark:text-sky-300 font-medium truncate">
            {tDict(matchedItem.categories, lang)}
          </p>
        </div>
      </div>

      <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed pt-1">
        {tDict(matchedItem.descriptions, lang)}
      </p>
    </div>
  );
}

export default GuideSpotlightCard;
