import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  isValidTierId,
  getTierById,
  resolveTierId,
  getBuyMeACoffeeUrl,
  getPayPalUrl,
  getDonationUrl,
  setPendingDonationTier,
  getPendingDonationTier,
  clearPendingDonationTier,
  isThankYouBackgroundUnlocked,
  getAllUnlockedThankYouBackgrounds,
  getPaidTier,
  getPaidTierExpiry,
  isAdFreeActive,
  unlockTierDirectly,
  saveThankYouBackgroundForever,
  processPaymentReturnParams,
  getGrantedTierId,
  receiptSupportsTier,
  hasReceiptForTier,
  revokeUnsupportedProState,
  getDonationReceipts,
  recordDonationReceipt,
  ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE,
  TIER_PAYMENT_CONFIG,
  STORAGE_KEYS,
  RootBeerTier,
} from "./monetization";

describe("monetization module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("isValidTierId", () => {
    it("should return true for valid tier IDs", () => {
      expect(isValidTierId("small_root_beer_tier")).toBe(true);
      expect(isValidTierId("medium_root_beer_tier")).toBe(true);
      expect(isValidTierId("large_root_beer_tier")).toBe(true);
      expect(isValidTierId("party_pack_root_beer_tier")).toBe(true);
    });

    it("should return false for invalid tier IDs", () => {
      expect(isValidTierId("invalid_tier")).toBe(false);
      expect(isValidTierId("")).toBe(false);
      expect(isValidTierId(null as unknown)).toBe(false);
      expect(isValidTierId(undefined as unknown)).toBe(false);
      expect(isValidTierId(123 as unknown)).toBe(false);
    });
  });

  describe("getTierById", () => {
    it("should return correct tier for valid IDs", () => {
      const small = getTierById("small_root_beer_tier");
      expect(small).toBeDefined();
      expect(small?.name).toBe("Small Root Beer");
      expect(small?.price).toBe(1.0);

      const party = getTierById("party_pack_root_beer_tier");
      expect(party).toBeDefined();
      expect(party?.name).toBe("Party Pack Root Beer");
      expect(party?.price).toBe(10.0);
    });

    it("should return undefined for invalid IDs", () => {
      expect(getTierById("invalid")).toBeUndefined();
    });
  });

  describe("resolveTierId", () => {
    it("should return exact match", () => {
      expect(resolveTierId("small_root_beer_tier")).toBe("small_root_beer_tier");
    });

    it("should match case-insensitive", () => {
      expect(resolveTierId("SMALL_ROOT_BEER_TIER")).toBe("small_root_beer_tier");
    });

    it("should match by productId", () => {
      expect(resolveTierId("tier_small_root_beer")).toBe("small_root_beer_tier");
    });

    it("should return null for invalid input", () => {
      expect(resolveTierId("")).toBeNull();
      expect(resolveTierId(null)).toBeNull();
      expect(resolveTierId(undefined)).toBeNull();
      expect(resolveTierId("invalid")).toBeNull();
    });
  });

  describe("getBuyMeACoffeeUrl", () => {
    it("should return BMAC URL with tier parameter", () => {
      const url = getBuyMeACoffeeUrl("small_root_beer_tier");
      expect(url).toContain("buymeacoffee.com");
      expect(url).toContain("tier=small_root_beer_tier");
    });

    it("should return base page for invalid tier", () => {
      const url = getBuyMeACoffeeUrl("invalid");
      expect(url).toBe("https://buymeacoffee.com/rod1974b");
    });
  });

  describe("getPayPalUrl", () => {
    it("should return PayPal URL with correct parameters", () => {
      const url = getPayPalUrl("medium_root_beer_tier");
      expect(url).toContain("paypal.com");
      expect(url).toContain("business=rod1974b%40gmail.com");
      expect(url).toContain("amount=3.00");
      expect(url).toContain("currency_code=USD");
      expect(url).toContain("custom=medium_root_beer_tier");
      expect(url).toContain("return=");
    });

    it("should return fallback URL for invalid tier", () => {
      const url = getPayPalUrl("invalid");
      expect(url).toContain("paypal.com/paypalme/rod1974b/10");
    });
  });

  describe("getDonationUrl", () => {
    it("should return BMAC URL for buymeacoffee provider", () => {
      const url = getDonationUrl("small_root_beer_tier", "buymeacoffee");
      expect(url).toContain("buymeacoffee.com");
    });

    it("should return PayPal URL for paypal provider", () => {
      const url = getDonationUrl("small_root_beer_tier", "paypal");
      expect(url).toContain("paypal.com");
    });

    it("should default to BMAC for unknown provider", () => {
      const url = getDonationUrl(
        "small_root_beer_tier",
        "unknown" as "buymeacoffee" | "paypal" | string,
      );
      expect(url).toContain("buymeacoffee.com");
    });
  });

  describe("pending donation tier", () => {
    it("should set and get pending tier", () => {
      expect(setPendingDonationTier("small_root_beer_tier")).toBe(true);
      expect(getPendingDonationTier()).toBe("small_root_beer_tier");
    });

    it("should clear pending tier", () => {
      setPendingDonationTier("small_root_beer_tier");
      clearPendingDonationTier();
      expect(getPendingDonationTier()).toBeNull();
    });

    it("should return false in non-browser environment", () => {
      const originalWindow = global.window;
      // @ts-expect-error - deleting global.window for test
      delete global.window;
      expect(setPendingDonationTier("small_root_beer_tier")).toBe(false);
      expect(getPendingDonationTier()).toBeNull();
      global.window = originalWindow;
    });
  });

  describe("isThankYouBackgroundUnlocked", () => {
    it("should return true when background is unlocked", () => {
      localStorage.setItem("weather:thankyou_bg:small_root_beer_tier", "true");
      expect(isThankYouBackgroundUnlocked("small_root_beer_tier")).toBe(true);
    });

    it("should return false when not unlocked", () => {
      expect(isThankYouBackgroundUnlocked("small_root_beer_tier")).toBe(false);
    });

    it("should return false in non-browser environment", () => {
      const originalWindow = global.window;
      // @ts-expect-error - deleting global.window for test
      delete global.window;
      expect(isThankYouBackgroundUnlocked("small_root_beer_tier")).toBe(false);
      global.window = originalWindow;
    });
  });

  describe("getAllUnlockedThankYouBackgrounds", () => {
    it("should return array of unlocked tier IDs", () => {
      localStorage.setItem("weather:thankyou_bg:small_root_beer_tier", "true");
      localStorage.setItem("weather:thankyou_bg:medium_root_beer_tier", "true");
      const unlocked = getAllUnlockedThankYouBackgrounds();
      expect(unlocked).toContain("small_root_beer_tier");
      expect(unlocked).toContain("medium_root_beer_tier");
      expect(unlocked.length).toBe(2);
    });
  });

  describe("getPaidTier", () => {
    // 2026-12-21 item 6: a raw key is a CLAIM, not an entitlement. Every raw
    // claim below reads as "no tier" until the receipt ledger backs it.

    it("returns null for a raw PRO_TIER_ID claim with no receipt (negative control)", () => {
      localStorage.setItem("weather:pro_tier_id", "medium_root_beer_tier");
      expect(getPaidTier()).toBeNull();
    });

    it("returns null for raw per-tier flags with no receipt (negative control)", () => {
      localStorage.setItem("weather:monetization:large_root_beer_tier", "true");
      localStorage.setItem("weather:monetization:small_root_beer_tier", "true");
      expect(getPaidTier()).toBeNull();
    });

    it("honours a receipt-backed claim for the same tier", () => {
      recordDonationReceipt("medium_root_beer_tier", "buymeacoffee", "self_reported");
      localStorage.setItem("weather:pro_tier_id", "medium_root_beer_tier");
      expect(getPaidTier()).toBe("medium_root_beer_tier");
    });

    it("honours a claim backed by a HIGHER receipt (a Medium claim under a Large grant)", () => {
      recordDonationReceipt("large_root_beer_tier", "paypal", "url_return");
      localStorage.setItem("weather:pro_tier_id", "medium_root_beer_tier");
      expect(getPaidTier()).toBe("medium_root_beer_tier");
    });

    it("rejects a claim ABOVE any receipt (a Party claim under a Small receipt)", () => {
      recordDonationReceipt("small_root_beer_tier", "promo", "promo_code");
      localStorage.setItem("weather:pro_tier_id", "party_pack_root_beer_tier");
      expect(getPaidTier()).toBeNull();
    });

    it("should return null when no paid tier", () => {
      expect(getPaidTier()).toBeNull();
    });

    it("should ignore invalid tier in PRO_TIER_ID", () => {
      localStorage.setItem("weather:pro_tier_id", "invalid_tier");
      expect(getPaidTier()).toBeNull();
    });
  });

  describe("getPaidTierExpiry", () => {
    it("should return expiry timestamp", () => {
      const expiry = Date.now() + 86400000;
      localStorage.setItem("weather:pro_until", String(expiry));
      expect(getPaidTierExpiry()).toBe(expiry);
    });

    it("should return null when no expiry", () => {
      expect(getPaidTierExpiry()).toBeNull();
    });

    it("should return null for invalid number", () => {
      localStorage.setItem("weather:pro_until", "invalid");
      expect(getPaidTierExpiry()).toBeNull();
    });
  });

  describe("isAdFreeActive", () => {
    // 2026-12-21 item 6: ad-free is a benefit of a receipt-backed Medium-or-
    // higher grant. Raw flags alone are the "free without paying" case and now
    // read as false.

    it("returns false for a raw ADFREE flag with no receipt (negative control)", () => {
      localStorage.setItem("weather:adfree", "true");
      expect(isAdFreeActive()).toBe(false);
    });

    it("returns false for a raw PRO_ADFREE flag with no receipt (negative control)", () => {
      localStorage.setItem("weather:pro_adfree", "true");
      expect(isAdFreeActive()).toBe(false);
    });

    it("returns false for a raw expiry with no receipt (negative control)", () => {
      localStorage.setItem("weather:pro_until", String(Date.now() + 86400000));
      localStorage.setItem("weather:pro_tier_id", "medium_root_beer_tier");
      expect(isAdFreeActive()).toBe(false);
    });

    it("returns false for a Small receipt (Small stays ad-supported)", () => {
      recordDonationReceipt("small_root_beer_tier", "buymeacoffee", "self_reported");
      localStorage.setItem("weather:adfree", "true");
      expect(isAdFreeActive()).toBe(false);
    });

    it("should return true when a receipt backs a valid expiry", () => {
      recordDonationReceipt("medium_root_beer_tier", "buymeacoffee", "url_return");
      localStorage.setItem("weather:pro_until", String(Date.now() + 86400000));
      localStorage.setItem("weather:pro_tier_id", "medium_root_beer_tier");
      expect(isAdFreeActive()).toBe(true);
    });

    it("honours a lifetime flag only when a receipt exists", () => {
      recordDonationReceipt("party_pack_root_beer_tier", "paypal", "url_return");
      localStorage.setItem("weather:adfree", "true");
      expect(isAdFreeActive()).toBe(true);
    });

    it("should return false when expired", () => {
      recordDonationReceipt("medium_root_beer_tier", "buymeacoffee", "url_return");
      localStorage.setItem("weather:pro_until", String(Date.now() - 86400000));
      localStorage.setItem("weather:pro_tier_id", "medium_root_beer_tier");
      expect(isAdFreeActive()).toBe(false);
    });

    it("should return false when no ad-free status", () => {
      expect(isAdFreeActive()).toBe(false);
    });
  });

  describe("unlockTierDirectly", () => {
    it("should unlock small tier correctly", () => {
      const result = unlockTierDirectly("small_root_beer_tier");
      expect(result).toBe(true);
      expect(localStorage.getItem(STORAGE_KEYS.PRO_TIER)).toBe("Small Root Beer");
      expect(localStorage.getItem(STORAGE_KEYS.PRO_TIER_ID)).toBe("small_root_beer_tier");
      // UPDATED 2026-12-13: "2" -> "3". The 10-slot ladder (Group D item 5) gives
      // Small 3 slots so it covers both ad-unlockable slots; the label the user is
      // charged for says "3 Wallpaper Slots", so a stored 2 here would mean the
      // purchase and the entitlement disagreed.
      expect(localStorage.getItem(STORAGE_KEYS.PRO_SLOTS)).toBe("3");
      expect(localStorage.getItem(STORAGE_KEYS.PRO_ADFREE)).toBe("false");
      expect(localStorage.getItem(STORAGE_KEYS.ADFREE)).toBe("false");
    });

    it("gives every tier enough slots to cover the two ad-unlockable ones", () => {
      // AD_UNLOCKABLE_SLOT_INDEXES is [1, 2] - slots #2 and #3. Any tier below 3
      // unlocked tiles would leave a Watch-Ad slot in the grid that the paid user
      // is still being shown an ad for.
      for (const tierId of [
        "small_root_beer_tier",
        "medium_root_beer_tier",
        "large_root_beer_tier",
      ]) {
        localStorage.clear();
        unlockTierDirectly(tierId);
        const slots = Number(localStorage.getItem(STORAGE_KEYS.PRO_SLOTS));
        expect(Number.isFinite(slots), tierId).toBe(true);
        expect(slots >= 3, tierId).toBe(true);
      }
    });

    it("should unlock medium tier with 30-day expiry", () => {
      const beforeTime = Date.now();
      const result = unlockTierDirectly("medium_root_beer_tier");
      expect(result).toBe(true);
      expect(localStorage.getItem(STORAGE_KEYS.PRO_ADFREE)).toBe("true");
      expect(localStorage.getItem(STORAGE_KEYS.ADFREE)).toBe("true");
      expect(localStorage.getItem(STORAGE_KEYS.PRO_UNTIL)).toBeDefined();
      const expiry = parseInt(localStorage.getItem(STORAGE_KEYS.PRO_UNTIL) || "0");
      expect(expiry).toBeGreaterThan(beforeTime);
      expect(expiry).toBeLessThanOrEqual(beforeTime + 31 * 24 * 60 * 60 * 1000);
    });

    it("should unlock large tier with 365-day expiry", () => {
      const beforeTime = Date.now();
      const result = unlockTierDirectly("large_root_beer_tier");
      expect(result).toBe(true);
      const expiry = parseInt(localStorage.getItem(STORAGE_KEYS.PRO_UNTIL) || "0");
      expect(expiry).toBeGreaterThan(beforeTime + 364 * 24 * 60 * 60 * 1000);
    });

    it("should unlock party pack with no expiry", () => {
      const result = unlockTierDirectly("party_pack_root_beer_tier");
      expect(result).toBe(true);
      expect(localStorage.getItem(STORAGE_KEYS.PRO_UNTIL)).toBeNull();
      expect(localStorage.getItem(STORAGE_KEYS.PRO_ADFREE)).toBe("true");
    });

    it("should return false for invalid tier", () => {
      expect(unlockTierDirectly("invalid")).toBe(false);
    });

    it("should return false in non-browser environment", () => {
      const originalWindow = global.window;
      // @ts-expect-error - deleting global.window for test
      delete global.window;
      expect(unlockTierDirectly("small_root_beer_tier")).toBe(false);
      global.window = originalWindow;
    });
  });

  describe("saveThankYouBackgroundForever", () => {
    it("should save background as unlocked", () => {
      expect(saveThankYouBackgroundForever("small_root_beer_tier")).toBe(true);
      expect(localStorage.getItem("weather:thankyou_bg:small_root_beer_tier")).toBe("true");
    });
  });

  /** Sets the pending tier AND backdates the opened_at marker to 31 s ago,
      just past the 30 s dwell minimum, so a genuine payment is honoured. */
  const backdateOpenedTo31sAgo = (tierId: string) => {
    setPendingDonationTier(tierId, true);
    localStorage.setItem(STORAGE_KEYS.PENDING_DONATION_OPENED_AT, String(Date.now() - 31_000));
  };

  describe("processPaymentReturnParams", () => {
    it("should return cancelled for cancelled param", () => {
      const result = processPaymentReturnParams("?cancelled=true");
      expect(result.success).toBe(false);
      expect(result.error).toBe("cancelled");
    });

    it("should return no_payment when not paid", () => {
      const result = processPaymentReturnParams("?status=pending");
      expect(result.success).toBe(false);
      expect(result.error).toBe("no_payment");
    });

    it("should return invalid_tier for unknown tier", () => {
      const result = processPaymentReturnParams("?paid=true&tier=invalid");
      expect(result.success).toBe(false);
      expect(result.error).toBe("invalid_tier");
    });

    it("should return tier_mismatch when pending differs", () => {
      localStorage.setItem("weather:pending_donation_tier", "medium_root_beer_tier");
      const result = processPaymentReturnParams("?paid=true&tier=small_root_beer_tier");
      expect(result.success).toBe(false);
      expect(result.error).toBe("tier_mismatch");
    });

    it("should unlock tier on successful payment", () => {
      backdateOpenedTo31sAgo("small_root_beer_tier");
      const result = processPaymentReturnParams("?paid=true&tier=small_root_beer_tier");
      expect(result.success).toBe(true);
      expect(result.tierId).toBe("small_root_beer_tier");
      expect(getPendingDonationTier()).toBeNull();
    });

    it("should handle PayPal return params", () => {
      backdateOpenedTo31sAgo("medium_root_beer_tier");
      const result = processPaymentReturnParams(
        "?payment_status=completed&custom=medium_root_beer_tier",
      );
      expect(result.success).toBe(true);
      expect(result.tierId).toBe("medium_root_beer_tier");
    });

    it("should handle URLSearchParams object", () => {
      backdateOpenedTo31sAgo("small_root_beer_tier");
      const params = new URLSearchParams("paid=true&tier=small_root_beer_tier");
      const result = processPaymentReturnParams(params);
      expect(result.success).toBe(true);
    });

    it("should NOT unlock with ?tx= alone (negative control for P1 tx= bypass fix)", () => {
      // No pending tier set - the tx parameter alone should not prove payment
      const result = processPaymentReturnParams("?tx=x&tier=large_root_beer_tier");
      expect(result.success).toBe(false);
      expect(result.error).toBe("no_payment");
    });

    it("should NOT unlock with ?tx= even when pending tier matches (tx is not proof of payment)", () => {
      // Even with a matching pending tier, tx alone should not prove payment
      setPendingDonationTier("large_root_beer_tier");
      const result = processPaymentReturnParams("?tx=x&tier=large_root_beer_tier");
      expect(result.success).toBe(false);
      expect(result.error).toBe("no_payment");
    });

    it("should NOT unlock with ?paid=true when no pending tier (pending tier is REQUIRED)", () => {
      // Even with paid=true, if no pending tier was set at checkout, it fails
      const result = processPaymentReturnParams("?paid=true&tier=large_root_beer_tier");
      expect(result.success).toBe(false);
      expect(result.error).toBe("no_payment");
    });

    it("should still unlock with PayPal ?paid=true&tier= when pending matches", () => {
      backdateOpenedTo31sAgo("large_root_beer_tier");
      const result = processPaymentReturnParams("?paid=true&tier=large_root_beer_tier");
      expect(result.success).toBe(true);
      expect(result.tierId).toBe("large_root_beer_tier");
    });

    it("should still unlock with PayPal ?payment_status=completed when pending matches", () => {
      backdateOpenedTo31sAgo("medium_root_beer_tier");
      const result = processPaymentReturnParams(
        "?payment_status=completed&custom=medium_root_beer_tier",
      );
      expect(result.success).toBe(true);
      expect(result.tierId).toBe("medium_root_beer_tier");
    });

    // --- 2026-12-29 dwell gate negative tests --------------------------------
    // These prove the two new reject branches of checkoutDwellOk() fire.

    it("should NOT unlock if the checkout was just opened <30s ago (dwell guard)", () => {
      // setPendingDonationTier(tier, true) writes opened_at = now
      setPendingDonationTier("small_root_beer_tier", true);
      // opened_at is 0 ms old — less than CHECKOUT_DWELL_MIN_MS (30 s)
      const result = processPaymentReturnParams("?paid=true&tier=small_root_beer_tier");
      expect(result.success).toBe(false);
      expect(result.error).toBe("no_payment");
    });

    it("should NOT unlock if the pending tier was set but no checkout was opened", () => {
      // setPendingDonationTier(tier) WITHOUT checkoutOpened=true:
      // no opened_at marker is written, so checkoutDwellOk() returns false.
      setPendingDonationTier("small_root_beer_tier");
      const result = processPaymentReturnParams("?paid=true&tier=small_root_beer_tier");
      expect(result.success).toBe(false);
      expect(result.error).toBe("no_payment");
    });

    it("should NOT unlock if the open checkout is older than 6 h (stale offer)", () => {
      setPendingDonationTier("small_root_beer_tier", true);
      // Backdate opened_at to 7 hours ago — past CHECKOUT_MAX_AGE_MS (6 h)
      localStorage.setItem(
        STORAGE_KEYS.PENDING_DONATION_OPENED_AT,
        String(Date.now() - 7 * 60 * 60 * 1000),
      );
      const result = processPaymentReturnParams("?paid=true&tier=small_root_beer_tier");
      expect(result.success).toBe(false);
      expect(result.error).toBe("no_payment");
    });
  });

  // ============================================================================
  // 2026-12-21 item 6 — "free without paying". The whole grant loop (URL return,
  // "I Contributed", promo) mints a ledger receipt; the READERS below are the
  // side that used to trust raw keys alone. These are the negative controls:
  // every one starts from a raw key write with NO ledger entry and must read as
  // free. The matching positive controls (a receipt present) must still grant.
  // ============================================================================
  describe("item 6: receipt gate (free without paying)", () => {
    it("getGrantedTierId reads raw PRO_TIER_ID as free when the ledger is empty", () => {
      localStorage.setItem("weather:pro_tier_id", "party_pack_root_beer_tier");
      expect(getGrantedTierId()).toBeNull();
    });

    it("getGrantedTierId honours a receipt-backed tier", () => {
      recordDonationReceipt("party_pack_root_beer_tier", "paypal", "url_return");
      localStorage.setItem("weather:pro_tier_id", "party_pack_root_beer_tier");
      expect(getGrantedTierId()).toBe("party_pack_root_beer_tier");
    });

    it("getGrantedTierId rejects a tier ABOVE the highest receipt (no up-grading)", () => {
      // A genuine Small supporter whose ledger holds only a Small receipt must not
      // read a hand-edited Large key.
      recordDonationReceipt("small_root_beer_tier", "promo", "promo_code");
      localStorage.setItem("weather:pro_tier_id", "large_root_beer_tier");
      expect(getGrantedTierId()).toBeNull();
    });

    it("getGrantedTierId still resolves a legacy tier NAME when a receipt backs it", () => {
      recordDonationReceipt("medium_root_beer_tier", "buymeacoffee", "self_reported");
      localStorage.setItem("weather:pro_tier", "Medium Root Beer");
      expect(getGrantedTierId()).toBe("medium_root_beer_tier");
    });

    it("receiptSupportsTier: a receipt for the same or a higher tier supports; lower does not", () => {
      expect(receiptSupportsTier("small_root_beer_tier", [])).toBe(false);
      expect(
        receiptSupportsTier("small_root_beer_tier", [
          {
            tierId: "small_root_beer_tier",
            provider: "promo",
            method: "promo_code",
            at: Date.now(),
          },
        ]),
      ).toBe(true);
      expect(
        receiptSupportsTier("party_pack_root_beer_tier", [
          {
            tierId: "small_root_beer_tier",
            provider: "promo",
            method: "promo_code",
            at: Date.now(),
          },
        ]),
      ).toBe(false);
    });

    it("hasReceiptForTier mirrors the live ledger", () => {
      expect(hasReceiptForTier("medium_root_beer_tier")).toBe(false);
      recordDonationReceipt("large_root_beer_tier", "paypal", "url_return");
      expect(hasReceiptForTier("medium_root_beer_tier")).toBe(true);
      expect(hasReceiptForTier("party_pack_root_beer_tier")).toBe(false);
    });

    it("revokeUnsupportedProState downgrades an unsupported raw grant and keeps the legit receipt", () => {
      // A real receipt that the downgrade must NOT wipe.
      recordDonationReceipt("large_root_beer_tier", "paypal", "url_return");
      // A hand-edited raw grant that NO receipt backs (the Party keys above a
      // Large receipt - the ledger says Large, the keys claim Party).
      localStorage.setItem("weather:pro_tier_id", "party_pack_root_beer_tier");
      localStorage.setItem("weather:adfree", "true");

      const revoked = revokeUnsupportedProState();
      expect(revoked).toBe("party_pack_root_beer_tier");
      // The raw grant keys are cleared...
      expect(localStorage.getItem("weather:pro_tier_id")).toBeNull();
      expect(localStorage.getItem("weather:adfree")).toBeNull();
      // ...but the legitimate receipt survives - it is not wiped to make the
      // downgrade happen.
      const receipts = getDonationReceipts();
      expect(receipts.map((r) => r.tierId)).toContain("large_root_beer_tier");
    });

    it("revokeUnsupportedProState is a no-op when a higher receipt supports the stored tier", () => {
      recordDonationReceipt("large_root_beer_tier", "paypal", "url_return");
      localStorage.setItem("weather:pro_tier_id", "medium_root_beer_tier");
      expect(revokeUnsupportedProState()).toBeNull();
      expect(localStorage.getItem("weather:pro_tier_id")).toBe("medium_root_beer_tier");
    });

    it("revokeUnsupportedProState is a no-op when the stored tier is backed by a receipt", () => {
      unlockTierDirectly("medium_root_beer_tier", {
        provider: "buymeacoffee",
        method: "self_reported",
      });
      expect(revokeUnsupportedProState()).toBeNull();
      // The grant survives intact.
      expect(getGrantedTierId()).toBe("medium_root_beer_tier");
    });
  });
});
