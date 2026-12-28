// src/components/GuideHumiditySection.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers";

interface GuideHumiditySectionProps {
  topic: string;
  i18nLanguage: string;
}

export function GuideHumiditySection({ topic, i18nLanguage }: GuideHumiditySectionProps) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);

  if (topic !== "all" && topic !== "humidity") return null;

  return (
    <div className="space-y-3 sm:space-y-4">
      <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
        <span className="shrink-0">💧</span>
        <span className="truncate">
          {tDict(
            {
              en: "Relative Humidity & Dew Point Comfort Scale",
              th: "ความชื้นสัมพัทธ์และจุดน้ำค้างบอกระดับความสบายตัว",
              ja: "相対湿度と露点温度の快適度指標",
              ko: "상대습도 및 이슬점 쾌적 지수",
              zh: "相对湿度与露点舒适度标准",
              es: "Humedad Relativa y Punto de Rocío",
              fr: "Humidité Relative & Confort du Point de Rosée",
              de: "Relative Feuchtigkeit & Taupunkt-Komfort",
              id: "Kelembaban Relatif & Skala Kenyamanan Titik Embun",
              vi: "Độ ẩm Tương đối & Thang đo Điểm sương Thoải mái",
              pt: "Umidade Relativa e Escala de Conforto do Ponto de Orvalho",
              ru: "Относительная влажность и точка росы",
              ar: "الرطوبة النسبية ومقياس راحة نقطة الندى",
              hi: "सापेक्ष आर्द्रता और ओस बिंदु आराम पैमाना",
            },
            lang,
          )}
        </span>
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 text-xs sm:text-sm">
        <div className="p-3 sm:p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5">
          <h4 className="font-bold text-foreground flex items-center gap-1.5">
            <span>💧</span>
            <span>{t("humidity_relative_label", "Relative Humidity (%)")}</span>
          </h4>
          <p className="text-muted-foreground text-[11px] leading-relaxed">
            {t(
              "humidity_relative_desc",
              "Percentage of moisture the air holds relative to its maximum capacity at that specific temperature. 35%–55% is ideal for indoor health and respiratory comfort.",
            )}
          </p>
        </div>

        <div className="p-3 sm:p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5">
          <h4 className="font-bold text-foreground flex items-center gap-1.5">
            <span>🌡️</span>
            <span>{t("humidity_dew_point_label", "Dew Point Temperature")}</span>
          </h4>
          <p className="text-muted-foreground text-[11px] leading-relaxed">
            {t(
              "humidity_dew_point_desc",
              "The true measure of atmospheric mugginess. A dew point below 15°C feels dry and crisp; 16°C–20°C feels comfortable; above 21°C feels oppressive and tropical.",
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

export default GuideHumiditySection;
