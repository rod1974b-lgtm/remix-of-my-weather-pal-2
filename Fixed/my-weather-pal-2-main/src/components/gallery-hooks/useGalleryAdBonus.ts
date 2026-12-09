// src/components/gallery-hooks/useGalleryAdBonus.ts
import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { showRewardedAdViaMedian } from "@/lib/monetization";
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

  const handleWatchAdForBonus = useCallback(() => {
    setIsWatchingAd(true);
    showRewardedAdViaMedian(
      () => {
        setIsWatchingAd(false);
        try {
          localStorage.setItem("weather:gallery-ad-bonus-time", Date.now().toString());
          setSlotLimits(getUserSlotLimits());
          showToast(t("ad_bonus_unlocked", "Bonus +1 Slot unlocked for 24 Hours! 🎉"));
        } catch {
          /* intentionally ignored */
        }
      },
      () => {
        setIsWatchingAd(false);
        showToast(t("ad_failed", "Unable to load ad. Please try again later."));
      },
    );
  }, [showToast, t, getUserSlotLimits, setSlotLimits]);

  return { isWatchingAd, handleWatchAdForBonus };
}
