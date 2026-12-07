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
  ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE,
  TIER_PAYMENT_CONFIG,
  STORAGE_KEYS,
  RootBeerTier,
} from "./monetization";

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: vi.fn((key: string) => { delete store[key]; }),
    clear: vi.fn(() => { for (const key of Object.keys(store)) delete store[key]; }),
    key: vi.fn((index: number) => Object.keys(store)[index] || null),
    get length() { return Object.keys(store).length; },
    _store: store,
  };
})();

Object.defineProperty(global, "localStorage", { value: localStorageMock, writable: true });

// Mock window.dispatchEvent
const dispatchEventMock = vi.fn();
Object.defineProperty(global, "window", {
  value: { dispatchEvent: dispatchEventMock, location: { origin: "http://localhost:3000" } },
  writable: true,
});

// Mock import.meta.env
vi.stubGlobal("import.meta", {
  env: {
    VITE_APP_URL: "https://test.app",
    VITE_GOOGLE_PAY_GATEWAY: "test-gateway",
    VITE_GOOGLE_PAY_GATEWAY_MERCHANT_ID: "test-merchant",
    VITE_GOOGLE_PAY_MERCHANT_ID: "test-merchant-id",
  },
});

describe("monetization module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.clear();
    dispatchEventMock.mockClear();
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
      expect(isValidTierId(null as any)).toBe(false);
      expect(isValidTierId(undefined as any)).toBe(false);
      expect(isValidTierId(123 as any)).toBe(false);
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
      expect(new URL(url).searchParams.get("return")).toContain("tier=medium_root_beer_tier");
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
      const url = getDonationUrl("small_root_beer_tier", "unknown" as any);
      expect(url).toContain("buymeacoffee.com");
    });
  });

  describe("pending donation tier", () => {
    it("should set and get pending tier", () => {
      expect(setPendingDonationTier("small_root_beer_tier")).toBe(true);
      expect(localStorage.setItem).toHaveBeenCalledWith("weather:pending_donation_tier", "small_root_beer_tier");
      expect(getPendingDonationTier()).toBe("small_root_beer_tier");
    });

    it("should clear pending tier", () => {
      setPendingDonationTier("small_root_beer_tier");
      clearPendingDonationTier();
      expect(localStorage.removeItem).toHaveBeenCalledWith("weather:pending_donation_tier");
      expect(getPendingDonationTier()).toBeNull();
    });

    it("should return false in non-browser environment", () => {
      // Temporarily remove window
      const originalWindow = global.window;
      // @ts-ignore
      delete global.window;
      expect(setPendingDonationTier("small_root_beer_tier")).toBe(false);
      expect(getPendingDonationTier()).toBeNull();
      global.window = originalWindow;
    });
  });

  describe("isThankYouBackgroundUnlocked", () => {
    it("should return true when background is unlocked", () => {
      localStorageMock._store["weather:thankyou_bg:small_root_beer_tier"] = "true";
      expect(isThankYouBackgroundUnlocked("small_root_beer_tier")).toBe(true);
    });

    it("should return false when not unlocked", () => {
      expect(isThankYouBackgroundUnlocked("small_root_beer_tier")).toBe(false);
    });

    it("should return false in non-browser environment", () => {
      const originalWindow = global.window;
      // @ts-ignore
      delete global.window;
      expect(isThankYouBackgroundUnlocked("small_root_beer_tier")).toBe(false);
      global.window = originalWindow;
    });
  });

  describe("getAllUnlockedThankYouBackgrounds", () => {
    it("should return array of unlocked tier IDs", () => {
      localStorageMock._store["weather:thankyou_bg:small_root_beer_tier"] = "true";
      localStorageMock._store["weather:thankyou_bg:medium_root_beer_tier"] = "true";
      const unlocked = getAllUnlockedThankYouBackgrounds();
      expect(unlocked).toContain("small_root_beer_tier");
      expect(unlocked).toContain("medium_root_beer_tier");
      expect(unlocked.length).toBe(2);
    });
  });

  describe("getPaidTier", () => {
    it("should return tier ID from PRO_TIER_ID", () => {
      localStorageMock._store["weather:pro_tier_id"] = "medium_root_beer_tier";
      expect(getPaidTier()).toBe("medium_root_beer_tier");
    });

    it("should return highest unlocked tier", () => {
      localStorageMock._store["weather:monetization:large_root_beer_tier"] = "true";
      localStorageMock._store["weather:monetization:small_root_beer_tier"] = "true";
      expect(getPaidTier()).toBe("large_root_beer_tier");
    });

    it("should return null when no paid tier", () => {
      expect(getPaidTier()).toBeNull();
    });

    it("should ignore invalid tier in PRO_TIER_ID", () => {
      localStorageMock._store["weather:pro_tier_id"] = "invalid_tier";
      expect(getPaidTier()).toBeNull();
    });
  });

  describe("getPaidTierExpiry", () => {
    it("should return expiry timestamp", () => {
      const expiry = Date.now() + 86400000;
      localStorageMock._store["weather:pro_until"] = String(expiry);
      expect(getPaidTierExpiry()).toBe(expiry);
    });

    it("should return null when no expiry", () => {
      expect(getPaidTierExpiry()).toBeNull();
    });

    it("should return null for invalid number", () => {
      localStorageMock._store["weather:pro_until"] = "invalid";
      expect(getPaidTierExpiry()).toBeNull();
    });
  });

  describe("isAdFreeActive", () => {
    it("should return true when ADFREE is true", () => {
      localStorageMock._store["weather:adfree"] = "true";
      expect(isAdFreeActive()).toBe(true);
    });

    it("should return true when PRO_ADFREE is true", () => {
      localStorageMock._store["weather:pro_adfree"] = "true";
      expect(isAdFreeActive()).toBe(true);
    });

    it("should return true when tier has valid expiry", () => {
      localStorageMock._store["weather:pro_until"] = String(Date.now() + 86400000);
      localStorageMock._store["weather:pro_tier_id"] = "medium_root_beer_tier";
      expect(isAdFreeActive()).toBe(true);
    });

    it("should return false when expired", () => {
      localStorageMock._store["weather:pro_until"] = String(Date.now() - 86400000);
      localStorageMock._store["weather:pro_tier_id"] = "medium_root_beer_tier";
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
      expect(localStorageMock._store["weather:pro_tier"]).toBe("Small Root Beer");
      expect(localStorageMock._store["weather:pro_tier_id"]).toBe("small_root_beer_tier");
      expect(localStorageMock._store["weather:pro_slots"]).toBe("2");
      expect(localStorageMock._store["weather:pro_adfree"]).toBe("false");
      expect(localStorageMock._store["weather:adfree"]).toBe("false");
      expect(dispatchEventMock).toHaveBeenCalled();
    });

    it("should unlock medium tier with 30-day expiry", () => {
      const result = unlockTierDirectly("medium_root_beer_tier");
      expect(result).toBe(true);
      expect(localStorageMock._store["weather:pro_adfree"]).toBe("true");
      expect(localStorageMock._store["weather:adfree"]).toBe("true");
      expect(localStorageMock._store["weather:pro_until"]).toBeDefined();
      const expiry = parseInt(localStorageMock.getItem("weather:pro_until") ?? "");
      expect(expiry).toBeGreaterThan(Date.now());
      expect(expiry).toBeLessThanOrEqual(Date.now() + 31 * 24 * 60 * 60 * 1000);
    });

    it("should unlock large tier with 365-day expiry", () => {
      const result = unlockTierDirectly("large_root_beer_tier");
      expect(result).toBe(true);
      const expiry = parseInt(localStorageMock.getItem("weather:pro_until") ?? "");
      expect(expiry).toBeGreaterThan(Date.now() + 364 * 24 * 60 * 60 * 1000);
    });

    it("should unlock party pack with no expiry", () => {
      const result = unlockTierDirectly("party_pack_root_beer_tier");
      expect(result).toBe(true);
      expect(localStorageMock._store["weather:pro_until"]).toBeUndefined();
      expect(localStorageMock._store["weather:pro_adfree"]).toBe("true");
    });

    it("should return false for invalid tier", () => {
      expect(unlockTierDirectly("invalid")).toBe(false);
    });

    it("should return false in non-browser environment", () => {
      const originalWindow = global.window;
      // @ts-ignore
      delete global.window;
      expect(unlockTierDirectly("small_root_beer_tier")).toBe(false);
      global.window = originalWindow;
    });
  });

  describe("saveThankYouBackgroundForever", () => {
    it("should save background as unlocked", () => {
      expect(saveThankYouBackgroundForever("small_root_beer_tier")).toBe(true);
      expect(localStorageMock._store["weather:thankyou_bg:small_root_beer_tier"]).toBe("true");
    });
  });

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
      localStorageMock._store["weather:pending_donation_tier"] = "medium_root_beer_tier";
      const result = processPaymentReturnParams("?paid=true&tier=small_root_beer_tier");
      expect(result.success).toBe(false);
      expect(result.error).toBe("tier_mismatch");
    });

    it("should unlock tier on successful payment", () => {
      setPendingDonationTier("small_root_beer_tier");
      const result = processPaymentReturnParams("?paid=true&tier=small_root_beer_tier");
      expect(result.success).toBe(true);
      expect(result.tierId).toBe("small_root_beer_tier");
      expect(getPendingDonationTier()).toBeNull();
    });

    it("should handle PayPal return params", () => {
      setPendingDonationTier("medium_root_beer_tier");
      const result = processPaymentReturnParams("?payment_status=completed&custom=medium_root_beer_tier");
      expect(result.success).toBe(true);
      expect(result.tierId).toBe("medium_root_beer_tier");
    });

    it("should handle URLSearchParams object", () => {
      setPendingDonationTier("small_root_beer_tier");
      const params = new URLSearchParams("paid=true&tier=small_root_beer_tier");
      const result = processPaymentReturnParams(params);
      expect(result.success).toBe(true);
    });
  });
});