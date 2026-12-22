// src/components/GuideAQISection.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers";

interface GuideAQISectionProps {
  topic: string;
  i18nLanguage: string;
}

export function GuideAQISection({ topic, i18nLanguage }: GuideAQISectionProps) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);

  if (topic !== "all" && topic !== "aqi") return null;

  return (
    <div className="space-y-3 sm:space-y-4">
      <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
        <span className="shrink-0">🍃</span>
        <span className="truncate">
          {tDict(
            {
              en: "Air Quality Index (AQI) & PM2.5 Particulate Guide",
              th: "ดัชนีคุณภาพอากาศ (AQI) และระดับฝุ่นละออง PM2.5",
              ja: "大気質指数 (AQI) と PM2.5 微小粒子状物質基準",
              ko: "공기질 지수(AQI) 및 PM2.5 미세먼지 기준",
              zh: "空气质量指数 (AQI) 与 PM2.5 颗粒物等级",
              es: "Índice de Calidad del Aire (AQI) y PM2.5",
              fr: "Indice de Qualité de l'Air (IQA) & PM2.5",
              de: "Luftqualitätsindex (AQI) & PM2.5-Leitfaden",
              id: "Indeks Kualitas Udara (AQI) & Panduan PM2.5",
              vi: "Chỉ số Chất lượng Không khí (AQI) & Hạt bụi PM2.5",
              pt: "Índice de Qualidade do Ar (AQI) e Guia de PM2.5",
              ru: "Индекс качества воздуха (AQI) и частицы PM2.5",
              ar: "مؤشر جودة الهواء (AQI) وجسيمات PM2.5",
              hi: "वायु गुणवत्ता सूचकांक (AQI) और PM2.5 गाइड",
            },
            lang,
          )}
        </span>
      </h3>
      <div className="space-y-1.5 sm:space-y-2">
        {[
          {
            aqi: "0 – 50",
            pm: "< 12 µg/m³",
            grade: t("aqi_good", "Good"),
            color: "bg-emerald-500",
            desc: t(
              "aqi_desc_good",
              "Air quality is considered satisfactory, and air pollution poses little or no risk.",
            ),
          },
          {
            aqi: "51 – 100",
            pm: "12.1 – 35.4 µg/m³",
            grade: t("aqi_moderate", "Moderate"),
            color: "bg-yellow-500",
            desc: t(
              "aqi_desc_moderate",
              "Acceptable quality. Very small number of unusually sensitive individuals may experience minor symptoms.",
            ),
          },
          {
            aqi: "101 – 150",
            pm: "35.5 – 55.4 µg/m³",
            grade: t("aqi_unhealthy_sensitive", "Unhealthy for Sensitive Groups"),
            color: "bg-amber-500",
            desc: t(
              "aqi_desc_sensitive",
              "Children, elderly, and people with respiratory or heart disease should reduce prolonged outdoor exertion.",
            ),
          },
          {
            aqi: "151 – 200",
            pm: "55.5 – 150.4 µg/m³",
            grade: t("aqi_unhealthy", "Unhealthy"),
            color: "bg-red-500",
            desc: t(
              "aqi_desc_unhealthy",
              "Everyone may begin to experience health effects. Sensitive groups may experience more serious health effects. Wear N95 masks.",
            ),
          },
          {
            aqi: "201 – 300",
            pm: "150.5 – 250.4 µg/m³",
            grade: t("aqi_very_unhealthy", "Very Unhealthy"),
            color: "bg-purple-600",
            desc: t(
              "aqi_desc_very_unhealthy",
              "Health alert: everyone may experience more serious health effects. Avoid outdoor physical activities.",
            ),
          },
          {
            aqi: "301+",
            pm: "> 250.5 µg/m³",
            grade: t("aqi_hazardous", "Hazardous"),
            color: "bg-rose-950",
            desc: t(
              "aqi_desc_hazardous",
              "Health warnings of emergency conditions. The entire population is likely to be affected. Keep windows closed with HEPA purifiers.",
            ),
          },
        ].map((row) => (
          <div
            key={row.aqi}
            className="p-2.5 sm:p-3 rounded-2xl bg-card border border-border/60 flex items-center gap-2.5 sm:gap-3 text-xs sm:text-sm min-h-[44px]"
          >
            <span
              className={`${row.color} text-white font-bold px-2 py-1 rounded-xl text-center w-16 sm:w-20 shrink-0 text-[10px] sm:text-[11px]`}
            >
              {row.aqi}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                <p className="font-bold text-foreground truncate">{row.grade}</p>
                <span className="text-[9px] sm:text-[10px] text-muted-foreground font-mono shrink-0">
                  {row.pm}
                </span>
              </div>
              <p className="text-muted-foreground text-[10px] sm:text-[11px] leading-relaxed mt-0.5">
                {row.desc}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default GuideAQISection;
