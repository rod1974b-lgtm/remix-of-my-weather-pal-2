// src/components/ActivityCard.tsx
import React from "react";
import { ActivityBadge } from "./ActivityBadge";
import { ActivityMetrics } from "./ActivityMetrics";
import type { ActivityScore } from "./OutdoorActivityTypes";

interface ActivityCardProps {
  item: ActivityScore;
}

export function ActivityCard({ item }: ActivityCardProps) {
  return (
    <div className="p-3.5 rounded-xl bg-background/60 border border-border/60 hover:border-border transition flex flex-col justify-between gap-2.5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-2xl p-1.5 rounded-lg bg-muted/40 border border-border/40">
              {item.icon}
            </span>
            <span className="font-semibold text-sm text-foreground">{item.name}</span>
          </div>

          <ActivityBadge level={item.level} />
        </div>

        <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{item.summary}</p>
      </div>

      {/* Metrics Pills */}
      <ActivityMetrics metrics={item.metrics} />
    </div>
  );
}

export default ActivityCard;
