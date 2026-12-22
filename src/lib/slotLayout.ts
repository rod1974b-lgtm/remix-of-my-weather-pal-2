/**
 * slotLayout.ts - how many wallpaper-slot tiles the Gallery renders.
 *
 * WHY THIS IS ITS OWN MODULE
 *   The number used to be a literal inside GallerySlotsTab.tsx:
 *       Array.from({ length: 6 })
 *   Six had no relationship to anything. proStatus reports effectiveSlots 999 for the
 *   unlimited tier, so a Party Pack subscriber - the tier whose whole pitch is
 *   unlimited wallpapers - saw six tiles, four of them showing a padlock. That is a
 *   paid feature displayed as a locked one. The literal also clipped the other way: a
 *   tier entitled to more than six slots could not display what the user owned, and
 *   artwork already saved at slot 7 was invisible.
 *
 *   Pulling the rule out here makes it testable without rendering anything, which is
 *   how it was checked (see slotLayout.test.ts). The component keeps the presentation;
 *   this keeps the decision.
 *
 * THE RULE
 *   unlimited  -> the whole MAX_SLOTS ladder, used tiles first and the rest empty.
 *                 (UPDATED 2026-12-22.) The rule used to be "saved + 1", which meant a
 *                 Party Pack subscriber holding one artwork saw exactly two tiles: one
 *                 photo and one "Upload Photo". The tier that sells unlimited slots was
 *                 shown a smaller grid than the Large tier, and the ladder the gallery
 *                 advertises was invisible. saved + 1 also made the grid shrink every
 *                 time an artwork was deleted, so the shape of the grid changed under
 *                 the user's cursor. "Unlimited" is now shown as the ladder plus a
 *                 ceiling that grows past MAX_SLOTS (up to MAX_TILES) when more artwork
 *                 is already saved than the ladder has tiles, so nothing is hidden.
 *   limited    -> every entitled slot.
 *   always     -> never fewer tiles than the artwork actually saved, and never fewer
 *                 than the highest occupied slot + 1. SavedItem.slotIndex is optional,
 *                 so two items can sit at slots 0 and 5; counting only the items would
 *                 draw three tiles and hide the one at slot 5. Storage can also hold
 *                 more than the current entitlement when a tier lapses - hiding those
 *                 images would read as data loss, and it would make the lapse look
 *                 like a deletion.
 *   free       -> the three non-tier slots stay visible although slots #2 and #3
 *                 are locked, because the "Watch Ad (24h)" buttons are rendered
 *                 inside those tiles. Dropping a tile removes the only route to
 *                 that slot's ad bonus.
 *
 *   CAPPED at MAX_TILES so a corrupted or hand-edited artwork list cannot mount a
 *   thousand nodes inside a modal. The cap never hides art: to exceed it you would have
 *   to save more images than the cap, and every save needs a visible slot first.
 */

export const MAX_TILES = 12;

/**
 * The advertised gallery is a 10-slot grid (Group D item 5):
 *   slot 1        free forever
 *   slots 2-3     unlocked per-slot by a rewarded ad for 24 hours (or included
 *                 in any tier, since every tier's slot count covers them)
 *   slots 4-10    unlocked by tiers: Small reaches 3, Medium 6, Large 10,
 *                 Party Pack unlimited.
 * MAX_SLOTS is the permanent ceiling of that ladder; MAX_TILES stays the render cap.
 */
export const MAX_SLOTS = 10;

/** Slots a free user can reach without paying, i.e. those with a Watch-Ad button. */
export const AD_UNLOCKABLE_SLOTS = [1, 2] as const;

export interface SlotLayoutInput {
  /** Tiles the entitlement allows. Ignored when isUnlimited. */
  totalAllowed: number;
  isUnlimited: boolean;
  unlockedVia: "free" | "ad_reward" | "supporter";
  /** Per-slot 24h ad grants (slot indexes), e.g. [1] when only slot #2 is ad-unlocked. */
  adUnlockedSlots?: number[];
  /** Number of saved artworks. */
  savedCount: number;
  /** Their slotIndex values; absent means "no explicit slot". */
  savedSlotIndexes: number[];
}

function highestSavedSlot(indexes: number[]): number {
  let max = -1;
  for (const i of indexes) {
    // Ignore non-integers and negatives rather than trusting the array: a corrupted
    // storage entry must not produce a tile count of NaN or a huge number.
    if (typeof i === "number" && Number.isInteger(i) && i >= 0) max = Math.max(max, i);
  }
  return max;
}

/**
 * How high the ad grants alone reach. Each of slots 2 and 3 has its own 24h timer,
 * so they can be unlocked independently - but a grant only ever extends the grid if
 * it is contiguous above the entitlement (an unlocked slot 3 with a locked slot 2
 * is the free teaser plus one: the same two tiles the free teaser already draws).
 */
function adReach(adUnlockedSlots: number[] | undefined): number {
  if (!Array.isArray(adUnlockedSlots)) return 0;
  const set = new Set(
    adUnlockedSlots.filter((i) => typeof i === "number" && Number.isInteger(i) && i >= 0),
  );
  let reach = 0;
  while (set.has(1 + reach)) reach++;
  return reach;
}

export function computeSlotTileCount(input: SlotLayoutInput): number {
  const { totalAllowed, isUnlimited, unlockedVia, savedCount, savedSlotIndexes } = input;

  const saved = Number.isInteger(savedCount) && savedCount > 0 ? savedCount : 0;
  const highest = highestSavedSlot(savedSlotIndexes);

  // Unlimited renders the advertised ladder rather than saved+1 (see the header note),
  // but never fewer tiles than the artwork already on screen.
  const entitlement = isUnlimited ? Math.max(MAX_SLOTS, highest + 1) : totalAllowed;
  // Free users keep the locked ad slots on screen: they carry the Watch-Ad buttons.
  const teaser = unlockedVia === "free" ? 3 : 1;
  // A 24h ad grant widens the grid above the tier entitlement, up to MAX_SLOTS.
  const adBonus = unlockedVia === "free" ? adReach(input.adUnlockedSlots) : 0;

  const wanted = Math.max(entitlement, teaser, saved, highest + 1, 1);
  // For a limited tier the grid never advertises more than the 10-slot ladder, even
  // with both ad grants. Unlimited is the exception: its entitlement can pass MAX_SLOTS
  // when more artwork is saved than the ladder has tiles, and hiding it would read as
  // data loss. MAX_TILES is the hard render ceiling for every case.
  const ceiling = isUnlimited ? MAX_TILES : Math.min(MAX_SLOTS, MAX_TILES);
  return Math.min(Math.max(wanted, entitlement + adBonus), ceiling);
}

/**
 * Whether one more artwork can be saved into a new slot.
 * The Gallery offers an upload button on every unlocked tile, so this mirrors the
 * tile rule instead of consulting a second, different notion of capacity.
 */
export function canSaveAnotherSlot(input: SlotLayoutInput): boolean {
  if (input.isUnlimited) return computeSlotTileCount(input) < MAX_TILES;
  const highest = highestSavedSlot(input.savedSlotIndexes);
  return computeSlotTileCount(input) > Math.max(highest, 0) + 1 || highest === -1;
}
