// src/components/ActivityBadge.tsx
import React from "react";
import { useTranslation } from "react-i18next";
import type { ActivityLevel } from "./OutdoorActivityTypes";

interface ActivityBadgeProps {
  level: ActivityLevel;
}

export function ActivityBadge({ level }: ActivityBadgeProps) {
  const { t } = useTranslation();

  const getBadgeStyle = (level: ActivityLevel) => {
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

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.bg}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
      {badge.text}
    </span>
  );
}

export default ActivityBadge;
