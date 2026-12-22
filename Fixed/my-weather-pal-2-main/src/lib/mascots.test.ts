import { describe, it, expect, beforeEach } from "vitest";
import { MASCOTS, isMascotUnlocked } from "./mascots";
import { recordDonationReceipt } from "./monetization";

// 2026-12-21 item 6 — "free without paying". isMascotUnlocked used to read the
// raw `weather:pro_tier` key, which holds the tier NAME the grant path writes
// ("Medium Root Beer"). That name matches NONE of the map's level words, so the
// check was wrong in BOTH directions: a real supporter kept their tier mascots
// locked, while a hand-edited `weather:pro_tier = "party_pack"` minted the VIP
// mascot for free. It now derives the level from the RECEIPT-GATED tier id.

const byDefault = (tier: string) => MASCOTS.find((m) => m.defaultTier === tier)!;

describe("isMascotUnlocked receipt gate", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("free mascot is always unlocked, paid mascots are locked with no receipt (negative control)", () => {
    // A raw key write that used to grant the VIP mascot for free now grants nothing.
    localStorage.setItem("weather:pro_tier", "party_pack");
    expect(isMascotUnlocked(byDefault("free"))).toBe(true);
    expect(isMascotUnlocked(byDefault("party_pack"))).toBe(false);
  });

  it("a genuine supporter unlocks the mascots up to their tier (positive control)", () => {
    recordDonationReceipt("large_root_beer_tier", "paypal", "url_return");
    localStorage.setItem("weather:pro_tier_id", "large_root_beer_tier");
    expect(isMascotUnlocked(byDefault("small"))).toBe(true);
    expect(isMascotUnlocked(byDefault("medium"))).toBe(true);
    expect(isMascotUnlocked(byDefault("large"))).toBe(true);
    // Large does not reach the VIP (party_pack) mascot.
    expect(isMascotUnlocked(byDefault("party_pack"))).toBe(false);
  });

  it("a Party Pack receipt unlocks the Golden Beaver VIP mascot (positive control)", () => {
    recordDonationReceipt("party_pack_root_beer_tier", "buymeacoffee", "url_return");
    localStorage.setItem("weather:pro_tier_id", "party_pack_root_beer_tier");
    expect(isMascotUnlocked(byDefault("party_pack"))).toBe(true);
    expect(isMascotUnlocked(byDefault("large"))).toBe(true);
  });
});
