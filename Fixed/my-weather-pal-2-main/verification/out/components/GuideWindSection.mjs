import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { getLang, tDict } from "./WeatherGuideHelpers.mjs";
export function GuideWindSection({ topic, i18nLanguage }) {
    const { t, i18n } = useTranslation();
    const lang = getLang(i18nLanguage || i18n.language);
    if (topic !== "all" && topic !== "wind")
        return null;
    return (_jsxs("div", { className: "space-y-4", children: [_jsxs("h3", { className: "text-sm font-bold text-foreground flex items-center gap-2", children: [_jsx("span", { children: "\uD83D\uDCA8" }), _jsx("span", { children: tDict({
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
                        }, lang) })] }), _jsx("div", { className: "space-y-2", children: [
                    {
                        force: "0 - 1",
                        speed: "< 5 km/h",
                        name: t("wind_band_calm", "Calm / Light Air"),
                        desc: t("wind_desc_calm", "Smoke rises vertically. Leaves are motionless. Water surface is mirror-smooth."),
                    },
                    {
                        force: "2 - 3",
                        speed: "6 - 19 km/h",
                        name: t("wind_band_light_breeze", "Light to Gentle Breeze"),
                        desc: t("wind_desc_light_breeze", "Wind felt on face. Leaves rustle gently. Ordinary wind vanes moved by breeze."),
                    },
                    {
                        force: "4 - 5",
                        speed: "20 - 38 km/h",
                        name: t("wind_band_moderate", "Moderate to Fresh Breeze"),
                        desc: t("wind_desc_moderate", "Small trees begin to sway. Dust and loose paper raised. Crested wavelets on inland waters."),
                    },
                    {
                        force: "6 - 7",
                        speed: "39 - 61 km/h",
                        name: t("wind_band_strong", "Strong Breeze to Near Gale"),
                        desc: t("wind_desc_strong", "Large branches in motion. Whistling heard in telegraph wires. Umbrellas used with difficulty."),
                    },
                    {
                        force: "8 - 9",
                        speed: "62 - 88 km/h",
                        name: t("wind_band_gale", "Gale to Severe Gale"),
                        desc: t("wind_desc_gale", "Twigs break off trees. Progress generally impeded. Slight structural damage occurs."),
                    },
                    {
                        force: "10+",
                        speed: "> 89 km/h",
                        name: t("wind_band_storm", "Storm to Hurricane Force"),
                        desc: t("wind_desc_storm", "Trees uprooted. Considerable structural damage. Widespread power outages and destruction."),
                    },
                ].map((b) => (_jsxs("div", { className: "p-3 rounded-2xl bg-card border border-border/60 flex items-center gap-3 text-xs", children: [_jsxs("span", { className: "bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold px-2 py-1 rounded-xl text-center w-16 shrink-0 text-[11px]", children: ["Force ", b.force] }), _jsxs("div", { className: "flex-1 min-w-0", children: [_jsxs("div", { className: "flex items-center justify-between gap-2", children: [_jsx("p", { className: "font-bold text-foreground", children: b.name }), _jsx("span", { className: "text-[10px] text-muted-foreground font-mono", children: b.speed })] }), _jsx("p", { className: "text-muted-foreground text-[11px] leading-relaxed mt-0.5", children: b.desc })] })] }, b.force))) })] }));
}
export default GuideWindSection;
