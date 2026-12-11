import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { resolveAssetUrl, getPictureSources } from "../lib/cdn.mjs";
const LOCAL_FALLBACK_IMAGE = "/backgrounds/vibrant/ratchaburi_haze.jpg";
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
}) {
  const { t } = useTranslation();
  return _jsxs("div", {
    className: "space-y-4",
    role: "list",
    "aria-label": t("your_slots", "Your Wallpaper Slots"),
    children: [
      _jsxs("div", {
        className: "flex items-center justify-between p-3 rounded-2xl bg-white/10",
        children: [
          _jsxs("div", {
            children: [
              _jsx("h4", {
                className: "text-xs font-bold",
                children: t("your_slots", "Your Active Slots"),
              }),
              _jsx("p", {
                className: "text-[11px] text-white/60",
                children: slotLimits.isUnlimited
                  ? t("unlimited_slots_desc", "Unlimited Party Pack Slots")
                  : `${savedArtworks.length} / ${slotLimits.totalAllowed} ${t("slots_used", "Slots Used")}`,
              }),
            ],
          }),
          !slotLimits.isUnlimited &&
            _jsxs("button", {
              type: "button",
              onClick: () => {
                if (onOpenPaymentModal) onOpenPaymentModal();
              },
              className:
                "px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white transition cursor-pointer shadow-xs",
              "aria-label": t("btn_unlock_slots", "Unlock More Slots"),
              children: ["\uD83C\uDF7A ", t("btn_unlock_slots", "Unlock More")],
            }),
        ],
      }),
      _jsx("div", {
        className: "grid grid-cols-2 sm:grid-cols-3 gap-3",
        role: "list",
        children: Array.from({ length: 6 }).map((_, slotIdx) => {
          const isUnlocked = slotLimits.isUnlimited || slotIdx < slotLimits.totalAllowed;
          const item = savedArtworks.find((s) => s.slotIndex === slotIdx);
          const slotNumber = slotIdx + 1;
          return _jsx(
            "div",
            {
              role: "listitem",
              className: `relative aspect-square rounded-2xl overflow-hidden border p-3 flex flex-col items-center justify-center text-center transition ${isUnlocked ? "border-white/20 bg-black/40" : "border-white/5 bg-black/20 opacity-60"}`,
              children: item
                ? _jsxs(_Fragment, {
                    children: [
                      _jsxs("picture", {
                        children: [
                          getPictureSources(item.url).map((source, si) =>
                            _jsx("source", { srcSet: source.srcSet, type: source.type }, si),
                          ),
                          _jsx("img", {
                            src: resolveAssetUrl(item.url),
                            alt: `${item.title} - Slot ${slotNumber}`,
                            className: "absolute inset-0 w-full h-full object-cover",
                            onError: (e) => {
                              const target = e.currentTarget;
                              if (!target.src.includes("/backgrounds/vibrant/")) {
                                target.src = resolveAssetUrl(LOCAL_FALLBACK_IMAGE);
                              }
                            },
                          }),
                        ],
                      }),
                      _jsx("div", {
                        className:
                          "absolute inset-0 bg-black/40 hover:bg-black/20 transition-colors",
                      }),
                      _jsxs("div", {
                        className:
                          "absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/60 text-[10px] font-bold",
                        "aria-hidden": "true",
                        children: ["#", slotNumber],
                      }),
                      _jsxs("div", {
                        className: "absolute bottom-2 left-2 right-2 flex flex-col gap-1 z-10",
                        children: [
                          _jsx("span", {
                            className: "text-[10px] font-bold truncate drop-shadow-sm",
                            children: item.title,
                          }),
                          _jsx("button", {
                            type: "button",
                            onClick: () => onApplyWallpaper(item.url),
                            className:
                              "w-full py-1 rounded-lg bg-white/25 hover:bg-white/40 text-[11px] font-bold text-white transition cursor-pointer",
                            "aria-label": t(
                              "apply_wallpaper_aria",
                              "Apply {{title}} as wallpaper",
                              {
                                title: item.title,
                              },
                            ),
                            children: t("btn_apply", "Apply"),
                          }),
                        ],
                      }),
                    ],
                  })
                : isUnlocked
                  ? _jsxs("div", {
                      className: "space-y-2",
                      children: [
                        _jsx("span", {
                          className: "text-2xl",
                          "aria-hidden": "true",
                          children: "\uD83D\uDDBC\uFE0F",
                        }),
                        _jsx("p", {
                          className: "text-xs font-semibold text-white/80",
                          children: t("slot_empty", "Slot #{{slot}} Empty", { slot: slotNumber }),
                        }),
                        _jsxs("button", {
                          type: "button",
                          onClick: () => {
                            setTargetSlotIndex(slotIdx);
                            fileInputRef.current?.click();
                          },
                          className:
                            "px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white transition cursor-pointer",
                          "aria-label": t("upload_photo_aria", "Upload photo to Slot {{slot}}", {
                            slot: slotNumber,
                          }),
                          children: ["+ ", t("upload_photo", "Upload Photo")],
                        }),
                      ],
                    })
                  : _jsxs("div", {
                      className: "space-y-2",
                      children: [
                        _jsx("span", {
                          className: "text-2xl opacity-40",
                          "aria-hidden": "true",
                          children: "\uD83D\uDD12",
                        }),
                        _jsx("p", {
                          className: "text-xs font-semibold text-white/40",
                          children: t("slot_locked", "Slot #{{slot}} Locked", { slot: slotNumber }),
                        }),
                        slotIdx === 1 &&
                          slotLimits.unlockedVia === "free" &&
                          _jsx("button", {
                            type: "button",
                            onClick: onWatchAdForBonus,
                            disabled: isWatchingAd,
                            className:
                              "px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[10px] font-bold text-white transition cursor-pointer",
                            "aria-label": t(
                              "watch_ad_unlock_aria",
                              "Watch ad to unlock Slot {{slot}} for 24 hours",
                              { slot: slotNumber },
                            ),
                            children: isWatchingAd ? "..." : t("watch_ad_unlock", "Watch Ad (24h)"),
                          }),
                      ],
                    }),
            },
            `slot-${slotIdx}`,
          );
        }),
      }),
      _jsx("input", {
        ref: fileInputRef,
        type: "file",
        accept: "image/*",
        onChange: onUploadPhoto,
        className: "hidden",
        "aria-hidden": "true",
      }),
    ],
  });
}
export default GallerySlotsTab;
