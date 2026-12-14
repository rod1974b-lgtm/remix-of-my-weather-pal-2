import { jsx as _jsx } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
// The id the planner's results grid carries. Exported so the two ends of
// aria-controls cannot drift apart - a dangling aria-controls is worse than none,
// because assistive tech reports the tab as controlling something that does not exist.
export const ACTIVITY_PANEL_ID = "activity-panel";
export function ActivityTabs({ activeTab, onTabChange }) {
    const { t } = useTranslation();
    return (_jsx("div", { role: "tablist", "aria-label": t("title"), className: "inline-flex items-center rounded-xl bg-muted/60 p-0.5 border border-border/50 text-xs self-start sm:self-auto", children: ["all", "fitness", "household", "leisure"].map((tab) => {
            const labelKey = `tab_${tab}`;
            const label = t(labelKey);
            const isActive = activeTab === tab;
            return (_jsx("button", { type: "button", role: "tab", "aria-selected": isActive, "aria-controls": ACTIVITY_PANEL_ID, id: `activity-tab-${tab}`, onClick: () => onTabChange(tab), className: `px-2.5 py-1 rounded-lg font-medium transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900 ${isActive
                    ? "bg-background text-foreground shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"}`, children: label }, tab));
        }) }));
}
export default ActivityTabs;
