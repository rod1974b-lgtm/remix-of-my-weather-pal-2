import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useTranslation } from "react-i18next";
import { computeSlotTileCount, MAX_SLOTS } from "../lib/slotLayout.mjs";
import { AD_UNLOCKABLE_SLOT_INDEXES } from "../lib/monetization.mjs";
import { resolveAssetUrl, getPictureSources } from "../lib/cdn.mjs";
const LOCAL_FALLBACK_IMAGE = "/backgrounds/vibrant/ratchaburi_haze.jpg";
export function GallerySlotsTab({ slotLimits, savedArtworks, targetSlotIndex, setTargetSlotIndex, onApplyWallpaper, onSaveToSlot, onWatchAdForSlot, onUploadPhoto, fileInputRef, isWatchingAd, watchingSlot = null, onOpenPaymentModal, }) {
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
    _jsxs("div", { className: "space-y-4", role: "list", "aria-label": t("tab_your_slots", "Your Slots"), children: [_jsxs("div", { className: "flex items-center justify-between p-3 rounded-2xl bg-white/10", children: [_jsxs("div", { children: [_jsx("h4", { className: "text-xs font-bold", children: t("your_slots", "Your Slots ({{count}})", { count: savedArtworks.length }) }), _jsx("p", { className: "text-[11px] text-white/60", children: slotLimits.isUnlimited
                                    ? `${savedArtworks.length} / ∞ ${t("slots_used", "Slots Used")} — ${t("unlimited_slots_desc", "Unlimited Slots")}`
                                    : `${savedArtworks.length} / ${slotLimits.totalAllowed} ${t("slots_used", "Slots Used")}` })] }), !slotLimits.isUnlimited && (_jsxs("button", { type: "button", onClick: () => {
                            if (onOpenPaymentModal)
                                onOpenPaymentModal();
                        }, className: "px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white transition cursor-pointer shadow-xs", "aria-label": t("btn_unlock_slots", "Unlock More Slots"), children: ["\uD83C\uDF7A ", t("btn_unlock_slots", "Unlock More")] }))] }), _jsx("div", { className: "grid grid-cols-2 sm:grid-cols-3 gap-3", role: "list", children: Array.from({ length: tileCount }).map((_, slotIdx) => {
                    const isAdSlot = AD_UNLOCKABLE_SLOT_INDEXES.includes(slotIdx);
                    const isUnlocked = slotLimits.isUnlimited ||
                        slotIdx < slotLimits.totalAllowed ||
                        (isAdSlot && adUnlocked.has(slotIdx));
                    const item = savedArtworks.find((s) => s.slotIndex === slotIdx);
                    const slotNumber = slotIdx + 1;
                    return (_jsx("div", { role: "listitem", className: `relative aspect-square rounded-2xl overflow-hidden border p-3 flex flex-col items-center justify-center text-center transition ${isUnlocked ? "border-white/20 bg-black/40" : "border-white/5 bg-black/20 opacity-60"}`, children: item ? (_jsxs(_Fragment, { children: [_jsxs("picture", { children: [getPictureSources(item.url).map((source, si) => (_jsx("source", { srcSet: source.srcSet, type: source.type }, si))), _jsx("img", { src: resolveAssetUrl(item.url), alt: t("slot_alt", "{{title}} — Slot {{slot}}", {
                                                title: item.title,
                                                slot: slotNumber,
                                            }), className: "absolute inset-0 w-full h-full object-cover", onError: (e) => {
                                                const target = e.currentTarget;
                                                if (!target.src.includes("/backgrounds/vibrant/")) {
                                                    target.src = resolveAssetUrl(LOCAL_FALLBACK_IMAGE);
                                                }
                                            } })] }), _jsx("div", { className: "absolute inset-0 bg-black/40 hover:bg-black/20 transition-colors" }), _jsxs("div", { className: "absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/60 text-[10px] font-bold", "aria-hidden": "true", children: ["#", slotNumber] }), _jsxs("div", { className: "absolute bottom-2 left-2 right-2 flex flex-col gap-1 z-10", children: [_jsx("span", { className: "text-[10px] font-bold truncate drop-shadow-sm", children: item.title }), _jsx("button", { type: "button", onClick: () => onApplyWallpaper(item), className: "w-full py-1 rounded-lg bg-white/25 hover:bg-white/40 text-[11px] font-bold text-white transition cursor-pointer", "aria-label": t("apply_wallpaper_aria", "Apply {{title}} as wallpaper", {
                                                title: item.title,
                                            }), children: t("btn_apply", "Apply") })] })] })) : isUnlocked ? (_jsxs("div", { className: "space-y-2", children: [_jsx("span", { className: "text-2xl", "aria-hidden": "true", children: "\uD83D\uDDBC\uFE0F" }), _jsx("p", { className: "text-xs font-semibold text-white/80", children: t("slot_empty", "Slot #{{slot}} Empty", { slot: slotNumber }) }), _jsxs("button", { type: "button", onClick: () => {
                                        setTargetSlotIndex(slotIdx);
                                        fileInputRef.current?.click();
                                    }, className: "px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white transition cursor-pointer", "aria-label": t("upload_photo_aria", "Upload photo to Slot {{slot}}", {
                                        slot: slotNumber,
                                    }), children: ["+ ", t("upload_photo", "Upload Photo")] })] })) : (_jsxs("div", { className: "space-y-2", children: [_jsx("span", { className: "text-2xl opacity-40", "aria-hidden": "true", children: "\uD83D\uDD12" }), _jsx("p", { className: "text-xs font-semibold text-white/40", children: t("slot_locked", "Slot #{{slot}} Locked", { slot: slotNumber }) }), isAdSlot && slotLimits.unlockedVia === "free" && (_jsx("button", { type: "button", onClick: () => onWatchAdForSlot(slotIdx), disabled: isWatchingAd, className: "px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[10px] font-bold text-white transition cursor-pointer", "aria-label": t("watch_ad_unlock_aria", "Watch ad to unlock Slot {{slot}} for 24 hours", { slot: slotNumber }), children: isWatchingAd && watchingSlot === slotIdx
                                        ? "..."
                                        : t("watch_ad_unlock", "Watch Ad (24h)") }))] })) }, `slot-${slotIdx}`));
                }) }), !slotLimits.isUnlimited && slotLimits.totalAllowed < MAX_SLOTS && (_jsx("button", { type: "button", onClick: () => {
                    if (onOpenPaymentModal)
                        onOpenPaymentModal();
                }, className: "w-full py-2 rounded-xl bg-amber-600/20 hover:bg-amber-600/30 border border-amber-600/40 text-xs font-bold text-amber-300 transition cursor-pointer", "aria-label": t("btn_unlock_slots", "Unlock More Slots"), children: t("slots_tier_hint", "Slots 4–{{max}} unlock with supporter tiers", {
                    max: MAX_SLOTS,
                }) })), _jsx("input", { ref: fileInputRef, type: "file", accept: "image/*", onChange: onUploadPhoto, className: "hidden", "aria-hidden": "true" })] }));
}
export default GallerySlotsTab;
