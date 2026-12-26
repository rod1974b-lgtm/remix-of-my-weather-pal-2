// src/routes/gallery.tsx
//
// ITEM 5 (2026-12-21) — THE canonical Art Gallery.
//
// This is now the one surface "Art Gallery" means. AppMenu's 🎨 link, the home
// page's footer link and (via the wallpaper strip / quick-action tile) everything
// else lands on a gallery with the SAME three tabs:
//
//   🏛️ Landmarks   watercolor curated art + real Wikimedia Commons photographs
//   🖼️ Slots       saved wallpaper slots, upload, watch-an-ad, tier upsell
//   ✨ AI Painter  custom watercolor generation
//
// The body is src/components/GallerySurface.tsx. The in-place modal
// (components/AiGalleryModal.tsx) renders the same body, so "AI Gallery" cannot
// mean two different things any more: one implementation, two frames.
//
// THEME: dark, deliberately. Every gallery component was written against a dark
// surface — GalleryTabs (`bg-black/20`, `bg-white/20` selected chips, `text-white`),
// GalleryCityTab (`bg-black/40` cards), GallerySlotsTab (`bg-black/40` slots),
// GalleryStudioTab (`bg-white/10` inputs, `bg-black/40` textareas) — and the rest of
// the app is white text over a sky gradient or a wallpaper: routes/index.tsx renders
// `.app-page text-white`. The old route page was the only light surface in the app,
// built on theme tokens whose light values are `--background: oklch(1 0 0)` (pure
// white) and `--foreground: oklch(0.129 …)` (near-black). So the light/dark split
// was an artefact of which file you entered from, not a design decision.
//
// WHAT THIS PAGE NOW SUPPLIES THAT THE OLD ONE DID NOT
//   1. The real weather condition. The old page called
//        getAllAvailableArtworks(curatedCity, 0, "clear", curatedCountry)
//      — a hardcoded WMO code 0 and description "clear". getAllAvailableArtworks
//      (src/lib/aiWatercolorGenerator.ts) selects the rain / snow / fog / thunder
//      set from that code, so a user standing in a Bangkok downpour opened the
//      gallery and got clear-sky art, while the modal — mounted by WeatherView,
//      which knows the live forecast — correctly asked for the rain set. Two doors,
//      two different pictures of the same city. resolveWeatherContext() below reads
//      the forecast cache the home page already wrote (findCachedWeatherFor), so
//      this adds no request and no latency.
//   2. The coordinates. GalleryCityTab enables the Commons geosearch — the whole
//      "Real Photos" half of the Landmarks tab — only when lat and lon are finite.
//      The old page had neither, so half the tab was unreachable from the route.
//   3. The tab you left on. lib/gallerySession.ts persists it, so Slots stays Slots.
//
// WHAT WAS DELETED FROM THIS FILE
// Its own curated-card markup, its own apply/download handlers, its own toast
// state, and its own `SlotLimitInfo` maths. Two implementations of "how many slots
// do I have" is how this page rendered "My Slots (0/999)" for EVERY visitor: its
// `base` fell through to the 999 "unlimited" sentinel for a free user with no paid
// tier. The gallery has one slot model — gallery-hooks/useGallerySlots.ts →
// UserSlotLimits — and that is what GalleryTabs, GallerySlotsTab,
// slotLayout.test.ts and monetization.test.ts all use.

import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import i18nSingleton, { applyPersistedLanguage } from "@/lib/i18n";
import { getCanonicalUrl } from "@/lib/constants";
import { migrateLegacyLocalStorage } from "@/lib/wallpaperStorage";
import { getLocalizedCity, getLocalizedCountry } from "@/lib/placeLocalization";
import {
  BANGKOK_DEFAULT,
  describe,
  findCachedWeatherFor,
  loadLastPlace,
  loadUnitPref,
  type Place,
} from "@/lib/weather";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import ModalLoadingFallback from "@/components/ModalLoadingFallback";
// 2026-12-26: lazy-load the payment modal out of the initial bundle.
const PaymentModalLazy = lazy(() => import("@/components/PaymentModal"));
import { GallerySurface } from "@/components/GallerySurface";
import { readGalleryTab, setGalleryTab, type GalleryTab } from "@/lib/gallerySession";

/**
 * The city the gallery shows.
 *
 * loadLastPlace() is the app's single owner of "the city the user is looking at":
 * routes/index.tsx writes it on every city change (selectPlace). The old page
 * defaulted to "Bangkok" and only replaced it after an async mount, while the modal
 * took the city from WeatherView — so the two surfaces really could show different
 * cities for the same person. Keeping the page on the same source removes the fork.
 */
function resolveGalleryPlace(): Place {
  const last = loadLastPlace();
  return last && last.name ? last : BANGKOK_DEFAULT;
}

/**
 * The condition that selects the watercolor set.
 *
 * findCachedWeatherFor() reads the forecast cache the home page already wrote, so
 * this costs no network. With no cache for this city (a fresh visit, or a city the
 * user has never opened) the gallery falls back to code 0 / "clear" — the same
 * answer the old hardcoded page gave everyone — but now as an explicit fallback the
 * header admits out loud, instead of an assumption that made the page look wrong in
 * the rain.
 */
