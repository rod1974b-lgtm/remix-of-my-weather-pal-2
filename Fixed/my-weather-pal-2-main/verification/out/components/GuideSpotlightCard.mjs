import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers.mjs";
import { LocalImage } from "./LocalImage.mjs";
export function GuideSpotlightCard({ matchedItem, selectedWeatherCode, i18nLanguage }) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);
  if (!matchedItem) return null;
  const getItemName = (item) => {
    if (item.nameKey) {
      const translated = t(item.nameKey);
      if (translated && translated !== item.nameKey) return translated;
    }
    return tDict(item.names, lang);
  };
  return _jsxs("div", {
    className:
      "p-4 sm:p-5 rounded-2xl border-2 border-sky-500/40 bg-sky-500/10 dark:bg-sky-500/5 space-y-3",
    children: [
      _jsxs("div", {
        className: "flex items-center justify-between",
        children: [
          _jsxs("span", {
            className:
              "text-xs font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider flex items-center gap-1.5",
            children: [
              _jsx("span", { children: "\uD83C\uDFAF" }),
              _jsx("span", {
                children: tDict(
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
                ),
              }),
            ],
          }),
          _jsxs("span", {
            className:
              "text-[11px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-700 dark:text-sky-300 font-bold",
            children: ["WMO #", selectedWeatherCode],
          }),
        ],
      }),
      _jsxs("div", {
        className: "flex items-center gap-3.5 pt-1",
        children: [
          _jsx(LocalImage, {
            src: matchedItem.dayIcon,
            alt: getItemName(matchedItem),
            width: 56,
            height: 56,
            className: "w-14 h-14 object-contain filter drop-shadow-md",
          }),
          _jsxs("div", {
            children: [
              _jsxs("h3", {
                className:
                  "text-base sm:text-lg font-extrabold text-foreground flex items-center gap-2",
                children: [
                  _jsx("span", { children: matchedItem.emoji }),
                  _jsx("span", { children: getItemName(matchedItem) }),
                ],
              }),
              _jsx("p", {
                className: "text-xs text-sky-600 dark:text-sky-300 font-medium",
                children: tDict(matchedItem.categories, lang),
              }),
            ],
          }),
        ],
      }),
      _jsx("p", {
        className: "text-xs sm:text-sm text-foreground/90 leading-relaxed pt-1",
        children: tDict(matchedItem.descriptions, lang),
      }),
    ],
  });
}
export default GuideSpotlightCard;
