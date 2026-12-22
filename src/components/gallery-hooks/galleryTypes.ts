// src/components/gallery-hooks/galleryTypes.ts
// Type definitions for the AI Gallery feature
// Re-exported from gallery-hooks for consumers.

export interface UserSlotLimits {
  totalAllowed: number;
  unlockedVia: "free" | "ad_reward" | "supporter";
  isUnlimited: boolean;
  /** Slot indexes (0-based) currently unlocked by that slot's own 24h ad grant. */
  adUnlockedSlots?: number[];
}
