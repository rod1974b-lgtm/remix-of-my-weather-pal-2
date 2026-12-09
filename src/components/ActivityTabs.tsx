// src/components/ActivityTabs.tsx
import React from "react";
import { useTranslation } from "react-i18next";

type ActivityTab = "all" | "fitness" | "household" | "leisure";

interface ActivityTabsProps {
  activeTab: ActivityTab;
  onTabChange: (tab: ActivityTab) => void;
}

export function ActivityTabs({ activeTab, onTabChange }: ActivityTabsProps) {
  const { t } = useTranslation();

  return (
    <div
      role="tablist"
      aria-label={t("activity_tabs_label", "Activity Categories")}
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
            aria-controls={`activity-panel-${tab}`}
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
