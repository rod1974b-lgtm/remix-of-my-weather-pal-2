// src/components/GuideIconsSection.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { getLang, tDict, iconCatalog } from "./WeatherGuideHelpers";
import { LocalImage } from "./LocalImage";
import type { IconGuideItem } from "./WeatherGuideTypes";

interface GuideIconsSectionProps {
  topic: string;
  selectedWeatherCode: number | undefined;
  i18nLanguage: string;
}

export function GuideIconsSection({
  topic,
  selectedWeatherCode,
  i18nLanguage,
}: GuideIconsSectionProps) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);

  if (topic !== "all" && topic !== "icons") return null;

  const getItemName = (item: IconGuideItem): string => {
    if (item.nameKey) {
      const translated = t(item.nameKey);
      if (translated && translated !== item.nameKey) return translated;
    }
    return tDict(item.names, lang);
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
          <span className="shrink-0">🌤️</span>
          <span className="truncate">
            {tDict(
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
            )}
          </span>
        </h3>
        <span className="text-xs text-muted-foreground font-normal">
          ({iconCatalog.length}{" "}
          {tDict(
            {
              en: "conditions",
              th: "สภาพอากาศ",
              ja: "天候",
              ko: "상태",
              zh: "种天气",
              es: "condiciones",
              fr: "conditions",
              de: "Wetterlagen",
              id: "kondisi",
              vi: "trạng thái",
              pt: "condições",
              ru: "условий",
              ar: "حالة طقس",
              hi: "स्थिति",
            },
            lang,
          )}
          )
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
        {iconCatalog.map((item) => {
          const isSelected =
            selectedWeatherCode !== undefined && item.wmoCodes?.includes(selectedWeatherCode);
          return (
            <div
              key={item.code}
              className={`p-3 rounded-2xl border transition-all flex items-start gap-3 ${
                isSelected
                  ? "border-sky-500 bg-sky-500/10 shadow-xs"
                  : "border-border/60 bg-card/60 hover:border-border hover:bg-card"
              }`}
            >
              <LocalImage
                src={item.dayIcon}
                alt={getItemName(item)}
                width={40}
                height={40}
                className="w-10 h-10 object-contain shrink-0 mt-0.5"
                fallbackGlyph={item.emoji}
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="text-xs font-bold text-foreground truncate flex items-center gap-1.5">
                    <span>{item.emoji}</span>
                    <span>{getItemName(item)}</span>
                  </h4>
                  {item.wmoCodes && item.wmoCodes.length > 0 && (
                    <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                      WMO {item.wmoCodes.join(",")}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                  {tDict(item.descriptions, lang)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default GuideIconsSection;
