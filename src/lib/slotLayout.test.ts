/**
 * slotLayout.test.ts - the rule behind the Gallery's wallpaper-slot grid.
 *
 * Written as a module test rather than a rendering test because the thing being fixed
 * was a decision, not markup: GallerySlotsTab.tsx used Array.from({ length: 6 }) and
 * that literal was the whole bug. Testing the decision directly means the bug cannot
 * come back just because someone edits JSX.
 *
 * A negative control is included on purpose. If the new rule agreed with the old
 * hard-coded 6 in every case, all of these assertions would pass and prove nothing.
 * "shouldHaveFailed" is the only assertion allowed to be false.
 */
import { describe, it, expect } from "vitest";
import { computeSlotTileCount, canSaveAnotherSlot, MAX_SLOTS, MAX_TILES } from "./slotLayout";

const unlimited = (savedCount: number, savedSlotIndexes: number[]) => ({
  totalAllowed: 999,
  isUnlimited: true,
  unlockedVia: "supporter" as const,
  savedCount,
  savedSlotIndexes,
});

describe("computeSlotTileCount", () => {
  it("gives the unlimited tier a real grid instead of the old fixed 6", () => {
    // Before this change every tier rendered exactly 6 tiles. A Party Pack subscriber
    // (effectiveSlots 999) therefore saw 4 padlocks on the tier that promises unlimited.
    expect(computeSlotTileCount(unlimited(0, []))).toBe(1);
    expect(computeSlotTileCount(unlimited(3, [0, 1, 2]))).toBe(4);
  });

  it("keeps the locked ad slots visible for free users", () => {
    // The "Watch Ad (24h)" button is rendered inside each locked ad-slot tile. If the
    // grid stopped at totalAllowed (1), those tiles disappear and so does the only
    // route to an ad unlock.
    //
    // UPDATED 2026-12-13 to 3, not 2: the 10-slot ladder gives a free user TWO
    // ad-unlockable slots (#2 and #3, see AD_UNLOCKABLE_SLOTS), so the teaser row is
    // three tiles. The assertion was still expecting the single-teaser layout.
    expect(
      computeSlotTileCount({
        totalAllowed: 1,
        isUnlimited: false,
        unlockedVia: "free",
        savedCount: 0,
        savedSlotIndexes: [],
      }),
    ).toBe(3);
  });

  it("does not show the ad teaser for tiers that do not need it", () => {
    expect(
      computeSlotTileCount({
        totalAllowed: 1,
        isUnlimited: false,
        unlockedVia: "supporter",
        savedCount: 0,
        savedSlotIndexes: [],
      }),
    ).toBe(1);
  });

  it("honours an entitlement larger than the old literal", () => {
    expect(
      computeSlotTileCount({
        totalAllowed: 8,
        isUnlimited: false,
        unlockedVia: "supporter",
        savedCount: 2,
        savedSlotIndexes: [0, 1],
      }),
    ).toBe(8);
  });

  it("renders the ad-bonus entitlement of 2", () => {
    expect(
      computeSlotTileCount({
        totalAllowed: 2,
        isUnlimited: false,
        unlockedVia: "ad_reward",
        savedCount: 1,
        savedSlotIndexes: [0],
      }),
    ).toBe(2);
  });

  it("never hides saved artwork when a tier has lapsed", () => {
    // Storage can hold more than the current entitlement. Shrinking the grid to
    // totalAllowed would make lapsed art look deleted.
    expect(
      computeSlotTileCount({
        totalAllowed: 1,
        isUnlimited: false,
        unlockedVia: "free",
        savedCount: 5,
        savedSlotIndexes: [0, 1, 2, 3, 4],
      }),
    ).toBe(5);
  });

  it("reaches the highest occupied slot when slotIndex is sparse", () => {
    // SavedItem.slotIndex is optional, so two items can sit at slots 0 and 5.
    // Counting items alone renders 3 tiles and hides the artwork at slot 5.
    expect(
      computeSlotTileCount({
        totalAllowed: 1,
        isUnlimited: false,
        unlockedVia: "free",
        savedCount: 2,
        savedSlotIndexes: [0, 5],
      }),
    ).toBe(6);
    expect(computeSlotTileCount(unlimited(2, [0, 9]))).toBe(10);
  });

  it("caps the grid so corrupt storage cannot mount an enormous list", () => {
    const many = Array.from({ length: 40 }, (_, i) => i);
    // UPDATED 2026-12-13: the binding cap is now MAX_SLOTS (10), not MAX_TILES (12).
    // computeSlotTileCount takes the minimum of both, and the 10-slot ladder is the
    // tighter one - which is the point: a hand-edited totalAllowed of 999 cannot make
    // the gallery advertise eleven wallpapers it never sells.
    expect(
      computeSlotTileCount({
        totalAllowed: 999,
        isUnlimited: false,
        unlockedVia: "supporter",
        savedCount: 40,
        savedSlotIndexes: many,
      }),
    ).toBe(MAX_SLOTS);
    // Both ceilings exist and only one of them bites. Asserting the relationship keeps
    // MAX_TILES honest: if someone raises MAX_SLOTS past it, this fails loudly instead
    // of the grid quietly stopping somewhere the tests never mention.
    expect(MAX_SLOTS).toBeLessThan(MAX_TILES);
  });

  it("ignores nonsense slotIndex values instead of producing NaN", () => {
    const n = computeSlotTileCount({
      totalAllowed: 1,
      isUnlimited: false,
      unlockedVia: "free",
      savedCount: 2,
      savedSlotIndexes: [-5, 1.5, NaN, 3],
    });
    expect(Number.isInteger(n)).toBe(true);
    expect(n).toBe(4); // slot 3 is the only valid index -> 4 tiles
  });

  it("always renders at least one tile, even with totalAllowed 0", () => {
    expect(
      computeSlotTileCount({
        totalAllowed: 0,
        isUnlimited: false,
        unlockedVia: "supporter",
        savedCount: 0,
        savedSlotIndexes: [],
      }),
    ).toBe(1);
  });
});

describe("canSaveAnotherSlot", () => {
  it("allows another save for the unlimited tier while under the cap", () => {
    expect(canSaveAnotherSlot(unlimited(3, [0, 1, 2]))).toBe(true);
  });
});

describe("negative control", () => {
  it("the new rule must differ from the old hard-coded 6 on the cases that matter", () => {
    const OLD = 6;
    const cases = [
      unlimited(0, []),
      unlimited(3, [0, 1, 2]),
      {
        totalAllowed: 8,
        isUnlimited: false,
        unlockedVia: "supporter" as const,
        savedCount: 2,
        savedSlotIndexes: [0, 1],
      },
      {
        totalAllowed: 1,
        isUnlimited: false,
        unlockedVia: "free" as const,
        savedCount: 0,
        savedSlotIndexes: [],
      },
    ];
    const differed = cases.filter((c) => computeSlotTileCount(c) !== OLD).length;
    // If this assertion ever holds, the tests above have stopped meaning anything.
    expect(differed >= 3).toBe(true);
  });
});
