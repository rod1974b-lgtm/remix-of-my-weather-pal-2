import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { describe } from "../lib/weather.mjs";
import { cardVariants } from "../lib/cardUtils.mjs";
import { cn } from "../lib/utils.mjs";
/** Same emoji ladder the row has always used, factored out so the two
 *  day/night lines can each show the condition that owns them. */
function condEmoji(code) {
    return code >= 95 ? "⚡" : code >= 51 ? "🌧️" : code >= 1 ? "⛅" : "☀️";
}
/** Rain total -> a short, unit-appropriate number: whole numbers when >= 10,
 *  one decimal below (a 4.2 mm drizzle should not read as "4 mm" or "5 mm"). */
function fmtRain(v) {
    return v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10);
}
export function DailyForecast({ weather, onOpenDetail, theme }) {
    const { t, i18n } = useTranslation();
    const { daily, unit } = weather;
    const rainUnit = unit === "imperial" ? "in" : "mm";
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
                    // Day/night split. A day whose hourly window had no daytime hour leaves
                    // `codeDay` absent (and no night hour leaves `codeNight` absent); the
                    // fallback rule reuses the day's overall `code` for that line so the
                    // user never sees "undefined" or a misleading "Clear".
                    const dayCode = d.codeDay ?? d.code;
                    const nightCode = d.codeNight ?? d.code;
                    const dayCond = describe(dayCode, t).label;
                    const nightCond = describe(nightCode, t).label;
                    const showRain = typeof d.rainSum === "number" && d.rainSum > 0;
                    const rainChip = showRain ? fmtRain(d.rainSum) + rainUnit : null;
                    return (_jsxs("div", { role: "button", tabIndex: 0, 
                        // Same slice the detail modal reads (`daily.slice(0, 7)`), so this
                        // row's index is the modal's index.
                        onClick: () => onOpenDetail(i), onKeyDown: (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onOpenDetail(i);
                            }
                        }, className: cardVariants.dailyItem(theme.style), children: [_jsx("span", { className: cn("text-xs font-medium w-14 shrink-0 self-start pt-0.5", theme.text), children: dayName }), _jsxs("div", { className: "flex-1 min-w-0 flex flex-col gap-0.5", children: [_jsxs("div", { className: cn("flex items-center gap-1 text-[10px] min-w-0", theme.text), children: [_jsx("span", { className: "shrink-0", "aria-hidden": "true", children: condEmoji(dayCode) }), _jsx("span", { className: cn("shrink-0 font-semibold", theme.muted), children: t("dnd_day", "Day") }), _jsx("span", { className: cn("truncate min-w-0", theme.faint), title: dayCond, children: dayCond }), _jsx("span", { className: cn("ml-auto shrink-0", theme.faint), children: t("dnd_up_to", "up to {{temp}}°", { temp: Math.round(d.max ?? 0) }) })] }), _jsxs("div", { className: cn("flex items-center gap-1 text-[10px] min-w-0", theme.text), children: [_jsx("span", { className: "shrink-0", "aria-hidden": "true", children: condEmoji(nightCode) }), _jsx("span", { className: cn("shrink-0 font-semibold", theme.muted), children: t("dnd_night", "Night") }), _jsx("span", { className: cn("truncate min-w-0", theme.faint), title: nightCond, children: nightCond }), _jsxs("span", { className: cn("ml-auto shrink-0", theme.faint), children: [t("dnd_down_to", "down to {{temp}}°", { temp: Math.round(d.min ?? 0) }), rainChip && (_jsxs("span", { className: cn("ml-1 shrink-0 font-medium", theme.text), "aria-hidden": "true", children: ["\uD83D\uDCA7", rainChip] }))] })] })] })] }, d.date));
                }) })] }));
}
export default DailyForecast;
