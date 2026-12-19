import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { cn } from "../lib/utils.mjs";
/**
 * The when-line.
 *
 * It renders clock digits, an arrow, an up/down glyph and — the only words in
 * it — either the `today` or the `now` key. Both exist in all 14 locales
 * (verified against src/locales/*.ts). No new English-only wording is invented
 * here, because an invented label in a safety banner is untranslated in 13 of
 * the 14 languages the app ships. ▲ is the day's forecast high (heat), ▼ the
 * forecast low (cold); DailyForecast already uses bare ° numbers the same way.
 */
function TimingLine({ timing, t, }) {
    if (!timing)
        return null;
    let content;
    if (timing.windowFrom) {
        const range = timing.windowTo && timing.windowTo !== timing.windowFrom
            ? `${timing.windowFrom} → ${timing.windowTo}`
            : timing.windowFrom;
        content = _jsx("span", { children: range });
    }
    else if (timing.forecastExtreme) {
        content = (_jsxs(_Fragment, { children: [_jsx("span", { children: t("today", "Today") }), _jsx("span", { "aria-hidden": "true", children: timing.forecastExtremeKind === "low" ? "▼" : "▲" }), _jsx("span", { children: timing.forecastExtreme })] }));
    }
    else {
        content = _jsx("span", { children: t("now", "Now") });
    }
    return (_jsxs("p", { className: "text-[10px] font-bold tracking-wide mt-1 flex items-center gap-1 text-white/95", children: [_jsx("span", { "aria-hidden": "true", children: "\uD83D\uDD50" }), content] }));
}
/**
 * The safety line. `advice` is the resolved text: the authority's own instruction
 * for an official bulletin, otherwise the translated hazard advice. Rendered as
 * a labelled block rather than an italic afterthought.
 */
function SafetyLine({ advice }) {
    return (_jsx("div", { className: "mt-2 rounded-xl bg-black/25 border border-white/15 px-2.5 py-1.5", children: _jsxs("p", { className: "text-[11px] leading-relaxed text-white/95", children: [_jsx("span", { "aria-hidden": "true", children: "\uD83D\uDCA1 " }), advice] }) }));
}
export function AlertBanner({ item, onDismiss, onOpenDetail, onOpenSettings }) {
    const { t } = useTranslation();
    const isDanger = item.severity === "danger";
    const bannerId = `alert-banner-${item.id}`;
    // For alerts sourced from an external feed the *Text fields hold copy that
    // already came from the alerting authority in the reader's language. Running
    // those through t() is the re-translation bug this guards against, so prefer
    // explicit text and only translate the verified locale keys.
    const title = item.titleText ?? t(item.titleKey);
    const description = item.descText ?? t(item.descKey);
    const advice = item.adviceText ?? t(item.adviceKey);
    const severityLabel = isDanger ? t("alert_hazard", "ALERT") : t("alert_advisory", "ADVISORY");
    return (_jsxs("div", { role: "alert", "aria-live": "assertive", "aria-atomic": "true", id: bannerId, onClick: onOpenDetail, className: cn("relative overflow-hidden rounded-2xl p-3.5 border transition cursor-pointer shadow-lg backdrop-blur-md", isDanger
            ? "bg-red-500/25 border-red-400/40 text-red-100 hover:bg-red-500/35"
            : "bg-amber-500/25 border-amber-400/40 text-amber-100 hover:bg-amber-500/35"), children: [_jsxs("div", { className: "flex items-start justify-between gap-3", children: [_jsxs("div", { className: "flex items-start gap-2.5 min-w-0", children: [_jsx("span", { className: "text-2xl drop-shadow-sm select-none", "aria-hidden": "true", children: item.icon }), _jsxs("div", { className: "min-w-0", children: [_jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx("span", { className: cn("px-1.5 py-0.5 rounded-md text-[9px] font-extrabold tracking-widest text-white", isDanger ? "bg-red-600/80" : "bg-amber-600/80"), children: severityLabel }), _jsx("h4", { className: "font-extrabold text-xs sm:text-sm text-white drop-shadow-xs", children: title }), item.metricValue && (_jsx("span", { className: "text-[10px] px-1.5 py-0.5 rounded-full bg-white/20 font-bold text-white", children: item.metricValue }))] }), _jsx("p", { className: "text-[11px] sm:text-xs text-white/90 mt-0.5 leading-relaxed", children: description }), _jsx(TimingLine, { timing: item.timing, t: t })] })] }), _jsxs("div", { className: "flex items-center gap-1.5 shrink-0", children: [_jsxs("button", { type: "button", onClick: onOpenSettings, className: "p-1 rounded-lg bg-white/10 hover:bg-white/25 text-white/80 text-xs transition cursor-pointer", "aria-label": t("watcher_settings", "Watcher settings"), "aria-describedby": bannerId, children: [_jsx("span", { "aria-hidden": "true", children: "\u2699\uFE0F" }), _jsx("span", { className: "sr-only", children: t("watcher_settings", "Watcher settings") })] }), _jsxs("button", { type: "button", onClick: (e) => onDismiss(item.id, e), className: "p-1 rounded-lg bg-white/10 hover:bg-white/25 text-white/80 text-xs transition cursor-pointer", "aria-label": t("dismiss_alert", "Dismiss alert"), "aria-describedby": bannerId, children: [_jsx("span", { "aria-hidden": "true", children: "\u2715" }), _jsx("span", { className: "sr-only", children: t("dismiss_alert", "Dismiss alert") })] })] })] }), _jsx(SafetyLine, { advice: advice })] }));
}
export default AlertBanner;
