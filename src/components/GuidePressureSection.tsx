// src/components/GuidePressureSection.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers";

interface GuidePressureSectionProps {
  topic: string;
  i18nLanguage: string;
}

export function GuidePressureSection({ topic, i18nLanguage }: GuidePressureSectionProps) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);

  if (topic !== "all" && topic !== "pressure") return null;

  return (
    <div className="space-y-3 sm:space-y-4">
      <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
        <span className="shrink-0">🧭</span>
        <span className="truncate">
          {tDict(
            {
              en: "Barometric Pressure Dynamics (hPa)",
              th: "พลศาสตร์ความกดอากาศ (hPa)",
              ja: "気圧の変動と天候変化 (hPa)",
              ko: "기압 변동과 기상 예측 (hPa)",
              zh: "气压变化动力学 (hPa)",
              es: "Dinámica de la Presión Barométrica (hPa)",
              fr: "Dynamique de la Pression Barométrique (hPa)",
              de: "Dynamik des Luftdrucks (hPa)",
              id: "Dinamika Tekanan Barometrik (hPa)",
              vi: "Động lực học áp suất khí quyển (hPa)",
              pt: "Dinâmica da Pressão Barométrica (hPa)",
              ru: "Динамика барометрического давления (гПа)",
              ar: "ديناميكيات الضغط الجوي (hPa)",
              hi: "वायुमंडलीय दबाव गतिशीलता (hPa)",
            },
            lang,
          )}
        </span>
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 text-xs sm:text-sm">
        <div className="p-3 sm:p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5">
          <div className="flex items-center gap-1.5 text-blue-500 font-bold">
            <span>⬇️</span>
            <span>{t("pressure_low_label", "Low Pressure (< 1008 hPa)")}</span>
          </div>
          <p className="text-muted-foreground leading-relaxed text-[11px]">
            {t(
              "pressure_low_desc",
              "Rising air cools and condenses moisture into thick clouds, precipitation, gusty winds, and stormy frontal systems.",
            )}
          </p>
        </div>

        <div className="p-3 sm:p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5">
          <div className="flex items-center gap-1.5 text-emerald-500 font-bold">
            <span>↔️</span>
            <span>{t("pressure_mean_label", "Standard Mean (1013.25 hPa)")}</span>
          </div>
          <p className="text-muted-foreground leading-relaxed text-[11px]">
            {t(
              "pressure_mean_desc",
              "Standard atmospheric sea-level datum. Stable transitions with balanced airflow and moderate seasonal conditions.",
            )}
          </p>
        </div>

        <div className="p-3 sm:p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5">
          <div className="flex items-center gap-1.5 text-amber-500 font-bold">
            <span>⬆️</span>
            <span>{t("pressure_high_label", "High Pressure (> 1020 hPa)")}</span>
          </div>
          <p className="text-muted-foreground leading-relaxed text-[11px]">
            {t(
              "pressure_high_desc",
              "Descending air creates atmospheric compression, preventing cloud formation and maintaining dry, sunny, and tranquil weather.",
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

export default GuidePressureSection;
