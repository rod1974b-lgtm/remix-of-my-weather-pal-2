import { useState, useEffect, useCallback } from "react";
import { parseUntilValue } from "./monetization";

export interface ProPackageStatus {
  isUnlocked: boolean;
  tier: string;
  tierId: string;
  slots: number | "Unlimited";
  effectiveSlots: number;
  adFree: boolean;
  adFreeDesc: string;
  plan: string;
  until: string | null;
  isLifetime: boolean;
}

export function readProPackage(): ProPackageStatus {
  if (typeof window === "undefined") {
    return {
      isUnlocked: false,
      tier: "Free",
      tierId: "",
      slots: 1,
      effectiveSlots: 1,
      adFree: false,
      adFreeDesc: "",
      plan: "",
      until: null,
      isLifetime: false,
    };
  }

  try {
    const proTier = localStorage.getItem("weather:pro_tier");
    const proSlotsRaw = localStorage.getItem("weather:pro_slots");
    const proAdFreeRaw = localStorage.getItem("weather:pro_adfree");
    const proTierId = localStorage.getItem("weather:pro_tier_id") || "";
    const proUntil = localStorage.getItem("weather:pro_until");
    const adFreeRaw = localStorage.getItem("weather:adfree");
    const proLifetime = localStorage.getItem("weather:pro_lifetime") === "true";

    // P2 fix: `weather:pro_until` is written in two formats by two different
    // code paths - epoch milliseconds by unlockTierDirectly(), an ISO calendar
    // date by claimPromoCode(). parseUntilValue() accepts both, and the parsed
    // value is used consistently below instead of a partial `new Date(...)` read.
    const untilMs = parseUntilValue(proUntil);
    const hasExpiry = untilMs !== null;
    const expiryActive = hasExpiry && (untilMs as number) > Date.now();

    // Ad-free starts from the stored flag and is then DECIDED by the expiry when
    // one exists. It used to be: flag true -> ad-free forever, because the tier
    // rules below re-set adFree = true regardless of the date.
    let adFree = expiryActive || (adFreeRaw === "true" && !hasExpiry);
    if (adFreeRaw === "true" && hasExpiry && !expiryActive) {
      // The period has run out but the flag is still set: revoke it in storage so
      // monetization.isAdFreeActive() and this reader cannot disagree.
      try {
        localStorage.setItem("weather:adfree", "false");
        localStorage.setItem("weather:pro_adfree", "false");
      } catch {
        /* intentionally ignored */
      }
      adFree = false;
    }

    // Default slots
    let slots: number | "Unlimited" = 1;
    if (proSlotsRaw) {
      if (proSlotsRaw.toLowerCase() === "unlimited") {
        slots = "Unlimited";
      } else {
        const parsed = parseInt(proSlotsRaw, 10);
        slots = isNaN(parsed) ? 1 : parsed;
      }
    }

    // Specific rules (must match TIER_PAYMENT_CONFIG in monetization.ts):
    // - Small: 3 slots, ads remain active
    // - Medium: 6 slots, ads off for 30 days
    // - Large: 10 slots, ads off for 365 days
    // - Party Pack: Unlimited slots, ads off forever
    const lowerTier = (proTier || "").toLowerCase();
    const isSmall = lowerTier.includes("small") || proTierId.includes("small");
    const isMedium = lowerTier.includes("medium") || proTierId.includes("medium");
    const isLarge = lowerTier.includes("large") || proTierId.includes("large");
    const isParty = lowerTier.includes("party") || proTierId.includes("party") || proLifetime;

    // P2 fix: these tier rules used to set `adFree = true` unconditionally, which
    // silently overrode the expiry computed above — a 30-day Medium stayed ad-free
    // forever purely because its tier name contained "medium". Slots are left as
    // they were (a supporter keeps the package they bought); only the ad-free
    // PERIOD now expires, exactly as advertised.
    //
    // Party Pack / lifetime grants have no expiry by design: claimPromoCode() and
    // unlockTierDirectly() both clear PRO_UNTIL for them, so `!hasExpiry` is what
    // "forever" means here.
    if (isParty) {
      slots = "Unlimited";
      adFree = adFree || !hasExpiry;
    } else if (isLarge) {
      slots = 10;
      adFree = adFree || !hasExpiry;
    } else if (isMedium) {
      slots = 6;
      adFree = adFree || !hasExpiry;
    } else if (isSmall) {
      slots = 3;
      adFree = false; // Ads remain active for Small
    }

    const isUnlocked =
      Boolean(proTier && proTier !== "Free") ||
      proLifetime ||
      slots === "Unlimited" ||
      (typeof slots === "number" && slots > 1);

    const effectiveSlots = slots === "Unlimited" ? 999 : Number(slots);

    return {
      isUnlocked,
      tier: proTier || (isUnlocked ? "Supporter" : "Free"),
      tierId: proTierId,
      slots,
      effectiveSlots,
      adFree,
      adFreeDesc: proAdFreeRaw || (adFree ? (isParty ? "FOREVER" : "Active") : "Standard ads"),
      plan: localStorage.getItem("weather:pro_plan") || "",
      until: proUntil,
      isLifetime: isParty,
    };
  } catch {
    return {
      isUnlocked: false,
      tier: "Free",
      tierId: "",
      slots: 1,
      effectiveSlots: 1,
      adFree: false,
      adFreeDesc: "",
      plan: "",
      until: null,
      isLifetime: false,
    };
  }
}

export function useProStatus() {
  const [status, setStatus] = useState<ProPackageStatus>(readProPackage);

  const refresh = useCallback(() => {
    setStatus(readProPackage());
  }, []);

  useEffect(() => {
    refresh();

    const handleUnlock = () => {
      refresh();
    };

    window.addEventListener("weather:pro-unlocked", handleUnlock);
    window.addEventListener("storage", handleUnlock);

    return () => {
      window.removeEventListener("weather:pro-unlocked", handleUnlock);
      window.removeEventListener("storage", handleUnlock);
    };
  }, [refresh]);

  return { ...status, refresh };
}
