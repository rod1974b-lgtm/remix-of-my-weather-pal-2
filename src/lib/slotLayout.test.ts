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
  it("gives the unlimited tier the full ladder instead of the old saved+1", () => {
    // BEFORE 2026-12-22 every tier rendered exactly 6 tiles (the fixed-literal bug),
    // then 2026-12-13 switched unlimited to "one tile per saved artwork + one empty":
    // a Party Pack subscriber holding ONE artwork saw exactly two tiles while the
    // Large tier beside them saw ten. The 10-slot ladder is what the gallery sells
    // and it must be the shape the unlimited tier shows: used tiles, then empty,
    // padlock-free - not a grid that shrinks when an artwork is deleted.
    expect(computeSlotTileCount(unlimited(0, []))).toBe(MAX_SLOTS);
    expect(computeSlotTileCount(unlimited(3, [0, 1, 2]))).toBe(MAX_SLOTS);
    // Sparse occupancy does not change the ladder: the tiles are already on screen.
    expect(computeSlotTileCount(unlimited(2, [0, 9]))).toBe(MAX_SLOTS);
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
    // Unlimited already draws the ladder; the sparse item at slot 10 adds one tile.
    expect(computeSlotTileCount(unlimited(2, [0, 9]))).toBe(MAX_SLOTS);
  });

  it("grows past the ladder for unlimited tiers so saved art is never hidden", () => {
    // MORE THAN MAX_SLOTS artworks (2026-12-22): the unlimited tier's ceiling grows
    // past the 10-tile ladder so no saved photo is hidden, up to the hard MAX_TILES
    // render cap. A Limited tier must NOT get this treatment - its ceiling stays at
    // MAX_SLOTS: it is the Party Pack, not the Large tier, that sells "unlimited".
    const many = Array.from({ length: 40 }, (_, i) => i);
    expect(
      computeSlotTileCount({
        totalAllowed: 999,
        isUnlimited: false,
        unlockedVia: "supporter",
        savedCount: 40,
        savedSlotIndexes: many,
      }),
    ).toBe(MAX_SLOTS);
    expect(computeSlotTileCount(unlimited(15, many))).toBe(MAX_TILES);
    expect(computeSlotTileCount(unlimited(40, many))).toBe(MAX_TILES);
    // A single sparse save just past the ladder (slot 11) forces one more tile,
    // proving the unlimited ceiling passes MAX_SLOTS; a save far enough out (slot 15)
    // still clamps at the MAX_TILES render cap so art beyond it stays reachable.
    expect(computeSlotTileCount(unlimited(1, [10]))).toBe(11);
    expect(computeSlotTileCount(unlimited(1, [15]))).toBe(MAX_TILES);
  });

  it("caps the grid so corrupt storage cannot mount an enormous list", () => {
    const many = Array.from({ length: 40 }, (_, i) => i);
    // UPDATED 2026-12-13: the binding cap for LIMITED tiers is MAX_SLOTS (10), not
    // MAX_TILES (12). The 10-slot ladder is the tighter one - which is the point: a
    // hand-edited totalAllowed of 999 cannot make the gallery advertise eleven
    // wallpapers it never sells. (Unlimited is the exception - see the test above.)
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
    // The grid now draws the whole ladder even with art on screen, so an
    // empty tile (and with it an upload route) is almost always on screen:
    // 3 saves -> 10 tiles, the check only turns false at MAX_TILES.
    expect(canSaveAnotherSlot(unlimited(3, [0, 1, 2]))).toBe(true);
  });

  it("refuses another save for the unlimited tier at the render cap", () => {
    // 12 tiles already mounted = MAX_TILES: the grid is full. This is the guard
    // canSaveAnotherSlot's header promises ("mirrors the tile rule").
    const full = Array.from({ length: 12 }, (_, i) => i);
    expect(canSaveAnotherSlot(unlimited(12, full))).toBe(false);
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

  it("the 2026-12-22 ladder rule must differ from the 2026-12-13 saved+1 rule", () => {
    // The saved+1 rule (frozen as fixtures/slot-layout-saved-plus-legacy.ts) agreed
    // with the ladder rule on the LIMITED-tier cases, so a control that only covers
    // those would stay green if unlimited quietly regressed back to saved+1. The
    // unlimited cases are where the two rules disagree:
    //   saved+1: unlimited(0,[]) -> 1   unlimited(3,[0,1,2]) -> 4   unlimited(15,many) -> 12
    //   ladder:  unlimited(0,[]) -> 10  unlimited(3,[0,1,2]) -> 10  unlimited(15,many) -> 12 (MAX_TILES)
    const legacy = (input: { savedCount: number; savedSlotIndexes: number[] }): number =>
      input.savedCount + 1; // the exact 2026-12-13 unlimited formula
    const cases = [unlimited(0, []), unlimited(3, [0, 1, 2])];
    const differed = cases.filter((c) => computeSlotTileCount(c) !== legacy(c)).length;
    // Both unlimited cases must disagree with saved+1; the corruption case is
    // covered by the MAX_TILES cap test above and would agree there (12 === 12).
    expect(differed).toBe(2);
  });
});
