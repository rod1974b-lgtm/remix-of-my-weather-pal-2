// src/components/GallerySlotsTab.tsx
import React, { useRef } from "react";
import { useTranslation } from "react-i18next";
import type { SavedItem } from "@/lib/wallpaperStorage";
import { computeSlotTileCount, MAX_SLOTS } from "@/lib/slotLayout";
import { AD_UNLOCKABLE_SLOT_INDEXES } from "@/lib/monetization";
import type { UserSlotLimits } from "./gallery-hooks";
import { resolveAssetUrl, getPictureSources } from "@/lib/cdn";

const LOCAL_FALLBACK_IMAGE = "/backgrounds/vibrant/ratchaburi_haze.jpg";

interface GallerySlotsTabProps {
  slotLimits: UserSlotLimits;
  savedArtworks: SavedItem[];
  targetSlotIndex: number;
  setTargetSlotIndex: (idx: number) => void;
  /** Called with the full record so attribution metadata (artist/license/pageUrl)
   *  is preserved when applying a saved Commons photo. Watercolor cards and
   *  user uploads pass a string URL, so the handler accepts both. Returns a
   *  Promise because applyCustomWallpaper is async. */
  onApplyWallpaper: (photo: SavedItem | string) => Promise<void>;
  onSaveToSlot: (url: string, title: string, slotIdx: number) => void;
  onWatchAdForSlot: (slotIndex: number) => void;
  onUploadPhoto: (e: React.ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  isWatchingAd: boolean;
  watchingSlot?: number | null;
  onOpenPaymentModal?: () => void;
}

export function GallerySlotsTab({
  slotLimits,
  savedArtworks,
  targetSlotIndex,
  setTargetSlotIndex,
  onApplyWallpaper,
  onSaveToSlot,
  onWatchAdForSlot,
  onUploadPhoto,
  fileInputRef,
  isWatchingAd,
  watchingSlot = null,
  onOpenPaymentModal,
}: GallerySlotsTabProps) {
  const { t } = useTranslation();

  // How many slot tiles to render. The rule itself lives in src/lib/slotLayout.ts and
  // is tested in slotLayout.test.ts; keeping it out of the JSX means it cannot regress
  // just because markup is edited, and the two trees cannot disagree about it again.
  const tileCount = computeSlotTileCount({
    totalAllowed: slotLimits.totalAllowed,
    isUnlimited: slotLimits.isUnlimited,
    unlockedVia: slotLimits.unlockedVia,
    adUnlockedSlots: slotLimits.adUnlockedSlots ?? [],
    savedCount: savedArtworks.length,
    // `-1` for "no explicit slot": slotLayout ignores negatives.
    savedSlotIndexes: savedArtworks.map((s) => s.slotIndex ?? -1),
  });

  // A free user sees the full 10-slot ladder with slots 2+ locked, so the Watch-Ad
  // buttons (slots 2 and 3) and the tier upsell stay reachable.
  const adUnlocked = new Set(slotLimits.adUnlockedSlots ?? []);

  return (
    // The aria-label uses `tab_your_slots` ("Your Slots") rather than `your_slots`:
    // interpolating a live count into an aria-label makes a screen reader announce
    // "Your Slots (0)" and re-read it on every save, which is noise, not information.
    <div className="space-y-4" role="list" aria-label={t("tab_your_slots", "Your Slots")}>
      <div className="flex items-center justify-between p-3 rounded-2xl bg-white/10">
        <div>
          {/* D2: `your_slots` is "Your Slots ({{count}})" in all 14 locales. Passing
              the interpolation object used to be missing, so the raw template with
              literal {{count}} was rendered in every language. Root lacked this until
              2026-12-13, so the placeholder was visible in the tree Lovable builds. */}
          <h4 className="text-xs font-bold">
            {t("your_slots", "Your Slots ({{count}})", { count: savedArtworks.length })}
          </h4>
          {/* The count line must never print the 999 sentinel (proStatus's "Unlimited"
              marker). For an unlimited tier the ceiling renders as ∞ — the same
              locale-neutral glyph the tab chip uses in GalleryTabs.tsx — so no English
              leaks and no made-up number. The limited branch is unchanged. */}
          <p className="text-[11px] text-white/60">
            {slotLimits.isUnlimited
              ? `${savedArtworks.length} / ∞ ${t("slots_used", "Slots Used")} — ${t(
                  "unlimited_slots_desc",
                  "Unlimited Slots",
                )}`
              : `${savedArtworks.length} / ${slotLimits.totalAllowed} ${t("slots_used", "Slots Used")}`}
          </p>
        </div>
        {!slotLimits.isUnlimited && (
          <button
            type="button"
            onClick={() => {
              if (onOpenPaymentModal) onOpenPaymentModal();
            }}
            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white transition cursor-pointer shadow-xs"
            aria-label={t("btn_unlock_slots", "Unlock More Slots")}
          >
            🍺 {t("btn_unlock_slots", "Unlock More")}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" role="list">
        {Array.from({ length: tileCount }).map((_, slotIdx) => {
          const isAdSlot = (AD_UNLOCKABLE_SLOT_INDEXES as readonly number[]).includes(slotIdx);
          const isUnlocked =
            slotLimits.isUnlimited ||
            slotIdx < slotLimits.totalAllowed ||
            (isAdSlot && adUnlocked.has(slotIdx));
          const item = savedArtworks.find((s) => s.slotIndex === slotIdx);
          const slotNumber = slotIdx + 1;

          return (
            <div
              key={`slot-${slotIdx}`}
              role="listitem"
              className={`relative aspect-square rounded-2xl overflow-hidden border p-3 flex flex-col items-center justify-center text-center transition ${
                isUnlocked ? "border-white/20 bg-black/40" : "border-white/5 bg-black/20 opacity-60"
              }`}
            >
              {item ? (
                <>
                  <picture>
                    {getPictureSources(item.url).map((source, si) => (
                      <source key={si} srcSet={source.srcSet} type={source.type} />
                    ))}
                    <img
                      src={resolveAssetUrl(item.url)}
                      alt={t("slot_alt", "{{title}} — Slot {{slot}}", {
                        title: item.title,
                        slot: slotNumber,
                      })}
                      className="absolute inset-0 w-full h-full object-cover"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.src.includes("/backgrounds/vibrant/")) {
                          target.src = resolveAssetUrl(LOCAL_FALLBACK_IMAGE);
                        }
                      }}
                    />
                  </picture>
                  <div className="absolute inset-0 bg-black/40 hover:bg-black/20 transition-colors" />
                  <div
                    className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/60 text-[10px] font-bold"
                    aria-hidden="true"
                  >
                    #{slotNumber}
                  </div>
                  <div className="absolute bottom-2 left-2 right-2 flex flex-col gap-1 z-10">
                    <span className="text-[10px] font-bold truncate drop-shadow-sm">
                      {item.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => onApplyWallpaper(item)}
                      className="w-full py-1 rounded-lg bg-white/25 hover:bg-white/40 text-[11px] font-bold text-white transition cursor-pointer"
                      aria-label={t("apply_wallpaper_aria", "Apply {{title}} as wallpaper", {
                        title: item.title,
                      })}
                    >
                      {t("btn_apply", "Apply")}
                    </button>
                  </div>
                </>
              ) : isUnlocked ? (
                <div className="space-y-2">
                  <span className="text-2xl" aria-hidden="true">
                    🖼️
                  </span>
                  <p className="text-xs font-semibold text-white/80">
                    {t("slot_empty", "Slot #{{slot}} Empty", { slot: slotNumber })}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTargetSlotIndex(slotIdx);
                      fileInputRef.current?.click();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white transition cursor-pointer"
                    aria-label={t("upload_photo_aria", "Upload photo to Slot {{slot}}", {
                      slot: slotNumber,
                    })}
                  >
                    + {t("upload_photo", "Upload Photo")}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <span className="text-2xl opacity-40" aria-hidden="true">
                    🔒
                  </span>
                  <p className="text-xs font-semibold text-white/40">
                    {t("slot_locked", "Slot #{{slot}} Locked", { slot: slotNumber })}
                  </p>
                  {isAdSlot && slotLimits.unlockedVia === "free" && (
                    <button
                      type="button"
                      onClick={() => onWatchAdForSlot(slotIdx)}
                      disabled={isWatchingAd}
                      className="px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[10px] font-bold text-white transition cursor-pointer"
                      aria-label={t(
                        "watch_ad_unlock_aria",
                        "Watch ad to unlock Slot {{slot}} for 24 hours",
                        { slot: slotNumber },
                      )}
                    >
                      {isWatchingAd && watchingSlot === slotIdx
                        ? "..."
                        : t("watch_ad_unlock", "Watch Ad (24h)")}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Slots beyond the ad-reachable three are tier-only; keep the upsell visible
          while the ladder has room left. */}
      {!slotLimits.isUnlimited && slotLimits.totalAllowed < MAX_SLOTS && (
        <button
          type="button"
          onClick={() => {
            if (onOpenPaymentModal) onOpenPaymentModal();
          }}
          className="w-full py-2 rounded-xl bg-amber-600/20 hover:bg-amber-600/30 border border-amber-600/40 text-xs font-bold text-amber-300 transition cursor-pointer"
          aria-label={t("btn_unlock_slots", "Unlock More Slots")}
        >
          {t("slots_tier_hint", "Slots 4–{{max}} unlock with supporter tiers", {
            max: MAX_SLOTS,
          })}
        </button>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={onUploadPhoto}
        className="hidden"
        aria-hidden="true"
      />
    </div>
  );
}

export default GallerySlotsTab;
