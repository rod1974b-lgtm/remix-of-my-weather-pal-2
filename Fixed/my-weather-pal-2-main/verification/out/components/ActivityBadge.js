import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
export function ActivityBadge({ level }) {
    const { t } = useTranslation();
    const getBadgeStyle = (level) => {
        switch (level) {
            case "ideal":
                return {
                    bg: "bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-400",
                    dot: "bg-emerald-500",
                    text: t("level_ideal"),
                };
            case "good":
                return {
                    bg: "bg-sky-500/15 border-sky-500/30 text-sky-700 dark:text-sky-400",
                    dot: "bg-sky-500",
                    text: t("level_good"),
                };
            case "fair":
                return {
                    bg: "bg-amber-500/15 border-amber-500/30 text-amber-700 dark:text-amber-400",
                    dot: "bg-amber-500",
                    text: t("level_fair"),
                };
            case "avoid":
            default:
                return {
                    bg: "bg-rose-500/15 border-rose-500/30 text-rose-700 dark:text-rose-400",
                    dot: "bg-rose-500",
                    text: t("level_avoid"),
                };
        }
    };
    const badge = getBadgeStyle(level);
    // role="status" is the accessibility win here; an aria-label is not, and adding one
    // would actively hurt.
    //
    // An earlier pass added `aria-label={t("activity_level_ideal", "Ideal conditions for
    // this activity")}`. Those four keys exist in NO translation source - not en.ts, not
    // th.ts, not any i18nExtra file - so i18next returns the hardcoded English fallback.
    // An aria-label REPLACES the visible text for a screen reader, so a Thai user whose
    // screen reads "ยอดเยี่ยม" on screen would have heard "Ideal conditions for this
    // activity". The label made the inaccessible version the announced one.
    //
    // With no aria-label the accessible name is the element's own text, which IS
    // translated (level_ideal / good / fair / avoid exist in all 14 locales). Same
    // information, correct language, no new keys to translate.
    return (_jsxs("span", { className: `inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.bg}`, role: "status", children: [_jsx("span", { className: `w-1.5 h-1.5 rounded-full ${badge.dot}`, "aria-hidden": "true" }), badge.text] }));
}
export default ActivityBadge;
