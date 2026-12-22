/**
 * FROZEN NEGATIVE-CONTROL FIXTURE (2026-12-22, check 7 "GALLERY SLOTS NOT SHOWING").
 *
 * This is the 2026-12-13 version of src/lib/slotLayout.ts: the 10-slot ladder era
 * whose unlimited rule was "one tile per saved artwork, plus one empty". It is
 * imported ONLY by verification/group-d/slots-tab-ladder.check.mjs to prove the
 * rule that shipped at the time reproduced the reported symptom (a Party Pack
 * user with 1 saved photo saw 2 tiles: 1 used + 1 empty).
 *
 * Do not edit. If the live slotLayout.ts regresses back to this behaviour, the
 * check's "live rule returns the full ladder" assertion and the negative-control
 * "differs from saved+1" test both flip to FAIL.
 */

export const MAX_TILES = 12;
export const MAX_SLOTS = 10;

export const AD_UNLOCKABLE_SLOTS = [1, 2] as const;

export interface SlotLayoutInput {
  totalAllowed: number;
  isUnlimited: boolean;
  unlockedVia: "free" | "ad_reward" | "supporter";
  adUnlockedSlots?: number[];
  savedCount: number;
  savedSlotIndexes: number[];
}

function highestSavedSlot(indexes: number[]): number {
  let max = -1;
  for (const i of indexes) {
    if (typeof i === "number" && Number.isInteger(i) && i >= 0) max = Math.max(max, i);
  }
  return max;
}

function adReach(adUnlockedSlots: number[] | undefined): number {
  if (!Array.isArray(adUnlockedSlots)) return 0;
  const set = new Set(
    adUnlockedSlots.filter((i) => typeof i === "number" && Number.isInteger(i) && i >= 0),
  );
  let reach = 0;
  while (set.has(1 + reach)) reach++;
  return reach;
}

// The 2026-12-13 rule, unchanged: unlimited = saved + 1 (one tile per saved
// artwork plus one empty), the whole defect the 2026-12-22 round removed.
export function computeSlotTileCount(input: SlotLayoutInput): number {
  const { totalAllowed, isUnlimited, unlockedVia, savedCount, savedSlotIndexes } = input;

  const saved = Number.isInteger(savedCount) && savedCount > 0 ? savedCount : 0;
  const highest = highestSavedSlot(savedSlotIndexes);

  const entitlement = isUnlimited ? saved + 1 : totalAllowed;
  const teaser = unlockedVia === "free" ? 3 : 1;
  const adBonus = unlockedVia === "free" ? adReach(input.adUnlockedSlots) : 0;

  const wanted = Math.max(entitlement, teaser, saved, highest + 1, 1);
  return Math.min(Math.max(wanted, entitlement + adBonus), MAX_SLOTS, MAX_TILES);
}

export function canSaveAnotherSlot(input: SlotLayoutInput): boolean {
  if (input.isUnlimited) return computeSlotTileCount(input) < MAX_TILES;
  const highest = highestSavedSlot(input.savedSlotIndexes);
  return computeSlotTileCount(input) > Math.max(highest, 0) + 1 || highest === -1;
}