function resolveWeatherContext(
  place: Place,
  t: (key: string, fallback: string) => string,
): { code: number; description: string; live: boolean } {
  const hit = findCachedWeatherFor(place, loadUnitPref());
  if (hit) {
    const code = hit.weather.current.code;
    return { code, description: describe(code, t).label, live: true };
  }
  return { code: 0, description: "clear", live: false };
}

export const Route = createFileRoute("/gallery")({
  head: () => {
    let title = "Art Gallery | My Weather Pal";
    let desc =
      "Browse watercolor landmarks and real city photographs, manage your wallpaper slots, and paint custom AI artwork.";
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

  const place = useMemo(() => resolveGalleryPlace(), []);
  const weather = useMemo(() => resolveWeatherContext(place, t), [place, t]);
  const [activeTab, setActiveTab] = useState<GalleryTab>(() => readGalleryTab());
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);

  useEffect(() => {
    // The gallery reads the legacy keys once per visit. The old page did this and the
    // modal never did; keeping it here preserves the migration for anyone whose
    // slots or wallpapers are still under the pre-IndexedDB names.
    try {
      migrateLegacyLocalStorage();
    } catch {
      /* intentionally ignored */
    }
  }, []);

  const changeTab = (tab: GalleryTab) => {
    setActiveTab(tab);
    setGalleryTab(tab);
  };

  const localizedName = getLocalizedCity(place.name, i18n.language);
  const localizedCountry = getLocalizedCountry(place.country ?? "", i18n.language);

  return (
    // Dark, full-height. Matches .app-page on the home screen (white text over sky
    // or wallpaper) and matches the frame every gallery component is drawn against.
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col">
      {/* Header. NOT sticky, on purpose: the tab strip (rendered by GallerySurface)
          is what sticks, at top-0. Stacking two sticky elements would mean pinning
          the strip at the header's height, and that height depends on whether the
          city line wraps on a narrow phone — a magic number that drifts. One sticky
          element, no arithmetic.
          max-w-5xl centres the header in the SAME column as the body, which the old
          page did not do (its header was full-width while its grid was max-w-5xl, so
          the title never lined up with the artwork). */}
      <header className="border-b border-white/10 px-4 py-3">
        <div className="mx-auto max-w-5xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="shrink-0 w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-base font-bold transition cursor-pointer"
              title={t("back_to_forecast", "Back to Forecast")}
              aria-label={t("back_to_forecast", "Back to Forecast")}
            >
              <span aria-hidden="true">←</span>
            </Link>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold flex items-center gap-1.5">
                <span aria-hidden="true">🎨</span>
                <span>{t("art_gallery_title", "Art Gallery")}</span>
              </h1>
              <p className="text-xs text-white/60 truncate">
                {localizedName}
                {localizedCountry ? `, ${localizedCountry}` : ""}
                {/* Which condition the artwork reflects, said out loud — both halves
                    of this used to be invisible: the page always showed the clear-sky
                    set, and the two doors could disagree about which city you were in.
                    When a forecast IS cached, the condition label itself is already
                    translated (weather.ts describe()), so no new key is needed there;
                    only the no-cache fallback needs one. */}
                <span className="text-white/40">
                  {" · "}
                  {weather.live
                    ? weather.description
                    : t("gallery_condition_preview", "Clear-sky preview")}
                </span>
              </p>
            </div>
          </div>

          {/* Slot upsell. This button opened Party Pack on the old page; the Slots
              tab's own "Unlock More" buttons open Medium, in both hosts. Both are
              preserved exactly as they were — which package a slot upsell should
              offer is a product decision, and changing it is not a side effect a UI
              consolidation should make silently. Flagged in
              Fixed/GALLERY_UNIFICATION_2026-12-21.md. */}
          <button
            type="button"
            onClick={() => setIsPayModalOpen(true)}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:brightness-105 text-slate-950 text-xs font-bold shadow-xs transition cursor-pointer"
          >
            ⚡ {t("gallery_upgrade_slots", "Upgrade Slots")}
          </button>
        </div>
      </header>

      {/* The one gallery body. Tab ids stay gallery-tab-{city,slots,studio}, which
          Fixed/verification/group-c asserts. */}
      <ErrorBoundary section="Art Gallery">
        <GallerySurface
          activeCity={place.name}
          activeCountry={place.country ?? ""}
          activeLat={Number.isFinite(place.lat) ? place.lat : undefined}
          activeLon={Number.isFinite(place.lon) ? place.lon : undefined}
          weather={weather}
          activeTab={activeTab}
          onTabChange={changeTab}
          variant="page"
        />
      </ErrorBoundary>

      {/* Footer. `inline-link` matters: styles.css's touch-target layer gives every
          bare <a> a 44x44 minimum, which would blow these two links out of their
          text line. The layer exempts `.inline-link` (min-width 0, 28px height). */}
      <footer className="mt-auto border-t border-white/10 px-4 py-3 text-center text-[11px] text-white/45">
        <Link to="/" className="inline-link hover:underline">
          {t("back_to_forecast", "Back to Forecast")}
        </Link>
        <span aria-hidden="true"> · </span>
        <Link to="/privacy" className="inline-link hover:underline">
          {t("nav_privacy", "Privacy")}
        </Link>
      </footer>

      {isPayModalOpen && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <PaymentModalLazy
            tierId="party_pack_root_beer_tier"
            onClose={() => setIsPayModalOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
