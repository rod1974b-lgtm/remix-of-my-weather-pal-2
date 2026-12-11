// src/components/ActivityTabs.tsx
import React from "react";
import { useTranslation } from "react-i18next";

type ActivityTab = "all" | "fitness" | "household" | "leisure";

interface ActivityTabsProps {
  activeTab: ActivityTab;
  onTabChange: (tab: ActivityTab) => void;
}

// The id the planner's results grid carries. Exported so the two ends of
// aria-controls cannot drift apart - a dangling aria-controls is worse than none,
// because assistive tech reports the tab as controlling something that does not exist.
export const ACTIVITY_PANEL_ID = "activity-panel";

export function ActivityTabs({ activeTab, onTabChange }: ActivityTabsProps) {
  const { t } = useTranslation();

  return (
    <div
      role="tablist"
      // Reuses the planner's own translated heading instead of a new key.
      // "activity_tabs_label" was introduced by an earlier accessibility pass and exists
      // in no translation source at all, so the hardcoded English would have been
      // announced to every non-English user. `title` is translated in all 14 locales.
      aria-label={t("title")}
      className="inline-flex items-center rounded-xl bg-muted/60 p-0.5 border border-border/50 text-xs self-start sm:self-auto"
    >
      {(["all", "fitness", "household", "leisure"] as const).map((tab) => {
        const labelKey = `tab_${tab}`;
        const label = t(labelKey);
        const isActive = activeTab === tab;
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={isActive}
            // One panel, not four: filtering replaces the contents of the same grid, so
            // every tab controls that one element. The earlier `activity-panel-${tab}`
            // named four elements, none of which existed.
            aria-controls={ACTIVITY_PANEL_ID}
            id={`activity-tab-${tab}`}
            onClick={() => onTabChange(tab)}
            className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900 ${
              isActive
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export default ActivityTabs;
