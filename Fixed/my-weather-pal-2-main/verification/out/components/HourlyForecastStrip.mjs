import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { cardVariants } from "../lib/cardUtils.mjs";
import { cn } from "../lib/utils.mjs";
export function HourlyForecastStrip({ weather, onOpenDetail, theme }) {
    const { t } = useTranslation();
    const { hourly } = weather;
    return (_jsxs("div", { className: cn("p-4", theme.card), children: [_jsxs("div", { className: "flex items-center justify-between mb-3 px-1", children: [_jsx("span", { className: cn("text-xs font-semibold uppercase tracking-wider", theme.label), children: t("hourly_forecast", "Hourly Forecast") }), _jsx("button", { type: "button", onClick: () => onOpenDetail(), className: cn("text-xs underline cursor-pointer hover:text-white", theme.muted), children: t("see_more", "24h Details →") })] }), _jsx("div", { className: "flex gap-3 overflow-x-auto pb-2 scrollbar-none", children: hourly?.slice(0, 24).map((h, i) => {
                    const hourLabel = i === 0 ? t("now", "Now") : h.time.slice(11, 16);
                    return (_jsxs("div", { role: "button", tabIndex: 0, 
                        // i is this hour's position in the same sliced list the detail modal
                        // builds (both `hourly.slice(0, 24)`), so the index lines up 1:1.
                        onClick: () => onOpenDetail(i), onKeyDown: (e) => {
                            // The tiles used to be plain divs: a keyboard user could not reach
                            // them at all. role/tabIndex make them focusable, and Enter or
                            // Space now opens the same detail this hour's card describes.
                            if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onOpenDetail(i);
                            }
                        }, className: cardVariants.hourlyItem(theme.style), children: [_jsx("span", { className: cn("text-[11px] font-medium mb-1", theme.muted), children: hourLabel }), _jsx("span", { className: "text-lg mb-1", "aria-hidden": "true", children: h.code >= 95 ? "⚡" : h.code >= 51 ? "🌧️" : h.code >= 1 ? "⛅" : "☀️" }), _jsxs("span", { className: cn("text-xs font-bold", theme.text), children: [Math.round(h.temp ?? 0), "\u00B0"] })] }, h.time || i));
                }) })] }));
}
export default HourlyForecastStrip;
