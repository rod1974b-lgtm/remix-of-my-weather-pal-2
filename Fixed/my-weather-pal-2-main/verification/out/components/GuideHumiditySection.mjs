import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers.mjs";
export function GuideHumiditySection({ topic, i18nLanguage }) {
  const { t, i18n } = useTranslation();
  const lang = getLang(i18nLanguage || i18n.language);
  if (topic !== "all" && topic !== "humidity") return null;
  return _jsxs("div", {
    className: "space-y-4",
    children: [
      _jsxs("h3", {
        className: "text-sm font-bold text-foreground flex items-center gap-2",
        children: [
          _jsx("span", { children: "\uD83D\uDCA7" }),
          _jsx("span", {
            children: tDict(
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
            ),
          }),
        ],
      }),
      _jsxs("div", {
        className: "grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs",
        children: [
          _jsxs("div", {
            className: "p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5",
            children: [
              _jsxs("h4", {
                className: "font-bold text-foreground flex items-center gap-1.5",
                children: [
                  _jsx("span", { children: "\uD83D\uDCA7" }),
                  _jsx("span", { children: "Relative Humidity (%)" }),
                ],
              }),
              _jsx("p", {
                className: "text-muted-foreground text-[11px] leading-relaxed",
                children:
                  "Percentage of moisture the air holds relative to its maximum capacity at that specific temperature. 35%\u201355% is ideal for indoor health and respiratory comfort.",
              }),
            ],
          }),
          _jsxs("div", {
            className: "p-3.5 rounded-2xl bg-card border border-border/60 space-y-1.5",
            children: [
              _jsxs("h4", {
                className: "font-bold text-foreground flex items-center gap-1.5",
                children: [
                  _jsx("span", { children: "\uD83C\uDF21\uFE0F" }),
                  _jsx("span", { children: "Dew Point Temperature" }),
                ],
              }),
              _jsx("p", {
                className: "text-muted-foreground text-[11px] leading-relaxed",
                children:
                  "The true measure of atmospheric mugginess. A dew point below 15\u00B0C feels dry and crisp; 16\u00B0C\u201320\u00B0C feels comfortable; above 21\u00B0C feels oppressive and tropical.",
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
export default GuideHumiditySection;
