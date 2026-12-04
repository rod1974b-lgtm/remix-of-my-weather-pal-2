// src/components/ActivityMetrics.tsx
import React from "react";
import type { ActivityMetric } from "./OutdoorActivityTypes";

interface ActivityMetricsProps {
  metrics: ActivityMetric[];
}

export function ActivityMetrics({ metrics }: ActivityMetricsProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border/40 text-[11px]">
      {metrics.map((m, idx) => (
        <span
          key={idx}
          className={`px-2 py-0.5 rounded-md font-medium border ${
            m.positive
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
              : "bg-muted text-muted-foreground border-border/50"
          }`}
        >
          <span className="opacity-70">{m.label}:</span>{" "}
          <span className="font-semibold">{m.value}</span>
        </span>
      ))}
    </div>
  );
}

export default ActivityMetrics;
