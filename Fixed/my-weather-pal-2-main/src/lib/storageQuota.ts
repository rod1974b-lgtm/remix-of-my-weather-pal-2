// src/lib/storageQuota.ts
//
// Device-level storage quota guard (2026-12-26).
//
// WHY THIS EXISTS
//   The app writes 200-470 KB base64 wallpapers into IndexedDB (wallpaperStorage.ts)
//   and its localStorage layer already evicts keys when the Safari ~5 MB limit is
//   near (storage.ts estimateCurrentUsage). But nothing measured the REAL device
//   budget - IndexedDB included - before a big write. On a phone that has little
//   free space, a large wallpaper save can fail mid-transaction or silently
//   corrupt the last good copy, and the user saw only a generic "failed to apply".
//
// WHAT LIVES HERE
//   - getDeviceStorageQuota(): navigator.storage.estimate() when the browser has
//     it (origin-wide, IndexedDB included), with a conservative localStorage-based
//     fallback flagged `supported: false`.
//   - assertHeadroomForWrite(): throws StorageQuotaError when the measured
//     headroom cannot fit an upcoming write. Callers catch it and surface the
//     localised "storage nearly full" message, which already exists
//     (t("storage_warning") in AppMenu) and points at the working Clear Cache
//     escape hatch.
//
// DELIBERATE CHOICES
//   - A heuristic estimate (no navigator.storage.estimate) is NEVER used to
//     block a write: a wrong guess that refuses a save is worse than a write
//     that the browser handles. Only a real measurement gates.
//   - This module imports nothing but constants, so it can be imported from
//     wallpaperStorage.ts without closing the storage.ts -> wallpaperStorage.ts
//     edge (the app keeps its dependency graph one-directional, see
//     wallpaperState.ts / storage.ts headers).

import { STORAGE_QUOTA } from "@/lib/constants";

/** Error thrown by assertHeadroomForWrite(); callers can branch on `name`. */
export class StorageQuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageQuotaError";
  }
}

export interface DeviceQuota {
  /** Estimated bytes currently used by this origin (localStorage + IndexedDB). */
  usageBytes: number;
  /** Estimated bytes the browser will allow this origin. */
  quotaBytes: number;
  /**
   * True when the numbers came from navigator.storage.estimate(); false when
   * they are the conservative fallback. Callers must not block writes on
   * unsupported estimates.
   */
  supported: boolean;
}

/**
 * Measure the origin's storage budget.
 *
 * navigator.storage.estimate() is supported in Chrome 101+, Safari 15.2+ and
 * Firefox 109+. Everywhere else we fall back to a localStorage byte scan plus
 * the app's own base estimate - flagged unsupported so callers only WARN,
 * never refuse, on that path.
 */
export async function getDeviceStorageQuota(): Promise<DeviceQuota> {
  if (typeof navigator !== "undefined" && typeof navigator.storage?.estimate === "function") {
    try {
      const { usage, quota } = await navigator.storage.estimate();
      if (typeof usage === "number" && typeof quota === "number" && quota > 0) {
        return { usageBytes: usage, quotaBytes: quota, supported: true };
      }
    } catch {
      // estimate() can reject on some private-browsing modes; fall through.
    }
  }

  return {
    usageBytes: estimateFallbackUsageBytes(),
    quotaBytes: STORAGE_QUOTA.SAFARI_QUOTA_BYTES,
    supported: false,
  };
}

/** UTF-16 scan of every localStorage key + the app's fixed base estimate. */
function estimateFallbackUsageBytes(): number {
  if (typeof window === "undefined") return STORAGE_QUOTA.BASE_ESTIMATED_USAGE;

  let total = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      const value = window.localStorage.getItem(key);
      total += (key.length + (value?.length ?? 0)) * 2;
    }
  } catch {
    return STORAGE_QUOTA.BASE_ESTIMATED_USAGE;
  }
  return total + STORAGE_QUOTA.BASE_ESTIMATED_USAGE;
}

/**
 * Headroom multiplier for a write. The browser stores the JS string plus
 * per-entry overhead, and we do not want the write to land exactly on the
 * quota boundary.
 */
const WRITE_HEADROOM_FACTOR = 1.2;

/**
 * Refuse an upcoming write of `bytesNeeded` when a real measurement shows the
 * origin has less than `bytesNeeded * WRITE_HEADROOM_FACTOR` free.
 *
 * - Resolves silently when the write fits, or when the estimate is only a
 *   heuristic (supported: false) - a guess must never block a save.
 * - Throws StorageQuotaError otherwise. The caller is expected to catch it and
 *   tell the user to clear cached data (AppMenu -> Clear Offline Cache), which
 *   empties both IndexedDB databases and the weather caches.
 */
export async function assertHeadroomForWrite(bytesNeeded: number): Promise<void> {
  if (!Number.isFinite(bytesNeeded) || bytesNeeded <= 0) return;

  const { usageBytes, quotaBytes, supported } = await getDeviceStorageQuota();
  if (!supported) return;

  const headroom = quotaBytes - usageBytes;
  if (headroom >= bytesNeeded * WRITE_HEADROOM_FACTOR) return;

  throw new StorageQuotaError(
    `not enough storage headroom: need ~${Math.round(bytesNeeded / 1024)} KB, have ~${Math.max(0, Math.round(headroom / 1024))} KB free`,
  );
}
