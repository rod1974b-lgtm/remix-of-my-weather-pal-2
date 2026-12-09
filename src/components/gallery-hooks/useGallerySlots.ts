// src/components/gallery-hooks/useGallerySlots.ts
import { useState, useEffect, useCallback } from "react";
import { readProPackage } from "@/lib/proStatus";
import { getSavedArtworks, saveSavedArtworks } from "@/lib/wallpaperStorage";
import type { SavedItem } from "@/lib/wallpaperStorage";
import type { UserSlotLimits } from "@/components/AiGalleryModal";

export function useGallerySlots(isOpen: boolean) {
  // Defined first: the useState initialiser below calls it.
  const getUserSlotLimits = useCallback((): UserSlotLimits => {
    if (typeof window === "undefined") {
      return { totalAllowed: 1, unlockedVia: "free", isUnlimited: false };
    }

    const pkg = readProPackage();
    if (pkg.isUnlocked && pkg.effectiveSlots) {
      if (pkg.effectiveSlots >= 999) {
        return { totalAllowed: 999, unlockedVia: "supporter", isUnlimited: true };
      }
      return { totalAllowed: pkg.effectiveSlots, unlockedVia: "supporter", isUnlimited: false };
    }

    try {
      const bonusTime = Number(localStorage.getItem("weather:gallery-ad-bonus-time") || 0);
      const now = Date.now();
      if (now - bonusTime < 24 * 60 * 60 * 1000) {
        return { totalAllowed: 2, unlockedVia: "ad_reward", isUnlimited: false };
      }
    } catch {
      // localStorage can throw in private-browsing mode; no ad bonus is the safe fallback.
    }

    return { totalAllowed: 1, unlockedVia: "free", isUnlimited: false };
  }, []);

  const [slotLimits, setSlotLimits] = useState<UserSlotLimits>(getUserSlotLimits);
  const [savedArtworks, setSavedArtworks] = useState<SavedItem[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setSlotLimits(getUserSlotLimits());

    getSavedArtworks().then((items) => {
      setSavedArtworks(items || []);
    });

    const handleUnlock = () => {
      setSlotLimits(getUserSlotLimits());
      getSavedArtworks().then((items) => setSavedArtworks(items || []));
    };
    window.addEventListener("weather:pro-unlocked", handleUnlock);
    return () => window.removeEventListener("weather:pro-unlocked", handleUnlock);
  }, [isOpen, getUserSlotLimits]);

  return { slotLimits, setSlotLimits, savedArtworks, setSavedArtworks, getUserSlotLimits };
}
