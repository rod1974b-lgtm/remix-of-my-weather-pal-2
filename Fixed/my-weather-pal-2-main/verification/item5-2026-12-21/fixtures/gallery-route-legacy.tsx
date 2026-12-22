// verification/item5-2026-12-21/fixtures/gallery-route-legacy.tsx
//
// FROZEN PRE-FIX CONTROL — the route page as it was before item 5.
// Copied from verification/group-d/fixtures/gallery-route-legacy.tsx (the copy the
// Dec rounds froze from root) with TWO deliberate, documented deviations:
//   1. `Link` replaced by a plain <a>. The assertions here are about the gallery
//      body, and <Link> throws when rendered outside a Router provider.
//   2. `export`ed so the harness can mount ArtGalleryPage and call getUserSlotLimits
//      directly. The original exported only `Route`.
// Everything else — the light theme classes, the two-tab strip, the hardcoded
// getAllAvailableArtworks(city, 0, "clear", country), SlotLimitInfo and its 999
// sentinel — is the pre-fix code verbatim. This fixture must FAIL the item-5
// assertions; if it passes them, the harness is blind.

import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { getSavedArtworks } from "@/lib/wallpaperStorage";
import { getAllAvailableArtworks } from "@/lib/aiWatercolorGenerator";
import { getLocalizedCity, getLocalizedCountry } from "@/lib/placeLocalization";
import { loadLastPlace } from "@/lib/weather";
import { getPaidTier, hasActiveAdSlotBonus, TIER_PAYMENT_CONFIG } from "@/lib/monetization";
import { PaymentModal } from "@/components/PaymentModal";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useProStatus } from "@/lib/proStatus";

interface SlotLimitInfo {
  baseSlots: number;
  bonusSlots: number;
  totalSlots: number;
  adHoursLeft: number;
  unlockedTierName: string;
  isUnlimited: boolean;
}

const LOCAL_FALLBACK_IMAGE = "/backgrounds/vibrant/ratchaburi_haze.jpg";

export function getUserSlotLimits(): SlotLimitInfo {
  const paidTier = getPaidTier();
  const tierConfig = paidTier ? TIER_PAYMENT_CONFIG[paidTier] : null;
  const isUnlimited = tierConfig?.slots === "Unlimited";
  const base = isUnlimited
    ? 10
    : typeof tierConfig?.slots === "number"
      ? tierConfig.slots
      : 1;
  const hasBonus = hasActiveAdSlotBonus();
  const bonus = hasBonus ? 1 : 0;
  return {
    baseSlots: base,
    bonusSlots: bonus,
    totalSlots: Math.min(base + bonus, 10),
    adHoursLeft: hasBonus ? 24 : 0,
    unlockedTierName: tierConfig?.name ?? "Free",
    isUnlimited,
  };
}

export function LegacyArtGalleryPage() {
  const { t, i18n } = useTranslation();
  useProStatus();

  const [activeTab, setActiveTab] = useState<"curated" | "my_slots">("curated");
  const [curatedCity, setCuratedCity] = useState<string>("Bangkok");
  const [curatedCountry, setCuratedCountry] = useState<string>("Thailand");
  const [slotLimits] = useState<SlotLimitInfo>(getUserSlotLimits());
  const [savedArtworks, setSavedArtworks] = useState<
    { id: string; url: string; title: string; slotIndex?: number }[]
  >([]);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);

  useMemo(() => {
    getSavedArtworks().then((items) => setSavedArtworks(items));
    const last = loadLastPlace();
    if (last && last.name) {
      setCuratedCity(last.name);
      setCuratedCountry(last.country || "Thailand");
    }
  }, []);

  const curatedList = useMemo(() => {
    // THE hardcoded condition: code 0, description "clear", always.
    const urls = getAllAvailableArtworks(curatedCity, 0, "clear", curatedCountry);
    return urls.map((url, idx) => ({
      id: `curated-${idx}-${url.slice(-12)}`,
      url,
      title: `${curatedCity} #${idx + 1}`,
    }));
  }, [curatedCity, curatedCountry]);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border/60 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <a href="/" className="p-2 rounded-xl bg-muted text-foreground text-sm font-bold">
            ←
          </a>
          <div>
            <h1 className="text-base sm:text-lg font-extrabold flex items-center gap-1.5">
              <span>🎨</span>
              <span>{t("art_gallery_title", "Atmospheric Art Gallery")}</span>
            </h1>
            <p className="text-xs text-muted-foreground">
              {getLocalizedCity(curatedCity, i18n.language)},{" "}
              {getLocalizedCountry(curatedCountry, i18n.language)}
            </p>
          </div>
        </div>
        <button type="button" onClick={() => setIsPayModalOpen(true)}>
          ⚡ {t("gallery_upgrade_slots", "Upgrade Slots")}
        </button>
      </header>

      <div className="border-b border-border/60 px-4 flex gap-4 bg-card/30">
        <button type="button" onClick={() => setActiveTab("curated")}>
          🏛️ {t("tab_curated", "Curated Landmarks")} ({curatedList.length})
        </button>
        <button type="button" onClick={() => setActiveTab("my_slots")}>
          🖼️ {t("tab_my_slots", "My Wallpaper Slots")} (
          {savedArtworks.filter(Boolean).length}/{slotLimits.totalSlots})
        </button>
      </div>

      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 space-y-6">
        <ErrorBoundary section="Art Gallery">
          {activeTab === "curated" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {curatedList.map((art) => (
                <div key={art.id} className="rounded-2xl border border-border/70 bg-card">
                  <img src={art.url} alt={art.title} />
                  <button type="button">{t("btn_set_wallpaper", "Apply")}</button>
                </div>
              ))}
            </div>
          )}
        </ErrorBoundary>
      </main>

      {isPayModalOpen && (
        <PaymentModal tierId="party_pack_root_beer_tier" onClose={() => setIsPayModalOpen(false)} />
      )}
    </div>
  );
}
