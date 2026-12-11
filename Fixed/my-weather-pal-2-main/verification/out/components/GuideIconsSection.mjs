import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { getLang, tDict, iconCatalog } from "./WeatherGuideHelpers.mjs";
import { LocalImage } from "./LocalImage.mjs";
export function GuideIconsSection({ topic, selectedWeatherCode, i18nLanguage }) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);
  if (topic !== "all" && topic !== "icons") return null;
  const getItemName = (item) => {
    if (item.nameKey) {
      const translated = t(item.nameKey);
      if (translated && translated !== item.nameKey) return translated;
    }
    return tDict(item.names, lang);
  };
  return _jsxs("div", {
    className: "space-y-4",
    children: [
      _jsxs("div", {
        className: "flex items-center justify-between",
        children: [
          _jsxs("h3", {
            className: "text-sm font-bold text-foreground flex items-center gap-2",
            children: [
              _jsx("span", { children: "\uD83C\uDF24\uFE0F" }),
              _jsx("span", {
                children: tDict(
                  {
                    en: "WMO Global Icon Standard & Watercolor Legend",
                    th: "มาตรฐานสัญลักษณ์สภาพอากาศโลก (WMO) & งานสีน้ำ",
                    ja: "WMO世界気象シンボル規格と水彩凡例",
                    ko: "WMO 세계 기상 기호 표준 및 수채화 범례",
                    zh: "世界气象组织 (WMO) 图标标准与水彩图例",
                    es: "Estándar Global de Iconos WMO y Acuarela",
                    fr: "Norme Mondiale des Icônes OMM et Aquarelle",
                    de: "Globaler WMO-Symbolstandard & Aquarell-Legende",
                    id: "Standar Ikon WMO & Legenda Cat Air",
                    vi: "Tiêu chuẩn Biểu tượng WMO & Tranh màu nước",
                    pt: "Padrão Global de Ícones WMO e Aquarela",
                    ru: "Глобальный стандарт значков ВМО и акварельная легенда",
                    ar: "معيار المنظمة العالمية للأرصاد WMO ورموز الألوان المائية",
                    hi: "WMO वैश्विक आइकन मानक और जलरंग किंवदंती",
                  },
                  lang,
                ),
              }),
            ],
          }),
          _jsxs("span", {
            className: "text-xs text-muted-foreground font-normal",
            children: [
              "(",
              iconCatalog.length,
              " ",
              tDict({ en: "conditions", th: "สภาพอากาศ" }, lang),
              ")",
            ],
          }),
        ],
      }),
      _jsx("div", {
        className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
        children: iconCatalog.map((item) => {
          const isSelected =
            selectedWeatherCode !== undefined && item.wmoCodes?.includes(selectedWeatherCode);
          return _jsxs(
            "div",
            {
              className: `p-3 rounded-2xl border transition-all flex items-start gap-3 ${
                isSelected
                  ? "border-sky-500 bg-sky-500/10 shadow-xs"
                  : "border-border/60 bg-card/60 hover:border-border hover:bg-card"
              }`,
              children: [
                _jsx(LocalImage, {
                  src: item.dayIcon,
                  alt: getItemName(item),
                  width: 40,
                  height: 40,
                  className: "w-10 h-10 object-contain shrink-0 mt-0.5",
                }),
                _jsxs("div", {
                  className: "min-w-0 flex-1 space-y-1",
                  children: [
                    _jsxs("div", {
                      className: "flex items-center justify-between gap-1",
                      children: [
                        _jsxs("h4", {
                          className:
                            "text-xs font-bold text-foreground truncate flex items-center gap-1.5",
                          children: [
                            _jsx("span", { children: item.emoji }),
                            _jsx("span", { children: getItemName(item) }),
                          ],
                        }),
                        item.wmoCodes &&
                          item.wmoCodes.length > 0 &&
                          _jsxs("span", {
                            className: "text-[10px] text-muted-foreground font-mono shrink-0",
                            children: ["WMO ", item.wmoCodes.join(",")],
                          }),
                      ],
                    }),
                    _jsx("p", {
                      className: "text-[11px] text-muted-foreground leading-relaxed line-clamp-2",
                      children: tDict(item.descriptions, lang),
                    }),
                  ],
                }),
              ],
            },
            item.code,
          );
        }),
      }),
    ],
  });
}
export default GuideIconsSection;
