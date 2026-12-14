// src/components/GallerySlotsTab.tsx
import React, { useRef } from "react";
import { useTranslation } from "react-i18next";
import type { SavedItem } from "@/lib/wallpaperStorage";
import { computeSlotTileCount } from "@/lib/slotLayout";
import type { UserSlotLimits } from "./AiGalleryModal";
import { resolveAssetUrl, getPictureSources } from "@/lib/cdn";

const LOCAL_FALLBACK_IMAGE = "/backgrounds/vibrant/ratchaburi_haze.jpg";

interface GallerySlotsTabProps {
  slotLimits: UserSlotLimits;
  savedArtworks: SavedItem[];
  targetSlotIndex: number;
  setTargetSlotIndex: (idx: number) => void;
  onApplyWallpaper: (url: string) => void;
  onSaveToSlot: (url: string, title: string, slotIdx: number) => void;
  onWatchAdForBonus: () => void;
  onUploadPhoto: (e: React.ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  isWatchingAd: boolean;
  onOpenPaymentModal?: () => void;
}

export function GallerySlotsTab({
  slotLimits,
  savedArtworks,
  targetSlotIndex,
  setTargetSlotIndex,
  onApplyWallpaper,
  onSaveToSlot,
  onWatchAdForBonus,
  onUploadPhoto,
  fileInputRef,
  isWatchingAd,
  onOpenPaymentModal,
}: GallerySlotsTabProps) {
  const { t } = useTranslation();

  // How many slot tiles to render. This used to be a literal `Array.from({ length: 6 })`,
  // which is why the unlimited tier showed six squares, four of them locked.
  // The rule itself lives in src/lib/slotLayout.ts and is tested in slotLayout.test.ts;
  // keeping it out of the JSX means it cannot regress just because markup is edited,
  // and the two trees cannot disagree about it again.
  const tileCount = computeSlotTileCount({
    totalAllowed: slotLimits.totalAllowed,
    isUnlimited: slotLimits.isUnlimited,
    unlockedVia: slotLimits.unlockedVia,
    savedCount: savedArtworks.length,
    // `-1` for "no explicit slot": slotLayout ignores negatives.
    savedSlotIndexes: savedArtworks.map((s) => s.slotIndex ?? -1),
  });

  // D2 (2026-12-13, now in BOTH trees). `your_slots` is "Your Slots ({{count}})" in all 14
  // locales, and root never passed a count, so nothing was interpolated and the header showed
  // the raw placeholder: "Your Slots ({{count}})", "สล็อตของคุณ ({{count}})", etc. Note that
  // t(key, fallback) can never rescue this — the stored value always wins over the fallback,
  // so root's "Your Active Slots" fallback was dead code. Interpolation verified against the
  // compiled dictionaries: count 3 renders "(3)" in every language.
  // The aria-label deliberately uses `tab_your_slots` ("Your Slots") instead: an aria-label
  // interpolated with a live count would be announced as "Your Slots (0)" and then re-read on
  // every save, which is noise for a screen reader.
  return (
    <div className="space-y-4" role="list" aria-label={t("tab_your_slots", "Your Slots")}>
      <div className="flex items-center justify-between p-3 rounded-2xl bg-white/10">
        <div>
          <h4 className="text-xs font-bold">
            {t("your_slots", "Your Slots ({{count}})", { count: savedArtworks.length })}
          </h4>
          <p className="text-[11px] text-white/60">
            {slotLimits.isUnlimited
              ? t("unlimited_slots_desc", "Unlimited Party Pack Slots")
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
          const isUnlocked = slotLimits.isUnlimited || slotIdx < slotLimits.totalAllowed;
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
                      onClick={() => onApplyWallpaper(item.url)}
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
                  {slotIdx === 1 && slotLimits.unlockedVia === "free" && (
                    <button
                      type="button"
                      onClick={onWatchAdForBonus}
                      disabled={isWatchingAd}
                      className="px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[10px] font-bold text-white transition cursor-pointer"
                      aria-label={t(
                        "watch_ad_unlock_aria",
                        "Watch ad to unlock Slot {{slot}} for 24 hours",
                        { slot: slotNumber },
                      )}
                    >
                      {isWatchingAd ? "..." : t("watch_ad_unlock", "Watch Ad (24h)")}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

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
