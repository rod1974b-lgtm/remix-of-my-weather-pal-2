import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { describe } from "../lib/weather.mjs";
import { cardVariants } from "../lib/cardUtils.mjs";
import { cn } from "../lib/utils.mjs";
export function DailyForecast({ weather, onOpenDetail, theme }) {
    const { t, i18n } = useTranslation();
    const { daily } = weather;
    return (_jsxs("div", { className: cn("p-4", theme.card), children: [_jsxs("div", { className: "flex items-center justify-between mb-3 px-1", children: [_jsx("span", { className: cn("text-xs font-semibold uppercase tracking-wider", theme.label), children: t("7_day_forecast", "7-Day Forecast") }), _jsx("button", { type: "button", onClick: () => onOpenDetail(), className: cn("text-xs underline cursor-pointer hover:text-white", theme.muted), children: t("see_more", "Details →") })] }), _jsx("div", { className: "space-y-2", children: daily?.slice(0, 7).map((d, i) => {
                    // Open-Meteo's `date` is a LOCAL calendar date at the weather location.
                    // Parsing with T12:00:00Z (UTC noon) and formatting in UTC gives the correct
                    // weekday for the forecast day, regardless of the user's timezone.
                    // Using device locale (undefined) previously gave English names on non-English devices.
                    const dateObj = new Date(`${d.date}T12:00:00Z`);
                    const dayName = i === 0
                        ? t("today", "Today")
                        : dateObj.toLocaleDateString(i18n.language || "en", {
                            weekday: "short",
                            timeZone: "UTC",
                        });
                    const condName = describe(d.code, t).label;
                    return (_jsxs("div", { role: "button", tabIndex: 0, 
                        // Same slice the detail modal reads (`daily.slice(0, 7)`), so this
                        // row's index is the modal's index.
                        onClick: () => onOpenDetail(i), onKeyDown: (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onOpenDetail(i);
                            }
                        }, className: cardVariants.dailyItem(theme.style), children: [_jsx("span", { className: cn("text-xs font-medium w-16", theme.text), children: dayName }), _jsxs("div", { className: "flex items-center gap-2 flex-1 justify-center", children: [_jsx("span", { className: "text-base", "aria-hidden": "true", children: d.code >= 95 ? "⚡" : d.code >= 51 ? "🌧️" : d.code >= 1 ? "⛅" : "☀️" }), _jsx("span", { className: cn("text-xs hidden sm:inline truncate max-w-[100px]", theme.faint), children: condName })] }), _jsxs("div", { className: cn("text-xs font-semibold space-x-2 text-right w-20", theme.text), children: [_jsxs("span", { children: [Math.round(d.max ?? 0), "\u00B0"] }), _jsxs("span", { className: cn("", theme.faint), children: [Math.round(d.min ?? 0), "\u00B0"] })] })] }, d.date));
                }) })] }));
}
export default DailyForecast;
