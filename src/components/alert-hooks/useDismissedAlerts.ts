// src/components/alert-hooks/useDismissedAlerts.ts
import { useState, useCallback } from "react";
import type { DetectedHazard } from "@/components/WeatherAlertTypes";

export function useDismissedAlerts(
  detectedHazards: DetectedHazard[]
) {
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  const visibleHazards = detectedHazards.filter((h) => !dismissedIds.includes(h.id));

  const handleDismiss = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissedIds((prev) => [...prev, id]);
  }, []);

  const clearDismissed = useCallback(() => {
    setDismissedIds([]);
  }, []);

  return { visibleHazards, handleDismiss, clearDismissed, dismissedIds };
}