// src/lib/promoCodes.test.ts
// Vitest unit tests for promo code validation
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  computeCodeHash,
  verifyPromoCode,
  claimPromoCode,
  redeemPromoCode,
  PromoValidationResult,
  VALID_CODE_HASHES,
} from "./promoCodes";

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: vi.fn((key: string) => { delete store[key]; }),
    clear: vi.fn(() => { store = {}; }),
    key: vi.fn((index: number) => Object.keys(store)[index] || null),
    get length() { return Object.keys(store).length; },
    _store: store,
  };
})();

Object.defineProperty(global, "localStorage", { value: localStorageMock, writable: true });

// Mock window.dispatchEvent
const dispatchEventMock = vi.fn();
Object.defineProperty(global, "window", {
  value: { dispatchEvent: dispatchEventMock },
  writable: true,
});

// Mock crypto.subtle.digest
const mockDigest = vi.fn();
Object.defineProperty(global, "crypto", {
  value: {
    subtle: {
      digest: mockDigest,
    },
  },
  writable: true,
});

describe("promoCodes module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.clear();
    dispatchEventMock.mockClear();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe("computeCodeHash", () => {
    it("should compute SHA-256 hash of code", async () => {
      const mockHash = new Uint8Array([0x12, 0x34, 0x56, 0x78]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      const result = await computeCodeHash("TEST123");
      expect(result).toBe("12345678");
      expect(mockDigest).toHaveBeenCalledWith("SHA-256", expect.any(Uint8Array));
    });

    it("should trim and uppercase code before hashing", async () => {
      const mockHash = new Uint8Array([0xab, 0xcd, 0xef]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      await computeCodeHash("  test code  ");
      const encoded = mockDigest.mock.calls[0][1];
      expect(new TextDecoder().decode(encoded)).toBe("TESTCODE");
    });

    it("should handle empty code", async () => {
      const mockHash = new Uint8Array([0x00]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      const result = await computeCodeHash("");
      expect(result).toBe("00");
    });
  });

  describe("verifyPromoCode", () => {
    it("should reject already claimed code", async () => {
      const code = "ALREADY_CLAIMED";
      const mockHash = new Uint8Array([0xaa, 0xbb, 0xcc]);
      mockDigest.mockResolvedValue(mockHash.buffer);
      localStorageMock._store[`weather:claimed_code:${"aabbcc".padStart(64, "0")}`] = "true";

      const result = await verifyPromoCode(code);
      expect(result.valid).toBe(false);
      expect(result.message).toBe("This code has already been used.");
    });

    it("should reject invalid code hash", async () => {
      const code = "INVALID";
      const mockHash = new Uint8Array([0xde, 0xad, 0xbe, 0xef]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      const result = await verifyPromoCode(code);
      expect(result.valid).toBe(false);
      expect(result.message).toBe("Invalid promo code.");
    });

    it("should reject expired code", async () => {
      // Create a hash that matches a known code but with past expiry
      const mockHash = new Uint8Array([
        0x21, 0x93, 0x49, 0xf7, 0x4b, 0x01, 0x4c, 0x3c,
        0x39, 0xa1, 0x9e, 0x4e, 0x70, 0x8f, 0x1f, 0x8b,
        0x24, 0x6d, 0x2b, 0xd4, 0x22, 0xee, 0xc8, 0x43,
        0xb1, 0x46, 0x3d, 0xe4, 0x96, 0x73, 0x99, 0x76
      ]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      // Override the VALID_CODE_HASHES for this test
      const originalDate = Date.now;
      vi.stubGlobal("Date", {
        now: () => new Date("2027-01-01").getTime(),
        toISOString: originalDate.prototype.toISOString,
      });

      const result = await verifyPromoCode("PARTY123");
      expect(result.valid).toBe(false);
      expect(result.message).toBe("Giveaway / Party Pack has ended");
    });

    it("should verify valid party pack code", async () => {
      const mockHash = new Uint8Array([
        0x21, 0x93, 0x49, 0xf7, 0x4b, 0x01, 0x4c, 0x3c,
        0x39, 0xa1, 0x9e, 0x4e, 0x70, 0x8f, 0x1f, 0x8b,
        0x24, 0x6d, 0x2b, 0xd4, 0x22, 0xee, 0xc8, 0x43,
        0xb1, 0x46, 0x3d, 0xe4, 0x96, 0x73, 0x99, 0x76
      ]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      const result = await verifyPromoCode("PARTY123");
      expect(result.valid).toBe(true);
      expect(result.plan).toBe("PARTY");
      expect(result.tier).toBe("Party Pack Root Beer");
      expect(result.slots).toBe("Unlimited");
      expect(result.adFree).toBe("FOREVER");
    });

    it("should verify valid small tier code", async () => {
      const mockHash = new Uint8Array([
        0x57, 0x21, 0x6b, 0x7c, 0x78, 0x02, 0x77, 0x54,
        0x14, 0x05, 0xed, 0xe9, 0x67, 0xda, 0xe8, 0x62,
        0x46, 0x43, 0xb8, 0x1c, 0x41, 0xba, 0x13, 0xe3,
        0x08, 0xfa, 0xfd, 0x7d, 0xe3, 0x91, 0xba, 0xf0
      ]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      const result = await verifyPromoCode("SMALL123");
      expect(result.valid).toBe(true);
      expect(result.plan).toBe("SMALL");
      expect(result.tier).toBe("Small Root Beer");
      expect(result.slots).toBe("2");
      expect(result.adFree).toBe("0 days");
    });

    it("should reject code for wrong expected tier", async () => {
      const mockHash = new Uint8Array([
        0x57, 0x21, 0x6b, 0x7c, 0x78, 0x02, 0x77, 0x54,
        0x14, 0x05, 0xed, 0xe9, 0x67, 0xda, 0xe8, 0x62,
        0x46, 0x43, 0xb8, 0x1c, 0x41, 0xba, 0x13, 0xe3,
        0x08, 0xfa, 0xfd, 0x7d, 0xe3, 0x91, 0xba, 0xf0
      ]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      const result = await verifyPromoCode("SMALL123", "Medium Root Beer");
      expect(result.valid).toBe(false);
      expect(result.message).toContain("This code is for Small Root Beer");
    });
  });

  describe("claimPromoCode", () => {
    it("should return success false for invalid code", async () => {
      const mockHash = new Uint8Array([0xde, 0xad, 0xbe, 0xef]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      const result = await claimPromoCode("INVALID");
      expect(result.success).toBe(false);
      expect(result.message).toBe("Invalid promo code.");
    });

    it("should return success false for already claimed code", async () => {
      const code = "CLAIMED";
      const mockHash = new Uint8Array([0xaa, 0xbb, 0xcc]);
      mockDigest.mockResolvedValue(mockHash.buffer);
      localStorageMock._store[`weather:claimed_code:${"aabbcc".padStart(64, "0")}`] = "true";

      const result = await claimPromoCode(code);
      expect(result.success).toBe(false);
      expect(result.message).toBe("This code has already been used.");
    });

    it("should unlock party pack with lifetime ad-free", async () => {
      const mockHash = new Uint8Array([
        0x21, 0x93, 0x49, 0xf7, 0x4b, 0x01, 0x4c, 0x3c,
        0x39, 0xa1, 0x9e, 0x4e, 0x70, 0x8f, 0x1f, 0x8b,
        0x24, 0x6d, 0x2b, 0xd4, 0x22, 0xee, 0xc8, 0x43,
        0xb1, 0x46, 0x3d, 0xe4, 0x96, 0x73, 0x99, 0x76
      ]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      const result = await claimPromoCode("PARTY123");
      expect(result.success).toBe(true);
      expect(localStorageMock._store["weather:pro_tier"]).toBe("Party Pack Root Beer");
      expect(localStorageMock._store["weather:pro_slots"]).toBe("Unlimited");
      expect(localStorageMock._store["weather:pro_adfree"]).toBe("FOREVER");
      expect(localStorageMock._store["weather:pro_plan"]).toBe("PARTY");
      expect(localStorageMock._store["weather:pro_tier_id"]).toBe("party_pack_root_beer_tier");
      expect(localStorageMock._store["weather:pro_unlocked"]).toBe("true");
      expect(localStorageMock._store["weather:monetization:party_pack_root_beer_tier"]).toBe("true");
      expect(localStorageMock._store["weather:pro_lifetime"]).toBe("true");
      expect(localStorageMock._store["weather:adfree"]).toBe("true");
      expect(dispatchEventMock).toHaveBeenCalled();
    });

    it("should unlock small tier with no ad-free", async () => {
      const mockHash = new Uint8Array([
        0x57, 0x21, 0x6b, 0x7c, 0x78, 0x02, 0x77, 0x54,
        0x14, 0x05, 0xed, 0xe9, 0x67, 0xda, 0xe8, 0x62,
        0x46, 0x43, 0xb8, 0x1c, 0x41, 0xba, 0x13, 0xe3,
        0x08, 0xfa, 0xfd, 0x7d, 0xe3, 0x91, 0xba, 0xf0
      ]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      const result = await claimPromoCode("SMALL123");
      expect(result.success).toBe(true);
      expect(localStorageMock._store["weather:pro_tier"]).toBe("Small Root Beer");
      expect(localStorageMock._store["weather:pro_slots"]).toBe("2");
      expect(localStorageMock._store["weather:pro_adfree"]).toBe("0 days");
      expect(localStorageMock._store["weather:adfree"]).toBe("false");
      expect(localStorageMock._store["weather:pro_lifetime"]).toBeUndefined();
      expect(localStorageMock._store["weather:pro_until"]).toBeUndefined();
    });

    it("should unlock medium tier with 30-day expiry", async () => {
      const mockHash = new Uint8Array([
        0x0a, 0xd3, 0x7f, 0x79, 0x94, 0x1a, 0x03, 0x5a,
        0x39, 0x42, 0xf7, 0x67, 0x52, 0x54, 0xa5, 0xdf,
        0xa0, 0xd6, 0xf9, 0x5b, 0x1f, 0x2d, 0x3f, 0x93,
        0x38, 0x8c, 0x03, 0xa7, 0x19, 0x3f, 0xc9, 0x0d
      ]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      const result = await claimPromoCode("MEDIUM123");
      expect(result.success).toBe(true);
      expect(localStorageMock._store["weather:pro_tier"]).toBe("Medium Root Beer");
      expect(localStorageMock._store["weather:pro_slots"]).toBe("4");
      expect(localStorageMock._store["weather:pro_adfree"]).toBe("30 days");
      expect(localStorageMock._store["weather:adfree"]).toBe("true");
      expect(localStorageMock._store["weather:pro_until"]).toBeDefined();
      const expiry = new Date(localStorageMock._store["weather:pro_until"]);
      const expectedExpiry = new Date();
      expectedExpiry.setDate(expectedExpiry.getDate() + 30);
      expect(expiry.getDate()).toBe(expectedExpiry.getDate());
    });

    it("should unlock large tier with 365-day expiry", async () => {
      const mockHash = new Uint8Array([
        0x84, 0x46, 0x8f, 0xa9, 0xca, 0xd6, 0x65, 0x2c,
        0x33, 0x73, 0x7d, 0xee, 0xda, 0x26, 0x5b, 0x19,
        0x00, 0xd8, 0xf2, 0x87, 0xff, 0x92, 0xb1, 0x4e,
        0x8c, 0x7c, 0x21, 0x2c, 0x20, 0xf6, 0x61, 0x3a
      ]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      const result = await claimPromoCode("LARGE123");
      expect(result.success).toBe(true);
      expect(localStorageMock._store["weather:pro_tier"]).toBe("Large Root Beer");
      expect(localStorageMock._store["weather:pro_slots"]).toBe("6");
      expect(localStorageMock._store["weather:pro_adfree"]).toBe("365 days");
      const expiry = new Date(localStorageMock._store["weather:pro_until"]);
      const expectedExpiry = new Date();
      expectedExpiry.setDate(expectedExpiry.getDate() + 365);
      expect(expiry.getDate()).toBe(expectedExpiry.getDate());
    });

    it("should mark code as claimed", async () => {
      const mockHash = new Uint8Array([
        0x57, 0x21, 0x6b, 0x7c, 0x78, 0x02, 0x77, 0x54,
        0x14, 0x05, 0xed, 0xe9, 0x67, 0xda, 0xe8, 0x62,
        0x46, 0x43, 0xb8, 0x1c, 0x41, 0xba, 0x13, 0xe3,
        0x08, 0xfa, 0xfd, 0x7d, 0xe3, 0x91, 0xba, 0xf0
      ]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      await claimPromoCode("SMALL123");
      const hash = "57216b7c780277541405ede967dae8624643b81c41ba13e308faffd7de391baf";
      expect(localStorageMock._store[`weather:claimed_code:${hash}`]).toBe("true");
    });
  });

  describe("redeemPromoCode", () => {
    it("should delegate to claimPromoCode", async () => {
      const mockHash = new Uint8Array([
        0x57, 0x21, 0x6b, 0x7c, 0x78, 0x02, 0x77, 0x54,
        0x14, 0x05, 0xed, 0xe9, 0x67, 0xda, 0xe8, 0x62,
        0x46, 0x43, 0xb8, 0x1c, 0x41, 0xba, 0x13, 0xe3,
        0x08, 0xfa, 0xfd, 0x7d, 0xe3, 0x91, 0xba, 0xf0
      ]);
      mockDigest.mockResolvedValue(mockHash.buffer);

      const result = await redeemPromoCode("SMALL123");
      expect(result.success).toBe(true);
      expect(result.tierId).toBe("small_root_beer_tier");
    });
  });

  describe("VALID_CODE_HASHES", () => {
    it("should contain party pack codes", () => {
      const partyHashes = Object.values(VALID_CODE_HASHES).filter(v => v.plan === "PARTY");
      expect(partyHashes.length).toBeGreaterThan(0);
      for (const hash of partyHashes) {
        expect(hash.tier).toBe("Party Pack Root Beer");
        expect(hash.slots).toBe("Unlimited");
        expect(hash.adFree).toBe("FOREVER");
      }
    });

    it("should contain small tier codes", () => {
      const smallHashes = Object.values(VALID_CODE_HASHES).filter(v => v.plan === "SMALL");
      expect(smallHashes.length).toBeGreaterThan(0);
      for (const hash of smallHashes) {
        expect(hash.tier).toBe("Small Root Beer");
        expect(hash.slots).toBe("2");
        expect(hash.adFree).toBe("0 days");
      }
    });

    it("should contain medium tier codes", () => {
      const mediumHashes = Object.values(VALID_CODE_HASHES).filter(v => v.plan === "MEDIUM");
      expect(mediumHashes.length).toBeGreaterThan(0);
      for (const hash of mediumHashes) {
        expect(hash.tier).toBe("Medium Root Beer");
        expect(hash.slots).toBe("4");
        expect(hash.adFree).toBe("30 days");
      }
    });

    it("should contain large tier codes", () => {
      const largeHashes = Object.values(VALID_CODE_HASHES).filter(v => v.plan === "LARGE");
      expect(largeHashes.length).toBeGreaterThan(0);
      for (const hash of largeHashes) {
        expect(hash.tier).toBe("Large Root Beer");
        expect(hash.slots).toBe("6");
        expect(hash.adFree).toBe("365 days");
      }
    });

    it("should have valid redeemBy dates", () => {
      for (const hash of Object.values(VALID_CODE_HASHES)) {
        expect(new Date(hash.redeemBy + "T23:59:59Z").getTime()).toBeGreaterThan(Date.now() - 86400000);
      }
    });
  });
});