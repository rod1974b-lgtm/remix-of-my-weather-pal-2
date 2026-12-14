// src/components/gallery-hooks/useGalleryAdBonus.ts
import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { showRewardedAdViaMedian, grantAdSlotBonus } from "@/lib/monetization";
import type { UserSlotLimits } from "@/components/AiGalleryModal";

interface UseGalleryAdBonusOptions {
  showToast: (msg: string) => void;
  getUserSlotLimits: () => UserSlotLimits;
  setSlotLimits: React.Dispatch<React.SetStateAction<UserSlotLimits>>;
}

export function useGalleryAdBonus({
  showToast,
  getUserSlotLimits,
  setSlotLimits,
}: UseGalleryAdBonusOptions) {
  const { t } = useTranslation();
  const [isWatchingAd, setIsWatchingAd] = useState(false);
  /** 0-based index of the slot whose Watch-Ad button was pressed, or null. */
  const [watchingSlot, setWatchingSlot] = useState<number | null>(null);

  /**
   * One rewarded ad per slot: completing it unlocks THAT slot (index 1 = slot #2,
   * index 2 = slot #3) for 24 hours via its own timer. The legacy whole-gallery
   * bonus (weather:gallery-ad-bonus-time) still counts wherever it is read, but
   * new unlocks go through grantAdSlotBonus() so the two slots stay independent.
   */
  const handleWatchAdForSlot = useCallback(
    (slotIndex: number) => {
      setWatchingSlot(slotIndex);
      setIsWatchingAd(true);
      showRewardedAdViaMedian(
        () => {
          setIsWatchingAd(false);
          setWatchingSlot(null);
          try {
            grantAdSlotBonus(slotIndex);
            // The component's own listener on "weather:ad-slot-bonus" refetches
            // limits; this state push covers hosts without that listener mounted.
            setSlotLimits(getUserSlotLimits());
            showToast(t("ad_bonus_unlocked", "Bonus +1 Slot unlocked for 24 Hours! 🎉"));
          } catch {
            /* intentionally ignored */
          }
        },
        () => {
          setIsWatchingAd(false);
          setWatchingSlot(null);
          showToast(t("ad_failed", "Unable to load ad. Please try again later."));
        },
      );
    },
    [showToast, t, getUserSlotLimits, setSlotLimits],
  );

  /** Kept for callers still wiring the old single-bonus button. */
  const handleWatchAdForBonus = useCallback(() => {
    handleWatchAdForSlot(1);
  }, [handleWatchAdForSlot]);

  return {
    isWatchingAd,
    watchingSlot,
    handleWatchAdForSlot,
    handleWatchAdForBonus,
  };
}
