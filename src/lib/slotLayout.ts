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
 *   unlimited  -> one tile per saved artwork, plus one empty tile to add another.
 *                 999 tiles is not a renderable grid; showing "unlimited" honestly is
 *                 better than drawing a thousand squares or claiming six.
 *   limited    -> every entitled slot.
 *   always     -> never fewer tiles than the artwork actually saved, and never fewer
 *                 than the highest occupied slot + 1. SavedItem.slotIndex is optional,
 *                 so two items can sit at slots 0 and 5; counting only the items would
 *                 draw three tiles and hide the one at slot 5. Storage can also hold
 *                 more than the current entitlement when a tier lapses - hiding those
 *                 images would read as data loss, and it would make the lapse look
 *                 like a deletion.
 *   free       -> slot #2 stays visible although it is locked, because the
 *                 "Watch Ad (24h)" button is rendered inside that tile. Dropping the
 *                 tile removes the only route to the ad bonus.
 *
 *   CAPPED at MAX_TILES so a corrupted or hand-edited artwork list cannot mount a
 *   thousand nodes inside a modal. The cap never hides art: to exceed it you would have
 *   to save more images than the cap, and every save needs a visible slot first.
 */

export const MAX_TILES = 12;

export interface SlotLayoutInput {
  /** Tiles the entitlement allows. Ignored when isUnlimited. */
  totalAllowed: number;
  isUnlimited: boolean;
  unlockedVia: "free" | "ad_reward" | "supporter";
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

export function computeSlotTileCount(input: SlotLayoutInput): number {
  const { totalAllowed, isUnlimited, unlockedVia, savedCount, savedSlotIndexes } = input;

  const saved = Number.isInteger(savedCount) && savedCount > 0 ? savedCount : 0;
  const highest = highestSavedSlot(savedSlotIndexes);

  const entitlement = isUnlimited ? saved + 1 : totalAllowed;
  // Free users keep the locked second slot on screen: it carries the ad-unlock button.
  const teaser = unlockedVia === "free" ? 2 : 1;

  const wanted = Math.max(entitlement, teaser, saved, highest + 1, 1);
  return Math.min(wanted, MAX_TILES);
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
