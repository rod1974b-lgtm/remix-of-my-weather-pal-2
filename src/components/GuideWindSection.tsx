// src/components/GuideWindSection.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers";

interface GuideWindSectionProps {
  topic: string;
  i18nLanguage: string;
}

export function GuideWindSection({ topic, i18nLanguage }: GuideWindSectionProps) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);

  if (topic !== "all" && topic !== "wind") return null;

  return (
    <div className="space-y-3 sm:space-y-4">
      <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
        <span className="shrink-0">💨</span>
        <span className="truncate">
          {tDict(
            {
              en: "Beaufort Wind Force Scale",
              th: "มาตราโบฟอร์ตบอกระดับความแรงของลม (Beaufort Scale)",
              ja: "ビューフォート風力階級表",
              ko: "보퍼트 풍력 계급표",
              zh: "蒲福风力等级与自然观测",
              es: "Escala de Fuerza del Viento Beaufort",
              fr: "Échelle de Beaufort de la Force du Vent",
              de: "Beaufort-Windstärkeskala",
              id: "Skala Kekuatan Angin Beaufort",
              vi: "Thang đo Sức gió Beaufort",
              pt: "Escala de Força dos Ventos de Beaufort",
              ru: "Шкала силы ветра Бофорта",
              ar: "مقياس بوفورت لقوة الرياح",
              hi: "ब्यूफोर्ट पवन शक्ति पैमाना",
            },
            lang,
          )}
        </span>
      </h3>
      <div className="space-y-1.5 sm:space-y-2">
        {[
          {
            force: "0 - 1",
            speed: "< 5 km/h",
            name: t("wind_band_calm", "Calm / Light Air"),
            desc: t(
              "wind_desc_calm",
              "Smoke rises vertically. Leaves are motionless. Water surface is mirror-smooth.",
            ),
          },
          {
            force: "2 - 3",
            speed: "6 - 19 km/h",
            name: t("wind_band_light_breeze", "Light to Gentle Breeze"),
            desc: t(
              "wind_desc_light_breeze",
              "Wind felt on face. Leaves rustle gently. Ordinary wind vanes moved by breeze.",
            ),
          },
          {
            force: "4 - 5",
            speed: "20 - 38 km/h",
            name: t("wind_band_moderate", "Moderate to Fresh Breeze"),
            desc: t(
              "wind_desc_moderate",
              "Small trees begin to sway. Dust and loose paper raised. Crested wavelets on inland waters.",
            ),
          },
          {
            force: "6 - 7",
            speed: "39 - 61 km/h",
            name: t("wind_band_strong", "Strong Breeze to Near Gale"),
            desc: t(
              "wind_desc_strong",
              "Large branches in motion. Whistling heard in telegraph wires. Umbrellas used with difficulty.",
            ),
          },
          {
            force: "8 - 9",
            speed: "62 - 88 km/h",
            name: t("wind_band_gale", "Gale to Severe Gale"),
            desc: t(
              "wind_desc_gale",
              "Twigs break off trees. Progress generally impeded. Slight structural damage occurs.",
            ),
          },
          {
            force: "10+",
            speed: "> 89 km/h",
            name: t("wind_band_storm", "Storm to Hurricane Force"),
            desc: t(
              "wind_desc_storm",
              "Trees uprooted. Considerable structural damage. Widespread power outages and destruction.",
            ),
          },
        ].map((b) => (
          <div
            key={b.force}
            className="p-2.5 sm:p-3 rounded-2xl bg-card border border-border/60 flex items-center gap-2.5 sm:gap-3 text-xs sm:text-sm min-h-[44px]"
          >
            <span className="bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold px-2 py-1 rounded-xl text-center w-14 sm:w-16 shrink-0 text-[10px] sm:text-[11px]">
              Force {b.force}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                <p className="font-bold text-foreground truncate">{b.name}</p>
                <span className="text-[9px] sm:text-[10px] text-muted-foreground font-mono shrink-0">
                  {b.speed}
                </span>
              </div>
              <p className="text-muted-foreground text-[10px] sm:text-[11px] leading-relaxed mt-0.5">
                {b.desc}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default GuideWindSection;
