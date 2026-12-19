import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
export function HourlyForecastStripLegacy({ weather, onOpenDetail, theme, }) {
    const { t } = useTranslation();
    const { hourly } = weather;
    return (_jsxs("div", { className: `p-4 ${theme.card}`, children: [_jsxs("div", { className: "flex items-center justify-between mb-3 px-1", children: [_jsx("span", { className: `text-xs font-semibold uppercase tracking-wider ${theme.label}`, children: t("hourly_forecast", "Hourly Forecast") }), _jsx("button", { type: "button", onClick: onOpenDetail, className: "text-xs underline cursor-pointer", children: t("see_more", "24h Details →") })] }), _jsx("div", { className: "flex gap-3 overflow-x-auto pb-2 scrollbar-none", children: hourly?.slice(0, 24).map((h, i) => {
                    const hourLabel = i === 0 ? t("now", "Now") : h.time.slice(11, 16);
                    return (_jsxs("div", { onClick: onOpenDetail, className: "flex flex-col items-center min-w-[56px] py-2 px-1.5 rounded-xl cursor-pointer", children: [_jsx("span", { className: `text-[11px] font-medium mb-1 ${theme.muted}`, children: hourLabel }), _jsx("span", { className: "text-lg mb-1", "aria-hidden": "true", children: h.code >= 95 ? "⚡" : h.code >= 51 ? "🌧️" : h.code >= 1 ? "⛅" : "☀️" }), _jsxs("span", { className: `text-xs font-bold ${theme.text}`, children: [Math.round(h.temp ?? 0), "\u00B0"] })] }, h.time || i));
                }) })] }));
}
