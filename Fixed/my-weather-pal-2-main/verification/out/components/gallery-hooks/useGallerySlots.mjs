// src/components/gallery-hooks/useGallerySlots.ts
import { useState, useEffect, useCallback } from "react";
import { readProPackage } from "../../lib/proStatus.mjs";
import { getActiveAdSlotGrants } from "../../lib/monetization.mjs";
import { getSavedArtworks } from "../../lib/wallpaperStorage.mjs";
export function useGallerySlots(isOpen) {
    // Defined first: the useState initialiser below calls it.
    const getUserSlotLimits = useCallback(() => {
        if (typeof window === "undefined") {
            return {
                totalAllowed: 1,
                unlockedVia: "free",
                isUnlimited: false,
                adUnlockedSlots: [],
            };
        }
        const pkg = readProPackage();
        if (pkg.isUnlocked && pkg.effectiveSlots) {
            if (pkg.effectiveSlots >= 999) {
                return { totalAllowed: 999, unlockedVia: "supporter", isUnlimited: true };
            }
            return {
                totalAllowed: pkg.effectiveSlots,
                unlockedVia: "supporter",
                isUnlimited: false,
                adUnlockedSlots: [],
            };
        }
        // Free user: slots 2 and 3 (indexes 1 and 2) can each be unlocked by their own
        // rewarded ad for 24 hours. The grants are per-slot: watching the ad for slot 2
        // says nothing about slot 3.
        const adUnlockedSlots = Object.keys(getActiveAdSlotGrants()).map(Number);
        return {
            totalAllowed: 1,
            unlockedVia: "free",
            isUnlimited: false,
            adUnlockedSlots,
        };
    }, []);
    const [slotLimits, setSlotLimits] = useState(getUserSlotLimits);
    const [savedArtworks, setSavedArtworks] = useState([]);
    useEffect(() => {
        if (!isOpen)
            return;
        setSlotLimits(getUserSlotLimits());
        getSavedArtworks().then((items) => {
            setSavedArtworks(items || []);
        });
        const handleUnlock = () => {
            setSlotLimits(getUserSlotLimits());
            getSavedArtworks().then((items) => setSavedArtworks(items || []));
        };
        // "weather:ad-slot-bonus" is dispatched by grantAdSlotBonus() when one slot's
        // ad completes; "weather:pro-unlocked" when a tier lands; and
        // "weather:pro-revoked" when the item-6 verification pass downgrades a grant
        // that has no receipt in the ledger - the grid must drop back to the free
        // slots then, not keep the paid tiles.
        window.addEventListener("weather:pro-unlocked", handleUnlock);
        window.addEventListener("weather:pro-revoked", handleUnlock);
        window.addEventListener("weather:ad-slot-bonus", handleUnlock);
        return () => {
            window.removeEventListener("weather:pro-unlocked", handleUnlock);
            window.removeEventListener("weather:pro-revoked", handleUnlock);
            window.removeEventListener("weather:ad-slot-bonus", handleUnlock);
        };
    }, [isOpen, getUserSlotLimits]);
    return { slotLimits, setSlotLimits, savedArtworks, setSavedArtworks, getUserSlotLimits };
}
