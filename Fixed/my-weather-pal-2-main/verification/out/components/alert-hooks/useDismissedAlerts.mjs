// src/components/alert-hooks/useDismissedAlerts.ts
import { useState, useCallback } from "react";
export function useDismissedAlerts(detectedHazards) {
    const [dismissedIds, setDismissedIds] = useState([]);
    const visibleHazards = detectedHazards.filter((h) => !dismissedIds.includes(h.id));
    const handleDismiss = useCallback((id, e) => {
        e.stopPropagation();
        setDismissedIds((prev) => [...prev, id]);
    }, []);
    const clearDismissed = useCallback(() => {
        setDismissedIds([]);
    }, []);
    return { visibleHazards, handleDismiss, clearDismissed, dismissedIds };
}
