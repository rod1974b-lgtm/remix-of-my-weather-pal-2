import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers.mjs";
export function GuideAQISection({ topic, i18nLanguage }) {
    const { t, i18n } = useTranslation();
    const lang = getLang(i18nLanguage || i18n.language);
    if (topic !== "all" && topic !== "aqi")
        return null;
    return (_jsxs("div", { className: "space-y-4", children: [_jsxs("h3", { className: "text-sm font-bold text-foreground flex items-center gap-2", children: [_jsx("span", { children: "\uD83C\uDF43" }), _jsx("span", { children: tDict({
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
                        }, lang) })] }), _jsx("div", { className: "space-y-2", children: [
                    {
                        aqi: "0 – 50",
                        pm: "< 12 µg/m³",
                        grade: t("aqi_good", "Good"),
                        color: "bg-emerald-500",
                        desc: t("aqi_desc_good", "Air quality is considered satisfactory, and air pollution poses little or no risk."),
                    },
                    {
                        aqi: "51 – 100",
                        pm: "12.1 – 35.4 µg/m³",
                        grade: t("aqi_moderate", "Moderate"),
                        color: "bg-yellow-500",
                        desc: t("aqi_desc_moderate", "Acceptable quality. Very small number of unusually sensitive individuals may experience minor symptoms."),
                    },
                    {
                        aqi: "101 – 150",
                        pm: "35.5 – 55.4 µg/m³",
                        grade: t("aqi_unhealthy_sensitive", "Unhealthy for Sensitive Groups"),
                        color: "bg-amber-500",
                        desc: t("aqi_desc_sensitive", "Children, elderly, and people with respiratory or heart disease should reduce prolonged outdoor exertion."),
                    },
                    {
                        aqi: "151 – 200",
                        pm: "55.5 – 150.4 µg/m³",
                        grade: t("aqi_unhealthy", "Unhealthy"),
                        color: "bg-red-500",
                        desc: t("aqi_desc_unhealthy", "Everyone may begin to experience health effects. Sensitive groups may experience more serious health effects. Wear N95 masks."),
                    },
                    {
                        aqi: "201 – 300",
                        pm: "150.5 – 250.4 µg/m³",
                        grade: t("aqi_very_unhealthy", "Very Unhealthy"),
                        color: "bg-purple-600",
                        desc: t("aqi_desc_very_unhealthy", "Health alert: everyone may experience more serious health effects. Avoid outdoor physical activities."),
                    },
                    {
                        aqi: "301+",
                        pm: "> 250.5 µg/m³",
                        grade: t("aqi_hazardous", "Hazardous"),
                        color: "bg-rose-950",
                        desc: t("aqi_desc_hazardous", "Health warnings of emergency conditions. The entire population is likely to be affected. Keep windows closed with HEPA purifiers."),
                    },
                ].map((row) => (_jsxs("div", { className: "p-3 rounded-2xl bg-card border border-border/60 flex items-center gap-3 text-xs", children: [_jsx("span", { className: `${row.color} text-white font-bold px-2 py-1 rounded-xl text-center w-20 shrink-0 text-[11px]`, children: row.aqi }), _jsxs("div", { className: "flex-1 min-w-0", children: [_jsxs("div", { className: "flex items-center justify-between gap-2", children: [_jsx("p", { className: "font-bold text-foreground", children: row.grade }), _jsx("span", { className: "text-[10px] text-muted-foreground font-mono", children: row.pm })] }), _jsx("p", { className: "text-muted-foreground text-[11px] leading-relaxed mt-0.5", children: row.desc })] })] }, row.aqi))) })] }));
}
export default GuideAQISection;
