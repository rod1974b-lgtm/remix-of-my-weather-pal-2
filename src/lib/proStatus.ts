import { useState, useEffect, useCallback } from "react";
import {
  TIER_PAYMENT_CONFIG,
  getGrantedSlotCount,
  getGrantedTierId,
  getTierById,
  hasReceiptForTier,
  parseUntilValue,
} from "./monetization";

export interface AdFreeRemaining {
  /** Whole units left in the ad-free period. Only ever computed from a live expiry. */
  days: number;
  hours: number;
  minutes: number;
  /** Absolute end of the period, for a locale-formatted date line. */
  untilMs: number;
}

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
  /**
   * How much of the ad-free period is left, or null.
   *
   * 2026-12-18: the period was always granted (30 days for Medium, 365 for Large,
   * nothing for Party Pack) and always enforced - `weather:pro_until` is written on
   * unlock and read by isAdFreeActive() - but no screen ever showed it. A supporter
   * could not tell whether their ad-free window had 29 days left or had already run
   * out; the only visible trace was the tier name on the pay screen.
   *
   * null means either "no paid ad-free period is running" or "this grant has no
   * expiry" (Party Pack / lifetime - both grant paths deliberately clear
   * PRO_UNTIL). `adFreeLifetime` distinguishes those two cases.
   */
  adFreeRemaining: AdFreeRemaining | null;
  adFreeLifetime: boolean;
}

/**
 * Days / hours / minutes left until an absolute timestamp.
 *
 * Clamped at zero: an expiry that has already passed renders "0d 0h 0m" rather than
 * a negative countdown. readProPackage() only calls this when the expiry is still in
 * the future, so the clamp is a guard for callers (and for a clock that ticks past
 * the expiry between the check and the render).
 */
