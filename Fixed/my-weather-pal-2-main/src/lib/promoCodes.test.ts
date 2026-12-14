import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { createHash } from "node:crypto";
import {
  computeCodeHash,
  verifyPromoCode,
  claimPromoCode,
  VALID_CODE_HASHES,
} from "./promoCodes";
import { getDonationReceipts } from "./monetization";
import { readProPackage } from "./proStatus";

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

// A claim is a real grant now: it runs through monetization.unlockTierDirectly and
// mints a receipt. Storage therefore has to start clean per test, otherwise the
// ledger and the claimed-code guard from one test leak into the next.
beforeEach(() => {
  localStorage.clear();
});

/**
 * Hash a code the way verifyPromoCode()/claimPromoCode() do it: trim, uppercase, and
 * strip ALL whitespace. Codes with no internal spaces hash identically either way, so
 * the older tests below read the same whether or not the whitespace is removed here.
 */
function hashOf(code: string): string {
  const normalized = code.trim().toUpperCase().replace(/\s+/g, "");
  return createHash("sha256").update(normalized).digest("hex");
}

const SYNTH_TIER = {
  SMALL: {
    plan: "SMALL",
    campaign: "SMALL",
    tier: "Small Root Beer",
    slots: "2",
    adFree: "0 days",
    redeemBy: "2099-12-24",
  },
  MEDIUM: {
    plan: "MEDIUM",
    campaign: "MEDIUM",
    tier: "Medium Root Beer",
    slots: "4",
    adFree: "30 days",
    redeemBy: "2099-12-24",
  },
  LARGE: {
    plan: "LARGE",
    campaign: "LARGE",
    tier: "Large Root Beer",
    slots: "6",
    adFree: "365 days",
    redeemBy: "2099-12-24",
  },
  PARTY: {
    plan: "PARTY",
    campaign: "PARTY",
    tier: "Party Pack Root Beer",
    slots: "Unlimited",
    adFree: "FOREVER",
    redeemBy: "2099-12-24",
  },
} as const;

type CodeRecord = {
  plan: string;
  campaign: string;
  tier: string;
  slots: string;
  adFree: string;
  redeemBy: string;
};

function register(code: string, rec: CodeRecord) {
  VALID_CODE_HASHES[hashOf(code)] = rec;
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
      register(code, { ...SYNTH_TIER.SMALL });

      const result = await verifyPromoCode(code);
      expect(result.valid).toBe(true);
      expect(result.plan).toBe("SMALL");
      expect(result.tier).toBe("Small Root Beer");
      expect(result.slots).toBe("2");
      expect(result.isLifetime).toBe(false);
    });

    it("rejects synthetic code with wrong expectedTier", async () => {
      const code = "SYNTHETIC_WRONGTIER";
      register(code, { ...SYNTH_TIER.SMALL });

      const result = await verifyPromoCode(code, "Medium Root Beer");
      expect(result.valid).toBe(false);
      expect(result.message).toContain(
        "This code is for Small Root Beer, not Medium Root Beer.",
      );
    });

    it("detects already-claimed codes", async () => {
      const code = "SYNTHETIC_CLAIMED";
      localStorage.setItem(`weather:claimed_code:${hashOf(code)}`, "true");

      const result = await verifyPromoCode(code);
      expect(result.valid).toBe(false);
      expect(result.message).toBe("This code has already been used.");
    });
  });

  describe("claimPromoCode", () => {
    it("claims a synthetic valid code and records it as used", async () => {
      const code = "SYNTHETIC_CLAIM";
      register(code, { ...SYNTH_TIER.PARTY });

      const result = await claimPromoCode(code);
      expect(result.success).toBe(true);
      expect(result.message).toContain("Party Pack Root Beer unlocked");
      expect(localStorage.getItem(`weather:claimed_code:${hashOf(code)}`)).toBe(
        "true",
      );

      // The grant is the shared one now, so the keys every other reader uses are set.
      expect(localStorage.getItem("weather:pro_tier_id")).toBe(
        "party_pack_root_beer_tier",
      );
      expect(
        localStorage.getItem("weather:monetization:party_pack_root_beer_tier"),
      ).toBe("true");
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

    // ---- 2026-12-14 promo round ----

    it("writes a receipt to the donation ledger (method promo_code)", async () => {
      register("HARNESS-SMALL-LEDGER", { ...SYNTH_TIER.SMALL });
      const result = await claimPromoCode("HARNESS-SMALL-LEDGER");
      expect(result.success).toBe(true);

      const receipts = getDonationReceipts();
      // Before this fix the ledger was empty after a redeem - that was the defect.
      expect(receipts).toHaveLength(1);
      expect(receipts[0]?.method).toBe("promo_code");
      expect(receipts[0]?.provider).toBe("promo");
      expect(receipts[0]?.tierId).toBe("small_root_beer_tier");
    });

    it("refuses a spaced re-claim of a code claimed without spaces", async () => {
      // verify and claim must normalise identically or the same voucher redeems twice.
      register("WPL LARGE ABC", { ...SYNTH_TIER.LARGE });

      const first = await claimPromoCode("WPLLARGEABC");
      expect(first.success).toBe(true);

      const again = await claimPromoCode("WPL LARGE ABC");
      expect(again.success).toBe(false);
      expect(again.message).toBe("This code has already been used.");

      const againLower = await claimPromoCode("wpl large abc");
      expect(againLower.success).toBe(false);
      expect(againLower.message).toBe("This code has already been used.");

      // The failed attempts must not mint receipts either.
      expect(getDonationReceipts()).toHaveLength(1);
    });

    it("grants the ladder's slots, not the slots printed on the code record", async () => {
      // Small code record says 2, Medium 4, Large 6 - the ladder is 3 / 6 / 10.
      const cases: Array<[string, CodeRecord, number | "Unlimited"]> = [
        ["LADDER-SMALL", SYNTH_TIER.SMALL, 3],
        ["LADDER-MEDIUM", SYNTH_TIER.MEDIUM, 6],
        ["LADDER-LARGE", SYNTH_TIER.LARGE, 10],
        ["LADDER-PARTY", SYNTH_TIER.PARTY, "Unlimited"],
      ];
      for (const [code, rec, expected] of cases) {
        localStorage.clear();
        VALID_CODE_HASHES[hashOf(code)] = { ...rec };
        const res = await claimPromoCode(code);
        expect(res.success, code).toBe(true);
        expect(readProPackage().slots, code).toBe(expected);
      }
    });

    it("refuses a code whose tier name is not a real tier", async () => {
      VALID_CODE_HASHES[hashOf("HARNESS-BADTIER")] = {
        plan: "SMALL",
        campaign: "X",
        tier: "Mystery Bucket",
        slots: "2",
        adFree: "0 days",
        redeemBy: "2099-12-24",
      };

      const result = await claimPromoCode("HARNESS-BADTIER");
      expect(result.success).toBe(false);
      // Nothing was granted, and the code is not marked used.
      expect(getDonationReceipts()).toHaveLength(0);
      expect(localStorage.getItem("weather:pro_tier_id")).toBeNull();
      expect(
        localStorage.getItem(
          `weather:claimed_code:${hashOf("HARNESS-BADTIER")}`,
        ),
      ).toBeNull();
    });
  });
});
