// src/components/gallery-hooks/useGallerySlots.ts
import { useState, useEffect, useCallback } from "react";
import { readProPackage } from "@/lib/proStatus";
import { getSavedArtworks, saveSavedArtworks } from "@/lib/wallpaperStorage";
import type { SavedItem } from "@/lib/wallpaperStorage";
import type { UserSlotLimits } from "@/components/AiGalleryModal";

export function useGallerySlots(isOpen: boolean) {
  // Defined first: the useState initialiser below calls it. Declaring it after
  // that initialiser is a temporal-dead-zone ReferenceError - React runs the
  // lazy initialiser on the first render, `getUserSlotLimits` is a `const` that
  // has not been initialised yet, and opening the Gallery throws.
  // (backup: Fixed/backups-2026-12-07/useGallerySlots.ts.pre-tdz-fix.BROKEN-do-not-copy.bak)
  const getUserSlotLimits = useCallback((): UserSlotLimits => {
    if (typeof window === "undefined") {
      return {
        baseSlots: 1,
        bonusSlots: 0,
        totalSlots: 1,
        totalAllowed: 1,
        adHoursLeft: 0,
        unlockedTierName: "Free",
        unlockedVia: "free",
        isUnlimited: false,
      };
    }

    const pkg = readProPackage();
    if (pkg.isUnlocked && pkg.effectiveSlots) {
      if (pkg.effectiveSlots >= 999) {
        return {
          baseSlots: 999,
          bonusSlots: 0,
          totalSlots: 999,
          totalAllowed: 999,
          adHoursLeft: 0,
          unlockedTierName: "Supporter",
          unlockedVia: "supporter",
          isUnlimited: true,
        };
      }
      return {
        baseSlots: pkg.effectiveSlots,
        bonusSlots: 0,
        totalSlots: pkg.effectiveSlots,
        totalAllowed: pkg.effectiveSlots,
        adHoursLeft: 0,
        unlockedTierName: "Supporter",
        unlockedVia: "supporter",
        isUnlimited: false,
      };
    }

    try {
      const bonusTime = Number(localStorage.getItem("weather:gallery-ad-bonus-time") || 0);
      const now = Date.now();
      if (now - bonusTime < 24 * 60 * 60 * 1000) {
        return {
          baseSlots: 1,
          bonusSlots: 1,
          totalSlots: 2,
          totalAllowed: 2,
          adHoursLeft: 24,
          unlockedTierName: "Ad Reward",
          unlockedVia: "ad_reward",
          isUnlimited: false,
        };
      }
    } catch {
      /* intentionally ignored */
    }

    return {
      baseSlots: 1,
      bonusSlots: 0,
      totalSlots: 1,
      totalAllowed: 1,
      adHoursLeft: 0,
      unlockedTierName: "Free",
      unlockedVia: "free",
      isUnlimited: false,
    };
  }, []);

  const [slotLimits, setSlotLimits] = useState<UserSlotLimits>(() => getUserSlotLimits());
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

  return { slotLimits, savedArtworks, setSavedArtworks, getUserSlotLimits, setSlotLimits };
}