export function computeAdFreeRemaining(untilMs: number, nowMs: number): AdFreeRemaining {
  const left = Math.max(0, untilMs - nowMs);
  const minutes = Math.floor(left / 60_000);
  return {
    days: Math.floor(minutes / 1_440),
    hours: Math.floor((minutes % 1_440) / 60),
    minutes: minutes % 60,
    untilMs,
  };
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
      adFreeRemaining: null,
      adFreeLifetime: false,
    };
  }

  try {
    const proAdFreeRaw = localStorage.getItem("weather:pro_adfree");
    const proUntil = localStorage.getItem("weather:pro_until");
    const adFreeRaw = localStorage.getItem("weather:adfree");
    // 2026-12-21 (item 6): the lifetime flag is a benefit of a Party Pack grant,
    // not of the raw key - a hand-written `weather:pro_lifetime = "true"` with no
    // ledger entry no longer stands on its own.
    const proLifetime =
      localStorage.getItem("weather:pro_lifetime") === "true" &&
      hasReceiptForTier("party_pack_root_beer_tier");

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
    //
    // 2026-12-21 (item 6): ad-free is a benefit of a Medium-or-higher grant, not
    // of the raw flags. A hand-written `weather:adfree = "true"` /
    // `weather:pro_until` pair - or a Small receipt, which is ad-supported by
    // design - must not switch ads off on its own. The gate only READS the
    // ledger; the revoke pass below clears an expired grant's flags as before.
    const adFreeBacked = hasReceiptForTier("medium_root_beer_tier");
    let adFree = (expiryActive || (adFreeRaw === "true" && !hasExpiry)) && adFreeBacked;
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

    // SLOTS: derived from the tier ladder, never read from storage and never matched
    // against the tier NAME. `slotsForTierId()` resolves the stored tier id (falling
    // back to the stored tier name, then to the per-tier unlock flags) against
    // TIER_PAYMENT_CONFIG, so the answer is always the ladder the pay screen sells:
    //   Small 3 · Medium 6 · Large 10 · Party Pack unlimited
    //
    // What used to happen here, and why it is gone:
    //   const isLarge = lowerTier.includes("large") || proTierId.includes("large");
    //   ... if (isLarge) slots = 10;
    // `weather:pro_slots` was written by claimPromoCode() from the code record, then
    // ignored by these substring tests - store-then-ignore, two sources of truth.
    // Worse, the substring test granted entitlement from an unvalidated string: a
    // hand-edited `weather:pro_tier_id = "x_large"` produced 10 slots and isUnlocked
    // true with no purchase and no receipt. Proven against the compiled modules
    // 2026-12-14 (this tree, before the change: slots=10, isUnlocked=true).
    // NOTE: the descriptive tier comment above now resolves through getTierById below.
    const ladderSlots = getGrantedSlotCount();
    const slots: number | "Unlimited" = ladderSlots === null ? 1 : ladderSlots;
    const grantedTierId = getGrantedTierId();

    const isParty = grantedTierId === "party_pack_root_beer_tier" || proLifetime;

    // P2 fix: these tier rules used to set `adFree = true` unconditionally, which
    // silently overrode the expiry computed above — a 30-day Medium stayed ad-free
    // forever purely because its tier name contained "medium". Now only the ad-free
    // PERIOD is decided here, and Small stays ad-supported because the ladder says so.
    //
    // Party Pack / lifetime grants have no expiry by design: both grant paths clear
    // PRO_UNTIL for them, so `!hasExpiry` is what "forever" means here.
    if (grantedTierId === "small_root_beer_tier") {
      adFree = false; // Ads stay on for Small
    } else if (grantedTierId !== null) {
      adFree = adFree || !hasExpiry;
    }

    // Entitlement requires a REAL tier. A leftover ad-free flag, or a tier string
    // that resolves to nothing, is not a package.
    const isUnlocked = grantedTierId !== null && (slots === "Unlimited" || Number(slots) > 1);

    const effectiveSlots = slots === "Unlimited" ? 999 : Number(slots);

    // Descriptive fields come from the resolved tier too, so a stored string can never
    // be shown as the name of a package this device does not hold. adFreeDesc used to
    // echo `weather:pro_adfree` verbatim; the unified grant path writes that key as
    // "true"/"false", which would have rendered the word "true" on screen.
    const tierName = grantedTierId ? (getTierById(grantedTierId)?.name ?? "Supporter") : "Free";
    const configDesc = grantedTierId ? TIER_PAYMENT_CONFIG[grantedTierId]?.adFreeDesc : undefined;
    const adFreeDesc = configDesc
      ? adFree
        ? configDesc
        : grantedTierId === "small_root_beer_tier"
          ? "Ads remain active"
          : "Ad-free period ended"
      : proAdFreeRaw || (adFree ? (isParty ? "FOREVER" : "Active") : "Standard ads");

    // The countdown. `expiryActive` already means "an expiry exists and is in the
    // future", so this never reports time left for a grant that has none - the two
    // remaining cases (lifetime Party Pack, and no paid ad-free at all) are the two
    // ways adFreeRemaining stays null.
    const adFreeRemaining =
      adFree && expiryActive ? computeAdFreeRemaining(untilMs as number, Date.now()) : null;
    const adFreeLifetime = adFree && !hasExpiry;

    return {
      isUnlocked,
      tier: tierName,
      tierId: grantedTierId ?? "",
      slots,
      effectiveSlots,
      adFree,
      adFreeDesc,
      plan: localStorage.getItem("weather:pro_plan") || "",
      until: proUntil,
      isLifetime: isParty,
      adFreeRemaining,
      adFreeLifetime,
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
      adFreeRemaining: null,
      adFreeLifetime: false,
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
    window.addEventListener("weather:pro-revoked", handleUnlock);
    window.addEventListener("storage", handleUnlock);

    return () => {
      window.removeEventListener("weather:pro-unlocked", handleUnlock);
      window.removeEventListener("weather:pro-revoked", handleUnlock);
      window.removeEventListener("storage", handleUnlock);
    };
  }, [refresh]);

  return { ...status, refresh };
}
