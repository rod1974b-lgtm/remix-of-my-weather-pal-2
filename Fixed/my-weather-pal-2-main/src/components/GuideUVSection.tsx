// src/components/GuideUVSection.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers";

interface GuideUVSectionProps {
  topic: string;
  i18nLanguage: string;
}

export function GuideUVSection({ topic, i18nLanguage }: GuideUVSectionProps) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);

  if (topic !== "all" && topic !== "uv") return null;

  return (
    <div className="space-y-3 sm:space-y-4">
      <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
        <span className="shrink-0">🧴</span>
        <span className="truncate">
          {tDict(
            {
              en: "WHO UV Index Scale & Photoprotection Guidelines",
              th: "ดัชนียูวี (WHO UV Index) และแนวทางปกป้องผิว",
              ja: "WHO 紫外線指数 (UV) と日焼け予防基準",
              ko: "WHO 자외선(UV) 지수 및 피부 보호 지침",
              zh: "WHO 紫外线指数与防晒防护标准",
              es: "Índice UV de la OMS y Protección Solar",
              fr: "Indice UV OMS et Protection Solaire",
              de: "WHO UV-Index-Skala & Sonnenschutzrichtlinien",
              id: "Skala Indeks UV WHO & Pedoman Perlindungan Kulit",
              vi: "Thang đo Chỉ số UV của WHO & Hướng dẫn Chống nắng",
              pt: "Escala de Índice UV da OMS e Proteção Solar",
              ru: "Шкала УФ-индекса ВОЗ и защита от солнца",
              ar: "مقياس مؤشر الأشعة فوق البنفسجية وإرشادات الوقاية",
              hi: "WHO यूवी इंडेक्स और त्वचा सुरक्षा गाइडलाइन",
            },
            lang,
          )}
        </span>
      </h3>
      <div className="space-y-1.5 sm:space-y-2">
        {[
          {
            range: "0 – 2",
            level: t("uv_low", "Low"),
            color: "bg-emerald-500",
            text: t(
              "uv_advice_low",
              "Minimal sun hazard. Safe to stay outside without sunscreen unless near reflective water or snow.",
            ),
          },
          {
            range: "3 – 5",
            level: t("uv_moderate", "Moderate"),
            color: "bg-yellow-500",
            text: t(
              "uv_advice_moderate",
              "Moderate risk of harm. Wear a hat, sunglasses, and apply SPF 30+ sunscreen if outdoors for extended periods.",
            ),
          },
          {
            range: "6 – 7",
            level: t("uv_high", "High"),
            color: "bg-amber-500",
            text: t(
              "uv_advice_high",
              "High risk of skin damage. Seek shade during midday hours (10 AM - 4 PM), wear protective clothing, reapply sunscreen every 2 hours.",
            ),
          },
          {
            range: "8 – 10",
            level: t("uv_very_high", "Very High"),
            color: "bg-red-500",
            text: t(
              "uv_advice_very_high",
              "Very high risk. Unprotected skin can burn in 10-15 minutes. Minimize midday sun exposure completely.",
            ),
          },
          {
            range: "11+",
            level: t("uv_extreme", "Extreme"),
            color: "bg-purple-600",
            text: t(
              "uv_advice_extreme",
              "Extreme hazard. Take all precautions: stay indoors where possible, wear wide-brim hats, UV400 eyewear, and maximum protection.",
            ),
          },
        ].map((uv) => (
          <div
            key={uv.range}
            className="p-2.5 sm:p-3 rounded-2xl bg-card border border-border/60 flex items-center gap-2.5 sm:gap-3 text-xs sm:text-sm min-h-[44px]"
          >
            <span
              className={`${uv.color} text-white font-bold px-2 py-1 rounded-xl text-center w-14 sm:w-16 shrink-0`}
            >
              {uv.range}
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-foreground">{uv.level}</p>
              <p className="text-muted-foreground text-[10px] sm:text-[11px] leading-relaxed">
                {uv.text}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default GuideUVSection;
