// src/routes/index.tsx
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  fetchWeather,
  loadLastPlace,
  saveLastPlace,
  loadFavorites,
  saveFavorites,
  loadUnitPref,
  saveUnitPref,
  type Weather,
  type Place,
  type WeatherUnit,
  skyKey,
} from "@/lib/weather";
import { WeatherView, type TickerAlertItem } from "@/components/WeatherView";
import { LanguageSelector } from "@/components/LanguageSelector";
import { AppMenu } from "@/components/AppMenu";
import { CityComparison } from "@/components/CityComparison";
import { ThankYouModal } from "@/components/ThankYouModal";
// Item 5 (2026-12-21): AiGalleryModal is no longer mounted here. This page used to
// render a SECOND instance of it under a state flag that nothing could ever set
// true (see the note where the block used to be). The gallery this page offers is
// the one WeatherView mounts in place, plus the /gallery route in the footer below.
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { WeatherMascot } from "@/components/WeatherMascot";
import i18nSingleton, { applyPersistedLanguage } from "@/lib/i18n";
import { isSafeImageRef, readImageRef } from "@/lib/storageSchema";
import { normalizeSkyPref, readSkyPref, skyValueFromWeatherKey } from "@/lib/skyTheme";
import { logError } from "@/lib/errorHandling";
import { getLocalizedCity, getLocalizedCountry } from "@/lib/placeLocalization";
import { processPaymentReturnParams } from "@/lib/monetization";
import { getWallpaperItem } from "@/lib/wallpaperStorage";
// 2026-12-21 (item 4): the applied-wallpaper keys, the change event and the single
// "may the wallpaper paint the screen" rule, all from lib/wallpaperState.ts.
import {
  APPLIED_WALLPAPER_KEYS,
  WALLPAPER_CHANGE_EVENT,
  wallpaperBackdropVisible,
} from "@/lib/wallpaperState";
import { searchPlaces, reverseGeocode } from "@/lib/geocoding";
import { getCanonicalUrl } from "@/lib/constants";
import { resolveAssetUrl, getPictureSources, preloadCriticalAssets } from "@/lib/cdn";

/**
 * Returns the default background art URL for a given place (used for preloading).
 * Mirrors the logic in WeatherWallpaper.tsx and WeatherView.tsx so the preloaded file
 * is actually fetched on first paint.
 */
function defaultBackgroundArt(place: Place): string {
  const name = place.name?.toLowerCase() ?? "";
  if (name.includes("ratchaburi")) {
    return "/backgrounds/vibrant/ratchaburi_haze.avif";
  }
  return "/backgrounds/vibrant/bangkok_sunny.avif";
}

const BANGKOK_DEFAULT: Place = {
  name: "Bangkok",
  lat: 13.7563,
  lon: 100.5018,
  country: "Thailand",
};

export const Route = createFileRoute("/")({
  component: WeatherHomePage,
  head: () => {
    const { t } = i18nSingleton;
    const title = "My Weather Pal — Private Atmospheric Weather & Art";
    const desc = t(
      "meta_description",
      "Private local weather with fluid watercolor art, severe weather alerts, rain radar, and outfit advice. No ads, no trackers.",
    );
    const ogDesc = t(
      "og_description",
      "Live weather forecasts, watercolor wallpapers, outdoor activity planner, and sun/moon tracker.",
    );
    const canonicalUrl = getCanonicalUrl("/");
    const ogImageUrl = `${getCanonicalUrl("")}/backgrounds/vibrant/bangkok_sunny.jpg`;
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "My Weather Pal",
      description: desc,
      url: canonicalUrl,
      applicationCategory: "WeatherApplication",
      operatingSystem: "Web",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
      },
      publisher: {
        "@type": "Organization",
        name: "My Weather Pal",
        url: canonicalUrl,
      },
      featureList: [
        "Private local weather forecasts",
        "Fluid watercolor art backgrounds",
        "Severe weather alerts",
        "Rain radar overlays",
        "Outdoor activity planner",
        "Sun and moon tracker",
        "No accounts required",
        "No trackers or ads",
      ],
    };
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: ogDesc },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonicalUrl },
        { property: "og:image", content: ogImageUrl },
        { property: "og:site_name", content: "My Weather Pal" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: ogDesc },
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
});

