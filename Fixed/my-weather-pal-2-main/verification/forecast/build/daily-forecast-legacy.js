import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
export function DailyForecastLegacy({ weather, onOpenDetail, theme }) {
    const { t } = useTranslation();
    const { daily } = weather;
    return (_jsxs("div", { className: `p-4 ${theme.card}`, children: [_jsxs("div", { className: "flex items-center justify-between mb-3 px-1", children: [_jsx("span", { className: `text-xs font-semibold uppercase tracking-wider ${theme.label}`, children: t("7_day_forecast", "7-Day Forecast") }), _jsx("button", { type: "button", onClick: onOpenDetail, className: "text-xs underline cursor-pointer", children: t("see_more", "Details →") })] }), _jsx("div", { className: "space-y-2", children: daily
                    ?.slice(0, 7)
                    .map((d, i) => (_jsxs("div", { onClick: onOpenDetail, className: "flex items-center justify-between py-2 px-2.5 rounded-xl cursor-pointer", children: [_jsx("span", { className: `text-xs font-medium w-16 ${theme.text}`, children: i === 0 ? t("today", "Today") : d.date }), _jsx("span", { className: "text-base", "aria-hidden": "true", children: d.code >= 95 ? "⚡" : d.code >= 51 ? "🌧️" : d.code >= 1 ? "⛅" : "☀️" }), _jsxs("span", { className: `text-xs font-semibold ${theme.text}`, children: [_jsxs("span", { children: [Math.round(d.max ?? 0), "\u00B0"] }), _jsxs("span", { children: [Math.round(d.min ?? 0), "\u00B0"] })] })] }, d.date))) })] }));
}
