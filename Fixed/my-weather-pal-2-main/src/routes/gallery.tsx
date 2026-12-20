// src/routes/gallery.tsx
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import i18nSingleton, { applyPersistedLanguage } from "@/lib/i18n";
import { getCanonicalUrl } from "@/lib/constants";
import {
  type SavedItem,
  getSavedArtworks,
  applyCustomWallpaper,
  saveArtImageToDevice,
  migrateLegacyLocalStorage,
} from "@/lib/wallpaperStorage";
import { saveCustomArtChoice, getAllAvailableArtworks } from "@/lib/aiWatercolorGenerator";
import { PaymentModal } from "@/components/PaymentModal";
import { getLocalizedCity, getLocalizedCountry } from "@/lib/placeLocalization";
import { loadLastPlace } from "@/lib/weather";
import { getPaidTier, hasActiveAdSlotBonus, TIER_PAYMENT_CONFIG } from "@/lib/monetization";
import { MAX_SLOTS } from "@/lib/slotLayout";
import { useProStatus } from "@/lib/proStatus";
import { ErrorBoundary } from "@/components/ErrorBoundary";

interface SlotLimitInfo {
  baseSlots: number;
  bonusSlots: number;
  totalSlots: number;
  adHoursLeft: number;
  unlockedTierName: string;
  /** Party Pack has no slot ceiling, so the header must not print one. */
  isUnlimited: boolean;
}

const LOCAL_FALLBACK_IMAGE = "/backgrounds/vibrant/ratchaburi_haze.jpg";

/**
 * i18n keys for the two labels shown under every curated artwork. Named here so
 * the data-building memo and the JSX that renders it agree on one spelling.
 */
const GALLERY_TAG_KEYS = {
  watercolor: "landmark_style_watercolor",
  atmosphere: "tag_atmospheric",
} as const;

/**
 * The header used to render `saved / totalSlots`, and `totalSlots` was built from
 * a `999` sentinel meaning "no ceiling". That sentinel was not only shown to Party
 * Pack supporters - a FREE visitor has no paid tier, so `tierConfig` is null and
 * `base` fell through to 999 as well. Every visitor of this page therefore saw
 * "My Slots (0/999)" or "My Slots (1/999)": a made-up number that is neither the
 * ladder's real ceiling (MAX_SLOTS = 10, lib/slotLayout.ts) nor anything the user
 * owns, and it is the same number regardless of what they paid for.
 *
 * "Unlimited" is now a flag rather than a fake count, and the free case gets its
 * actual entitlement (1 permanent slot, matching useGallerySlots.ts) instead of
 * borrowing the unlimited sentinel.
 */
function getUserSlotLimits(): SlotLimitInfo {
  const paidTier = getPaidTier();
  const tierConfig = paidTier ? TIER_PAYMENT_CONFIG[paidTier] : null;
  const isUnlimited = tierConfig?.slots === "Unlimited";
  const base = isUnlimited
    ? MAX_SLOTS
    : typeof tierConfig?.slots === "number"
      ? tierConfig.slots
      : 1;
  const hasBonus = hasActiveAdSlotBonus();
  const bonus = hasBonus ? 1 : 0;
  return {
    baseSlots: base,
    bonusSlots: bonus,
    totalSlots: Math.min(base + bonus, MAX_SLOTS),
    adHoursLeft: hasBonus ? 24 : 0,
    unlockedTierName: tierConfig?.name ?? "Free",
    isUnlimited,
  };
}

export const Route = createFileRoute("/gallery")({
  head: () => {
    let title = "Atmospheric Art Gallery | My Weather Pal";
    let desc =
      "Explore curated watercolor landmarks, atmospheric landscapes, and custom AI artwork. Browse AI-generated watercolor scenes for cities worldwide.";
    const canonicalUrl = getCanonicalUrl("/gallery");
    const ogImageUrl = `${getCanonicalUrl("")}/backgrounds/vibrant/bangkok_sunny.jpg`;
    if (typeof window !== "undefined") {
      try {
        applyPersistedLanguage();
        title = i18nSingleton.t("art_gallery_meta_title", title);
        desc = i18nSingleton.t("art_gallery_meta_desc", desc);
      } catch {
        /* intentionally ignored */
      }
    }
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      description: desc,
      url: canonicalUrl,
      publisher: {
        "@type": "Organization",
        name: "My Weather Pal",
        url: canonicalUrl,
      },
      potentialAction: {
        "@type": "ViewAction",
        target: canonicalUrl,
      },
      mainEntity: {
        "@type": "CreativeWork",
        name: title,
        description: desc,
      },
    };
    return {
      title,
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:image", content: ogImageUrl },
        { property: "og:site_name", content: "My Weather Pal" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: desc },
        { name: "twitter:image", content: ogImageUrl },
        { name: "robots", content: "index, follow" },
        { name: "theme-color", content: "#0284c7" },
      ],
      links: [
        { rel: "canonical", href: canonicalUrl },
        { rel: "alternate", hrefLang: "en", href: canonicalUrl },
      ],
      scripts: [
        {
          type: "application/ld+json",
          innerHTML: JSON.stringify(jsonLd),
        },
      ],
    };
  },
  component: ArtGalleryPage,
});