function WeatherHomePage() {
  const { t, i18n } = useTranslation();

  const [place, setPlace] = useState<Place>(BANGKOK_DEFAULT);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [unit, setUnit] = useState<WeatherUnit>("metric");
  const [favorites, setFavorites] = useState<Place[]>([]);
  const [customBgUrl, setCustomBgUrl] = useState<string | null>(null);
  const [skyPref, setSkyPref] = useState<string>("auto");
  const [isGalleryModalOpen, setIsGalleryModalOpen] = useState<boolean>(false);

  // Search state
  const [query, setQuery] = useState<string>("");
  const [suggestions, setSuggestions] = useState<Place[]>([]);
  const [searching, setSearching] = useState<boolean>(false);
  const [searchError, setSearchError] = useState(false);
  const [showSearch, setShowSearch] = useState<boolean>(false);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Severe alert watcher ticker items
  const [_tickerAlerts, setTickerAlerts] = useState<TickerAlertItem[]>([]);

  // Thank You modal after completed supporter tier payment
  const [thankYouTier, setThankYouTier] = useState<string | null>(null);

  // Inline toast for payment errors (tier_mismatch, etc.)
  const [paymentToast, setPaymentToast] = useState<string | null>(null);
  const [generalToast, setGeneralToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setGeneralToast(msg);
    setTimeout(() => setGeneralToast(null), 5000);
  };

  // Fetch weather data for given place and unit.
  // Declared here — before the effects and handlers that call it — so those can
  // list it in their dependency arrays without a temporal-dead-zone reference.
  // useCallback([], …) means its identity never changes, so listing it does not
  // make any effect re-run.
  const loadWeatherData = useCallback(async (targetPlace: Place, currentUnit: WeatherUnit) => {
    setLoading(true);
    try {
      const data = await fetchWeather(targetPlace, currentUnit);
      setWeather(data);
    } catch (err) {
      logError("WeatherHomePage:loadWeatherData", err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Sync unit and language preferences on first mount
  useEffect(() => {
    applyPersistedLanguage();
    const u = loadUnitPref();
    setUnit(u);

    // Load last viewed place. Resolved FIRST, because the preload below needs to know
    // which artwork the first paint will actually render.
    const savedPlace = loadLastPlace();
    const initialPlace =
      savedPlace && typeof savedPlace.lat === "number" && typeof savedPlace.lon === "number"
        ? savedPlace
        : BANGKOK_DEFAULT;

    // Preload the one background the first paint actually uses.
    //
    // This list used to hold 12 files (~1.1 MB): three vibrant backgrounds and nine
    // watercolor icons. Chrome warns "The resource was preloaded using link preload
    // but not used within a few seconds from the window's load event" for every
    // preload the page does not consume, and this page consumed almost none of them:
    //  - The wallpaper renders through <picture> whose <source srcSet> list is built by
    //    getPictureSources(), so the <img src> a preload matches is usually not the one
    //    the browser picks. Preloads here are .avif, which IS the first source in that
    //    list, so the match holds — as long as it is the right FILE.
    //  - WeatherIcon is loading="lazy": icons below the fold are not fetched at load
    //    at all, and each of the nine icons costs 28–43 KB whether or not it is used.
    //  - Only two backgrounds exist in this app (ratchaburi_haze for Ratchaburi,
    //    bangkok_sunny for everything else — see defaultBackgroundArt), so preloading
    //    three of them guaranteed at least one unused preload on every visit.
    // Preloads compete for the same connection budget as the real startup work — the
    // JS chunks and the visible art — so each unused one also delayed what mattered.
    //
    // preloadCriticalAssets() itself is unchanged (still exported, still used here);
    // only the payload is honest now. If the app ever shows several backgrounds at
    // once, add them back — but each one added must be a file the first paint renders.
    preloadCriticalAssets([defaultBackgroundArt(initialPlace)]);

    // Load saved favorites.
    // Was: safeGetItem<Place[]>("weather:favorites") + Array.isArray, which put
    // whatever elements were stored straight into state. loadFavorites() validates
    // every entry with isValidPlace (name + finite lat/lon) and normalises it, and
    // covers both the current and legacy key.
    setFavorites(loadFavorites());

    setPlace(initialPlace);
    loadWeatherData(initialPlace, u);

    // Load custom applied wallpaper from LocalStorage or IndexedDB.
    // readImageRef is what makes this safe: the value ends up inside
    // `background-image: linear-gradient(...), url(${customBgUrl})`, so it must be
    // a relative path, blob:, data:image/* or https: - never javascript: or a
    // value containing ")" that could close url(...) early. See lib/storageSchema.
    //
    // 2026-12-21 (item 4): the three key names now come from APPLIED_WALLPAPER_KEYS, the same
    // object wallpaperStorage.applyCustomWallpaper writes with. They used to be written by hand
    // here and spelled again there, with nothing checking that a key the writer wrote was a key
    // the reader read.
    try {
      const bg =
        readImageRef(APPLIED_WALLPAPER_KEYS.legacyMirror) ??
        readImageRef(APPLIED_WALLPAPER_KEYS.legacyHero);
      if (bg) {
        setCustomBgUrl(bg);
      } else {
        getWallpaperItem(APPLIED_WALLPAPER_KEYS.current).then((val: string | null) => {
          // IndexedDB is the same trust level as localStorage here - anything on the
          // device can write it - so it gets the same check.
          if (val && isSafeImageRef(val)) setCustomBgUrl(val);
        });
      }
    } catch {
      /* intentionally ignored */
    }

    // Load sky theme preference: same allow-list AppMenu uses (lib/skyTheme.ts).
    setSkyPref(readSkyPref("index:skyPref"));

    const handleCustomBgChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ url?: string | null }>;
      const url = customEvent.detail?.url;
      // 2026-12-21: `url: null` is removeCustomWallpaper() saying "no wallpaper any more".
      // Before this, a removal event with no url fell through the `if` and the page kept
      // painting a wallpaper whose storage had just been deleted - it came back on reload.
      if (url === null) {
        setCustomBgUrl(null);
        return;
      }
      if (url && isSafeImageRef(url)) {
        setCustomBgUrl(url);
      }
    };
    window.addEventListener(WALLPAPER_CHANGE_EVENT, handleCustomBgChange as EventListener);
    return () => {
      window.removeEventListener(WALLPAPER_CHANGE_EVENT, handleCustomBgChange as EventListener);
    };
    // loadWeatherData is useCallback([], …) above, so its identity never changes.
    // Listing it satisfies exhaustive-deps without re-running this effect — it
    // still fires exactly once on mount, exactly as before.
  }, [loadWeatherData]);

  // Listen for sky theme preference changes from AppMenu
  useEffect(() => {
    const handleSkyChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ scheme?: string } | string>;
      const nextScheme =
        typeof customEvent.detail === "string" ? customEvent.detail : customEvent.detail?.scheme;
      // normalizeSkyPref maps legacy spellings and rejects anything else to
      // "auto", so the switch below can never be fed an unknown value.
      if (nextScheme) {
        setSkyPref(normalizeSkyPref(nextScheme));
      }
    };
    window.addEventListener("weather:sky-theme-change", handleSkyChange as EventListener);
    window.addEventListener("weather:sky-scheme-change", handleSkyChange as EventListener);
    return () => {
      window.removeEventListener("weather:sky-theme-change", handleSkyChange as EventListener);
      window.removeEventListener("weather:sky-scheme-change", handleSkyChange as EventListener);
    };
  }, []);

  // Cleanup debounce timer on unmount to prevent state updates after unmount
  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
        searchDebounceRef.current = null;
      }
    };
  }, []);

  // Change temperature unit °C / °F
  const handleUnitChange = (newUnit: WeatherUnit) => {
    setUnit(newUnit);
    saveUnitPref(newUnit);
    if (place) {
      loadWeatherData(place, newUnit);
    }
  };

  // Select place from search or favorites
  const selectPlace = (newPlace: Place) => {
    setPlace(newPlace);
    saveLastPlace(newPlace);
    loadWeatherData(newPlace, unit);
    setShowSearch(false);
    setQuery("");
    setSuggestions([]);
  };

  // Search places with debounce
  const handleSearchInput = (text: string) => {
    setQuery(text);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    if (!text.trim() || text.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    searchDebounceRef.current = setTimeout(async () => {
      setSearching(true);
      setSearchError(false);
      try {
        const results = await searchPlaces(text);
        setSuggestions(results);
      } catch {
        setSuggestions([]);
        setSearchError(true);
      } finally {
        setSearching(false);
      }
    }, 350);
  };

  // Favorite places toggle
  const toggleFavorite = (targetPlace: Place) => {
    const exists = favorites.some(
      (f) => Math.abs(f.lat - targetPlace.lat) < 0.01 && Math.abs(f.lon - targetPlace.lon) < 0.01,
    );

    let updated: Place[];
    if (exists) {
      updated = favorites.filter(
        (f) =>
          !(Math.abs(f.lat - targetPlace.lat) < 0.01 && Math.abs(f.lon - targetPlace.lon) < 0.01),
      );
    } else {
      updated = [...favorites, targetPlace];
    }

    setFavorites(updated);
    // saveFavorites validates every entry (isValidPlace), writes both the current
    // and legacy key, and uses the quota-aware writer internally - so no call site
    // can bypass either. The old direct safeSetItem("weather:favorites", ...) here
    // wrote unvalidated state and missed the :v1 key the rest of the app reads.
    saveFavorites(updated);
  };

  const isFavorite = (targetPlace: Place): boolean => {
    return favorites.some(
      (f) => Math.abs(f.lat - targetPlace.lat) < 0.01 && Math.abs(f.lon - targetPlace.lon) < 0.01,
    );
  };

  // GPS Location handler
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      showToast(t("geo_unsupported", "Geolocation is not supported by your browser."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const matched = await reverseGeocode(latitude, longitude);
          const currentPlace: Place = {
            name: matched.name || "Current Location",
            lat: latitude,
            lon: longitude,
            country: matched.country || "",
          };
          selectPlace(currentPlace);
        } catch {
          const fallbackPlace: Place = {
            name: "Current Location",
            lat: latitude,
            lon: longitude,
            country: "",
          };
          selectPlace(fallbackPlace);
        }
      },
      () => {
        showToast(t("geo_denied", "Unable to retrieve your location. Check browser permissions."));
      },
      { timeout: 10000, enableHighAccuracy: false },
    );
  };

  const handleAlertsDiscovered = (items: TickerAlertItem[]) => {
    setTickerAlerts(items);
  };

  // Dynamic sky theme background gradient supporting all 12 options.
  //
  // 2026-12-17: two behaviour fixes the user could not get working:
  //  (a) "auto" now follows the LIVE WEATHER condition instead of local
  //      time-of-day, matching the menu label "Automatic (Follows Weather)".
  //      skyValueFromWeatherKey() was written for exactly this (lib/skyTheme.ts)
  //      but had no production caller — now it does.
  //  (b) an EXPLICIT sky selection always paints: the fixed-position wallpaper
  //      layer is only rendered while skyPref is "auto" (see below), so picking
  //      "Rainy Night" while a wallpaper is applied now actually shows the
  //      rain-night gradient instead of being covered by the wallpaper.
  const SKY_GRADIENTS: Record<string, string> = {
    "clear-day": "linear-gradient(180deg, #38bdf8 0%, #0284c7 60%, #0369a1 100%)",
    "clear-night": "linear-gradient(180deg, #090d16 0%, #1e1b4b 60%, #312e81 100%)",
    "cloudy-day": "linear-gradient(180deg, #94a3b8 0%, #64748b 55%, #475569 100%)",
    "cloudy-night": "linear-gradient(180deg, #1e293b 0%, #0f172a 60%, #020617 100%)",
    "rain-day": "linear-gradient(180deg, #475569 0%, #334155 50%, #1e293b 100%)",
    "rain-night": "linear-gradient(180deg, #0f172a 0%, #1e1b4b 60%, #090d16 100%)",
    thunderstorm: "linear-gradient(180deg, #18181b 0%, #27272a 45%, #3f3f46 100%)",
    "snow-day": "linear-gradient(180deg, #bae6fd 0%, #e0f2fe 60%, #93c5fd 100%)",
    "snow-night": "linear-gradient(180deg, #1e1b4b 0%, #312e81 60%, #4338ca 100%)",
    "mist-day": "linear-gradient(180deg, #cbd5e1 0%, #94a3b8 60%, #64748b 100%)",
    "mist-night": "linear-gradient(180deg, #1e293b 0%, #334155 60%, #1e293b 100%)",
  };

  // Item 4 (2026-12-21): one boolean decides the wallpaper question for the whole
  // page, computed here and reused by the JSX below and by the wallpaper card.
  // Before this it was written twice — `skyPref !== "auto"` in this function and
  // `skyPref === "auto" || !skyPref` in the JSX — while WeatherWallpaper advertised
  // "Atmospheric Wallpaper" whichever way they came out.
  const wallpaperVisible = wallpaperBackdropVisible(skyPref, customBgUrl);

  const getSkyBackgroundStyle = () => {
    // 1. An explicit sky selection always wins — even over an applied wallpaper.
    if (skyPref && skyPref !== "auto") {
      const gradient = SKY_GRADIENTS[skyPref];
      if (gradient) return { background: gradient };
    }

    // 2. "auto" with a custom wallpaper: keep the P3 transparent base colour —
    //    the fixed wallpaper layer paints the background (it is only rendered
    //    while skyPref is "auto", so an explicit sky selection can never be
    //    hidden under it).
    if (customBgUrl) {
      return { backgroundColor: "transparent" };
    }

    // 3. "auto" without a wallpaper: follow the live weather condition rather
    //    than local time-of-day, so "Rain" right now gives the rain-day sky.
    const autoSky = weather
      ? skyValueFromWeatherKey(skyKey(weather.current.code, weather.current.is_day ?? 1))
      : "clear-day";
    const gradient = SKY_GRADIENTS[autoSky];
    return { background: gradient ?? SKY_GRADIENTS["clear-day"] };
  };

  // Handle returning from web supporter payments
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const result = processPaymentReturnParams(window.location.search);
      if (result.success && result.tierId) {
        setThankYouTier(result.tierId);
        const cleanUrl = window.location.origin + window.location.pathname + window.location.hash;
        window.history.replaceState({}, document.title, cleanUrl);
      } else if (result.error === "tier_mismatch") {
        setPaymentToast(
          t(
            "pay_tier_mismatch_error",
            "Payment tier does not match the requested package. Please contact support.",
          ),
        );
        const cleanUrl = window.location.origin + window.location.pathname + window.location.hash;
        window.history.replaceState({}, document.title, cleanUrl);
      } else if (result.error === "cancelled") {
        const cleanUrl = window.location.origin + window.location.pathname + window.location.hash;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    } catch (e) {
      logError("WeatherHomePage:processPaymentReturn", e);
    }
  }, [t]);

  // Auto-clear payment toast after 6 seconds
  useEffect(() => {
    if (!paymentToast) return;
    const timer = setTimeout(() => setPaymentToast(null), 6000);
    return () => clearTimeout(timer);
  }, [paymentToast]);

  return (
    <div
      style={getSkyBackgroundStyle()}
      className="app-page min-h-screen text-white font-sans transition-all duration-700 relative overflow-x-hidden"
    >
      {generalToast && (
        <div
          className="fixed top-4 left-4 right-4 z-50 animate-in slide-in-from-top-2"
          role="status"
          aria-live="polite"
        >
          <div className="max-w-md mx-auto px-4">
            <div className="bg-black/80 backdrop-blur-md border border-white/20 rounded-xl p-3 text-xs text-white">
              {generalToast}
            </div>
          </div>
        </div>
      )}
      {/* P3 fix — pinned wallpaper layer (iOS-safe replacement for
          background-attachment: fixed).
          `fixed` on an element positions it against the viewport, so it stays
          put while the page scrolls without needing background-attachment, which
          iOS Safari ignores (and which forced repaints on older iOS). The same
          scrim gradient is kept here so text contrast is unchanged.
          2026-12-17: only rendered while the sky theme is "auto". An explicit
          sky selection must win over the wallpaper, otherwise every sky
          option is invisible to users who applied a wallpaper — the reason
          "the sky theme doesn't change". */}
      {wallpaperVisible ? (
        <div
          aria-hidden="true"
          className="app-wallpaper"
          style={{
            backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.28), rgba(0, 0, 0, 0.45)), url(${customBgUrl})`,
          }}
        />
      ) : null}

      {/* Top Header Bar.
          ITEM 9 (2026-12-22) — at 360px this row did not fit, and the part that got
          cut was the settings gear.
          Measured min-content at the mobile type sizes the header already uses:
            brand  🌤️(text-xl ≈20) + gap-2(8) + "My Weather Pal"(14px bold
                     tracking-wide ≈108)                                    ≈ 136
            search p-2 button, 44 by the touch-target floor in styles.css   ≈  44
            GPS    p-2 button, same                                         ≈  44
            lang   LanguageSelector trigger: px-2.5 + flag ≈18 + ▾ + gaps   ≈  50
            gear   AppMenu p-2.5 + text-lg emoji, 44 floor                  ≈  44
            3 × gap-2 (24) + px-4 (32)                                      ≈  56
            total ≈ 374px against a 360px viewport.
          The page container is `overflow-x-hidden` (line 502), so the excess was NOT
          scrollable — it clipped at the right edge, which is where the gear sits. The
          gear is the only route to Units, Sky Background, Card Appearance, Text Size,
          the companion switch and Clear Offline Cache, so on a phone those were
          unreachable rather than merely off-screen.
          The controls cannot shrink: `styles.css @layer touch-targets` pins every
          button that is not `.touch-tiny` to min-width/min-height 44px on coarse
          pointers, and dropping that to make the row fit would undo item P2. The
          wordmark is the one item that can go, so below `sm` the header carries the
          mark only and the name moves into the header's accessible name — screen
          readers, and the document <title> written in `head()` above, still say
          "My Weather Pal". The brand text was already smaller on phones
          (`text-sm sm:text-base`); this completes what that line started.
          px-3 below sm reclaims 8px more, leaving ≈282px at 360 and at 320 (iPhone SE
          1st gen / Galaxy Fold cover) with room for the 18px language-flag button to
          grow without clipping again. */}
      <header
        aria-label="My Weather Pal"
        className="sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-4 py-3 bg-black/20 backdrop-blur-md border-b border-white/10"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xl" aria-hidden="true">
            🌤️
          </span>
          <span className="hidden sm:inline font-bold text-base tracking-wide drop-shadow-xs">
            My Weather Pal
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Search Toggle Button */}
          <button
            type="button"
            onClick={() => setShowSearch((prev) => !prev)}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 transition-all text-xs flex items-center gap-1.5 cursor-pointer"
            title={t("search_city", "Search city")}
          >
            <span>🔍</span>
            <span className="hidden sm:inline font-medium">{t("search", "Search")}</span>
          </button>

          {/* Current GPS Button */}
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 transition-all text-xs flex items-center gap-1.5 cursor-pointer"
            title={t("use_gps", "Use GPS location")}
          >
            <span>📍</span>
          </button>

          {/* Language Switcher */}
          <LanguageSelector />
        </div>
      </header>

      {/* Stationary Settings button (2026-12-23; moved bottom-right 2026-12-28).
          Pinned to the BOTTOM-right corner so it stays clearly separated from
          the mascot, which is pinned TOP-right. panelDirection="up" opens the
          settings panel UPWARD from the gear (it would otherwise run off the
          bottom of the screen). The page's main content keeps 96px of right-side
          clearance (pb-24 pr-5) so the gear never covers the forecast cards. */}
      <div className="fixed bottom-4 right-4 z-40">
        <AppMenu
          unit={unit}
          onUnitChange={handleUnitChange}
          onToggleUnit={() => handleUnitChange(unit === "metric" ? "imperial" : "metric")}
          panelDirection="up"
        />
      </div>

      {/* Collapsible Search Drawer */}
      {showSearch && (
        <div className="relative z-30 px-4 py-3 bg-black/40 backdrop-blur-md border-b border-white/10 animate-in slide-in-from-top-2">
          <div className="max-w-md mx-auto">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (suggestions.length > 0) {
                  // Enter picks the first suggestion (array is non-empty)
                  selectPlace(suggestions[0]!);
                }
              }}
              className="flex items-center gap-2"
            >
              <input
                id="city-search"
                name="city-search"
                type="text"
                value={query}
                onChange={(e) => handleSearchInput(e.target.value)}
                placeholder={t(
                  "search_placeholder",
                  "Search city (e.g. Tokyo, Paris, Chiang Mai)...",
                )}
                autoFocus
                className="flex-1 bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-xs text-white placeholder-white/50 focus:outline-hidden focus:border-sky-300"
              />
              <button
                type="button"
                onClick={() => setShowSearch(false)}
                className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs text-white/80 cursor-pointer"
              >
                ✕
              </button>
            </form>

            {searching && (
              <div className="text-center py-2 text-xs text-white/60">
                {t("searching", "Searching...")}
              </div>
            )}

            {!searching && query.trim().length >= 2 && suggestions.length === 0 && (
              <div className="text-center py-2 text-xs text-white/60">
                {searchError
                  ? t("search_failed", "Search failed. Check your connection.")
                  : t("no_results", "No cities found. Try a different name.")}
              </div>
            )}

            {suggestions.length > 0 && (
              <div className="mt-2 divide-y divide-white/10 rounded-xl bg-black/60 border border-white/10 max-h-56 overflow-y-auto">
                {suggestions.map((s, idx) => (
                  <button
                    key={`${s.name}-${s.lat}-${s.lon}-${idx}`}
                    type="button"
                    onClick={() => selectPlace(s)}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-white/15 transition flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-medium text-white">{s.name}</span>
                    <span className="text-[11px] text-white/60">{s.country}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Weather View Container. pr-1 (2026-12-21): the fixed mascot badge
          now sits bottom-right at 16px inset, so give the scrollable content a
          little room before the right edge at narrow phone widths. */}
      <main className="max-w-md mx-auto px-4 py-4 pr-5 pb-24">
        <ErrorBoundary section="Weather Forecast">
          <WeatherView
            place={place}
            weather={weather}
            loading={loading}
            unit={unit}
            isFavorite={isFavorite(place)}
            onToggleFavorite={() => toggleFavorite(place)}
            onAlertsDiscovered={handleAlertsDiscovered}
            tickerAlerts={_tickerAlerts}
            customBgUrl={customBgUrl}
            // Item 4: the same boolean the wallpaper layer above is gated on, so the
            // card can say whether the art it is showing is covering the screen.
            wallpaperOnScreen={wallpaperVisible}
            onOpenSettings={() => {
              // 2026-12-21: this used to query "button[aria-label='App
              // settings']", but the gear's aria-label has always been "Menu" —
              // so the click never found the button and the Settings button in
              // the content did nothing. The gear now carries a stable
              // data-app-settings-menu attribute (AppMenu.tsx).
              const menuBtn = document.querySelector<HTMLButtonElement>(
                "button[data-app-settings-menu]",
              );
              if (menuBtn) menuBtn.click();
            }}
          />
        </ErrorBoundary>

        {/* Multi-City Weather Comparison */}
        <div className="mt-6">
          <ErrorBoundary section="City Comparison">
            <CityComparison
              favorites={favorites}
              currentPlace={place}
              unit={unit}
              onSelectPlace={selectPlace}
            />
          </ErrorBoundary>
        </div>

        {/* Footer info & Disclaimer */}
        <footer className="mt-12 text-center text-[11px] text-white/50 pb-6 space-y-1">
          <p>{t("footer_credits", "Weather data by Open-Meteo • 100% Client-Side & Private")}</p>
          <div className="flex items-center justify-center gap-3 text-white/60">
            <Link to="/privacy" className="hover:underline">
              {t("nav_privacy", "Privacy")}
            </Link>
            <span>•</span>
            {/* Item 5 (2026-12-21): the fallback string was "Watercolor Gallery"
                while the same feature was "Art Gallery" on the quick-action tile and
                in AppMenu, and "AI Gallery" on the wallpaper chip. `nav_gallery` also
                still resolves to "Gallery" in all 14 locales, so what was printed was
                "Gallery" — a fourth name again. One key now names the gallery from
                every entry point: art_gallery. */}
            <Link to="/gallery" className="hover:underline">
              {t("art_gallery", "Art Gallery")}
            </Link>
          </div>
        </footer>
      </main>

      {/* STATIONARY ANIMAL COMPANION: Fixed bottom right; all cards scroll past it */}
      <WeatherMascot weather={weather} stationary={true} />

      {/* Item 5 (2026-12-21): REMOVED — "AI Watercolor Gallery Modal" here.
          This block was unreachable: `isGalleryModalOpen` was initialised false and
          the ONLY other reference to it anywhere in src/ was the
          setIsGalleryModalOpen(false) inside its own onClose, so nothing could ever
          set it true. grep -rn "setIsGalleryModalOpen" found 2 hits, neither a true.
          The gallery the user actually reaches is the one WeatherView mounts from the
          wallpaper strip and the quick-action tile (components/WeatherView.tsx), and
          AppMenu / this footer navigate to /gallery. Two hosts for one modal is how
          "AI Gallery" came to look like two different features. */}

      {/* Supporter Tier Thank You Modal */}
      {thankYouTier && <ThankYouModal tier={thankYouTier} onClose={() => setThankYouTier(null)} />}

      {/* Inline toast for payment errors (tier_mismatch, etc.) */}
      {paymentToast && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-3 bg-red-600/90 backdrop-blur-md rounded-xl text-white text-sm shadow-xl animate-in slide-in-from-bottom-2"
          role="alert"
          aria-live="polite"
        >
          {paymentToast}
        </div>
      )}
    </div>
  );
}
