import { describe, it, expect, beforeAll } from "vitest";
import { createHash } from "node:crypto";
import { computeCodeHash, verifyPromoCode, claimPromoCode, VALID_CODE_HASHES } from "./promoCodes";

// jsdom does not provide WebCrypto subtle; stub window.crypto.subtle with Node's
// SHA-256 so computeCodeHash works in the test environment.
beforeAll(() => {
  const digest = async (_alg: string, data: Uint8Array) => {
    const buf = createHash("sha256").update(Buffer.from(data)).digest();
    return new Uint8Array(buf);
  };
  (globalThis as { window?: typeof globalThis }).window = globalThis;
  Object.defineProperty(globalThis, "crypto", {
    value: {
      subtle: { digest },
    },
    configurable: true,
  });
});

function hashOf(code: string): string {
  const normalized = code.trim().toUpperCase();
  return createHash("sha256").update(normalized).digest("hex");
}

describe("promoCodes module", () => {
  describe("computeCodeHash", () => {
    it("computes a SHA-256 hex digest", async () => {
      const hash = await computeCodeHash("TESTCODE");
      expect(hash).toMatch(/^[0-9a-f]{64}$/);
    });

    it("normalizes the input (trim + uppercase) before hashing", async () => {
      const hash1 = await computeCodeHash("  testcode  ");
      const hash2 = await computeCodeHash("TESTCODE");
      expect(hash1).toBe(hash2);
    });
  });

  describe("verifyPromoCode", () => {
    it("rejects unknown codes", async () => {
      const result = await verifyPromoCode("UNKNOWN_CODE");
      expect(result.valid).toBe(false);
      expect(result.message).toBe("Invalid promo code.");
    });

    it("accepts a synthetic valid code after registering it in VALID_CODE_HASHES", async () => {
      const code = "SYNTHETIC_VALID";
      const hash = hashOf(code);
      VALID_CODE_HASHES[hash] = {
        plan: "SMALL",
        campaign: "SMALL",
        tier: "Small Root Beer",
        slots: "2",
        adFree: "0 days",
        redeemBy: "2099-12-24",
      };

      const result = await verifyPromoCode(code);
      expect(result.valid).toBe(true);
      expect(result.plan).toBe("SMALL");
      expect(result.tier).toBe("Small Root Beer");
      expect(result.slots).toBe("2");
      expect(result.isLifetime).toBe(false);
    });

    it("rejects synthetic code with wrong expectedTier", async () => {
      const code = "SYNTHETIC_WRONGTIER";
      const hash = hashOf(code);
      VALID_CODE_HASHES[hash] = {
        plan: "SMALL",
        campaign: "SMALL",
        tier: "Small Root Beer",
        slots: "2",
        adFree: "0 days",
        redeemBy: "2099-12-24",
      };

      const result = await verifyPromoCode(code, "Medium Root Beer");
      expect(result.valid).toBe(false);
      expect(result.message).toContain("This code is for Small Root Beer, not Medium Root Beer.");
    });

    it("detects already-claimed codes", async () => {
      const code = "SYNTHETIC_CLAIMED";
      const hash = hashOf(code);
      localStorage.setItem(`weather:claimed_code:${hash}`, "true");

      const result = await verifyPromoCode(code);
      expect(result.valid).toBe(false);
      expect(result.message).toBe("This code has already been used.");
    });
  });

  describe("claimPromoCode", () => {
    it("claims a synthetic valid code and stores unlock data", async () => {
      const code = "SYNTHETIC_CLAIM";
      const hash = hashOf(code);
      VALID_CODE_HASHES[hash] = {
        plan: "PARTY",
        campaign: "PARTY",
        tier: "Party Pack Root Beer",
        slots: "Unlimited",
        adFree: "FOREVER",
        redeemBy: "2099-12-24",
      };

      const result = await claimPromoCode(code);
      expect(result.success).toBe(true);
      expect(result.message).toContain("Party Pack Root Beer unlocked");
      expect(localStorage.getItem(`weather:claimed_code:${hash}`)).toBe("true");
      expect(localStorage.getItem("weather:pro_unlocked")).toBe("true");
      expect(localStorage.getItem("weather:adfree")).toBe("true");

      // Second claim of same code must fail
      const result2 = await claimPromoCode(code);
      expect(result2.success).toBe(false);
      expect(result2.message).toBe("This code has already been used.");
    });

    it("returns failure for unknown code", async () => {
      const result = await claimPromoCode("UNKNOWN_CODE");
      expect(result.success).toBe(false);
    });
  });
});