function ArtGalleryPage() {
  const { t, i18n } = useTranslation();
  const proStatus = useProStatus();

  const [activeTab, setActiveTab] = useState<"curated" | "my_slots">("curated");
  const [curatedCity, setCuratedCity] = useState<string>("Bangkok");
  const [curatedCountry, setCuratedCountry] = useState<string>("Thailand");
  const [slotLimits, setSlotLimits] = useState<SlotLimitInfo>(getUserSlotLimits());

  const [savedArtworks, setSavedArtworks] = useState<SavedItem[]>([]);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMsg({ text, type });
    setTimeout(() => {
      setToastMsg((cur) => (cur?.text === text ? null : cur));
    }, 3200);
  };

  useEffect(() => {
    try {
      migrateLegacyLocalStorage();
      const last = loadLastPlace();
      if (last && last.name) {
        setCuratedCity(last.name);
        setCuratedCountry(last.country || "Thailand");
      }
      getSavedArtworks()
        .then((items: SavedItem[]) => setSavedArtworks(items))
        .catch(() => {});
    } catch {
      /* intentionally ignored */
    }
  }, []);

  useEffect(() => {
    const handleProUnlocked = () => {
      setSlotLimits(getUserSlotLimits());
      proStatus.refresh();
    };
    window.addEventListener("weather:pro-unlocked", handleProUnlocked);
    window.addEventListener("storage", handleProUnlocked);
    return () => {
      window.removeEventListener("weather:pro-unlocked", handleProUnlocked);
      window.removeEventListener("storage", handleProUnlocked);
    };
  }, [proStatus]);

  const curatedList = useMemo(() => {
    try {
      const urls = getAllAvailableArtworks(curatedCity, 0, "clear", curatedCountry);
      return urls.map((url, idx) => ({
        id: `curated-${idx}-${url.slice(-12)}`,
        url,
        title: `${curatedCity} #${idx + 1}`,
        city: curatedCity,
        // Translatable KEYS, not display strings. This array was the literal
        // ["Watercolor", "Atmospheric"] joined for the card subtitle, so the two
        // words stayed English in all 13 locales no matter what the dictionaries
        // said - `landmark_style_watercolor` and `atmosphere_label` were already
        // fully translated and simply were not used here. Storing keys (rather than
        // calling t() inside the memo) keeps the memo language-independent, so
        // switching language re-renders the labels without re-reading the gallery.
        tags: [GALLERY_TAG_KEYS.watercolor, GALLERY_TAG_KEYS.atmosphere],
        timestamp: Date.now(),
      }));
    } catch {
      return [];
    }
  }, [curatedCity, curatedCountry]);

  const handleApply = (url: string) => {
    try {
      applyCustomWallpaper(curatedCity, curatedCity, url);
      saveCustomArtChoice(curatedCity, url);
      showToast(t("wallpaper_applied", "Wallpaper updated successfully!"), "success");
    } catch {
      showToast(t("wallpaper_apply_failed", "Could not apply wallpaper"), "error");
    }
  };

  const handleDownload = async (url: string, filename: string) => {
    try {
      await saveArtImageToDevice(url, filename);
      showToast(t("wallpaper_saved_success", "Saved to your downloads!"), "success");
    } catch {
      showToast(t("wallpaper_save_failed", "Failed to save image"), "error");
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border/60 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="p-2 rounded-xl bg-muted hover:bg-muted/80 text-foreground transition flex items-center justify-center text-sm font-bold"
            title={t("back_to_forecast", "Back to Forecast")}
          >
            ←
          </Link>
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

        <button
          type="button"
          onClick={() => setIsPayModalOpen(true)}
          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:brightness-105 text-slate-950 text-xs font-bold shadow-xs transition cursor-pointer"
        >
          ⚡ {t("gallery_upgrade_slots", "Upgrade Slots")}
        </button>
      </header>

      {/* Tabs */}
      <div className="border-b border-border/60 px-4 flex gap-4 overflow-x-auto scrollbar-none bg-card/30">
        <button
          type="button"
          onClick={() => setActiveTab("curated")}
          className={`py-3 text-xs sm:text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
            activeTab === "curated"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          🏛️ {t("tab_curated", "Curated Landmarks")} ({curatedList.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("my_slots")}
          className={`py-3 text-xs sm:text-sm font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
            activeTab === "my_slots"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          🖼️ {t("tab_my_slots", "My Wallpaper Slots")} ({savedArtworks.filter(Boolean).length}/
          {slotLimits.totalSlots})
        </button>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 space-y-6">
        <ErrorBoundary section="Art Gallery">
          {activeTab === "curated" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {curatedList.map((art) => (
                <div
                  key={art.id}
                  className="rounded-2xl border border-border/70 overflow-hidden bg-card shadow-xs flex flex-col"
                >
                  <div className="aspect-16/10 w-full overflow-hidden bg-muted relative">
                    <img
                      src={art.url}
                      alt={art.title}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.src.includes("/backgrounds/vibrant/")) {
                          target.src = LOCAL_FALLBACK_IMAGE;
                        }
                      }}
                    />
                  </div>
                  <div className="p-3.5 flex flex-col justify-between flex-1 gap-2">
                    <div>
                      <h3 className="text-sm font-bold truncate">{art.title}</h3>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {(art.tags || []).map((key) => t(key)).join(" • ") ||
                          t("watercolor_artwork", "Watercolor Artwork")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleApply(art.url)}
                        className="flex-1 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 transition cursor-pointer"
                      >
                        {t("btn_set_wallpaper", "Apply")}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(art.url, `${art.title}.png`)}
                        className="p-1.5 rounded-xl bg-muted hover:bg-muted/80 text-foreground text-xs font-bold transition cursor-pointer"
                        title={t("btn_download", "Save to device")}
                      >
                        ⬇️
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ErrorBoundary>
      </main>

      {/* Pay Modal */}
      {isPayModalOpen && (
        <PaymentModal tierId="party_pack_root_beer_tier" onClose={() => setIsPayModalOpen(false)} />
      )}

      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-foreground text-background font-semibold text-xs shadow-xl animate-in fade-in slide-in-from-bottom-2">
          {toastMsg.text}
        </div>
      )}
    </div>
  );
}
