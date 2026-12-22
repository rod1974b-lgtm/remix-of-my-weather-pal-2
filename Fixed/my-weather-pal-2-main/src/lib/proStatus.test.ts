import { describe, it, expect, beforeEach } from "vitest";
import { readProPackage } from "./proStatus";
import { recordDonationReceipt, unlockTierDirectly } from "./monetization";

// 2026-12-21 item 6 — "free without paying". readProPackage() is the entitlement
// the UI actually renders (slots, ad-free, lifetime). Its raw reads used to stand
// on their own; now the ad-free and lifetime derives are receipt-gated, so a
// hand-written key grants nothing the ledger does not already prove.

describe("readProPackage receipt gate", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("reads a raw PRO_TIER_ID grant as free when the ledger is empty (negative control)", () => {
    localStorage.setItem("weather:pro_tier_id", "large_root_beer_tier");
    const pkg = readProPackage();
    expect(pkg.isUnlocked).toBe(false);
    expect(pkg.tierId).toBe("");
    expect(pkg.effectiveSlots).toBe(1);
    expect(pkg.adFree).toBe(false);
  });

  it("reads a raw ad-free flag as ads-on when no receipt exists (negative control)", () => {
    localStorage.setItem("weather:adfree", "true");
    localStorage.setItem("weather:pro_until", String(Date.now() + 86400000));
    const pkg = readProPackage();
    expect(pkg.adFree).toBe(false);
  });

  it("reads a raw lifetime flag as non-lifetime when no Party receipt exists (negative control)", () => {
    localStorage.setItem("weather:pro_lifetime", "true");
    localStorage.setItem("weather:pro_tier_id", "party_pack_root_beer_tier");
    const pkg = readProPackage();
    expect(pkg.isLifetime).toBe(false);
  });

  it("honours a receipt-backed grant (positive control)", () => {
    recordDonationReceipt("large_root_beer_tier", "paypal", "url_return");
    localStorage.setItem("weather:pro_tier_id", "large_root_beer_tier");
    const pkg = readProPackage();
    expect(pkg.isUnlocked).toBe(true);
    expect(pkg.tierId).toBe("large_root_beer_tier");
    expect(pkg.effectiveSlots).toBe(10);
  });

  it("honours a lifetime grant only with a Party receipt (positive control)", () => {
    recordDonationReceipt("party_pack_root_beer_tier", "buymeacoffee", "url_return");
    localStorage.setItem("weather:pro_tier_id", "party_pack_root_beer_tier");
    localStorage.setItem("weather:pro_lifetime", "true");
    const pkg = readProPackage();
    expect(pkg.isUnlocked).toBe(true);
    expect(pkg.effectiveSlots).toBe(999);
    expect(pkg.isLifetime).toBe(true);
  });

  it("keeps a legit grant when a receipt exists (the real unlock path)", () => {
    unlockTierDirectly("medium_root_beer_tier", {
      provider: "buymeacoffee",
      method: "self_reported",
    });
    const pkg = readProPackage();
    expect(pkg.isUnlocked).toBe(true);
    expect(pkg.tierId).toBe("medium_root_beer_tier");
    expect(pkg.adFree).toBe(true);
    expect(pkg.effectiveSlots).toBe(6);
  });
});
