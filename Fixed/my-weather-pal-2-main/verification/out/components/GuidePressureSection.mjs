import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers.mjs";
export function GuidePressureSection({ topic, i18nLanguage }) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);
  if (topic !== "all" && topic !== "pressure") return null;
  return _jsxs("div", {
    className: "space-y-4",
    children: [
      _jsxs("h3", {
        className: "text-sm font-bold text-foreground flex items-center gap-2",
        children: [
          _jsx("span", { children: "\uD83E\uDDED" }),
          _jsx("span", {
            children: tDict(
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
            ),
          }),
        ],
      }),
      _jsxs("div", {
        className: "grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs",
        children: [
          _jsxs("div", {
            className: "p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5",
            children: [
              _jsxs("div", {
                className: "flex items-center gap-1.5 text-blue-500 font-bold",
                children: [
                  _jsx("span", { children: "\u2B07\uFE0F" }),
                  _jsx("span", { children: "Low Pressure (< 1008 hPa)" }),
                ],
              }),
              _jsx("p", {
                className: "text-muted-foreground leading-relaxed text-[11px]",
                children:
                  "Rising air cools and condenses moisture into thick clouds, precipitation, gusty winds, and stormy frontal systems.",
              }),
            ],
          }),
          _jsxs("div", {
            className: "p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5",
            children: [
              _jsxs("div", {
                className: "flex items-center gap-1.5 text-emerald-500 font-bold",
                children: [
                  _jsx("span", { children: "\u2194\uFE0F" }),
                  _jsx("span", { children: "Standard Mean (1013.25 hPa)" }),
                ],
              }),
              _jsx("p", {
                className: "text-muted-foreground leading-relaxed text-[11px]",
                children:
                  "Standard atmospheric sea-level datum. Stable transitions with balanced airflow and moderate seasonal conditions.",
              }),
            ],
          }),
          _jsxs("div", {
            className: "p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5",
            children: [
              _jsxs("div", {
                className: "flex items-center gap-1.5 text-amber-500 font-bold",
                children: [
                  _jsx("span", { children: "\u2B06\uFE0F" }),
                  _jsx("span", { children: "High Pressure (> 1020 hPa)" }),
                ],
              }),
              _jsx("p", {
                className: "text-muted-foreground leading-relaxed text-[11px]",
                children:
                  "Descending air creates atmospheric compression, preventing cloud formation and maintaining dry, sunny, and tranquil weather.",
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
export default GuidePressureSection;
