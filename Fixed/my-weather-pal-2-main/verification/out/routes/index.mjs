import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/routes/index.tsx
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { fetchWeather, loadLastPlace, saveLastPlace, loadFavorites, saveFavorites, loadUnitPref, saveUnitPref, skyKey, } from "../lib/weather.mjs";
import { WeatherView } from "../components/WeatherView.mjs";
import { LanguageSelector } from "../components/LanguageSelector.mjs";
import { AppMenu } from "../components/AppMenu.mjs";
import { CityComparison } from "../components/CityComparison.mjs";
import { ThankYouModal } from "../components/ThankYouModal.mjs";
// Item 5 (2026-12-21): AiGalleryModal is no longer mounted here. This page used to
// render a SECOND instance of it under a state flag that nothing could ever set
// true (see the note where the block used to be). The gallery this page offers is
// the one WeatherView mounts in place, plus the /gallery route in the footer below.
import { ErrorBoundary } from "../components/ErrorBoundary.mjs";
import { WeatherMascot } from "../components/WeatherMascot.mjs";
import i18nSingleton, { applyPersistedLanguage } from "../lib/i18n.mjs";
import { isSafeImageRef, readImageRef } from "../lib/storageSchema.mjs";
import { normalizeSkyPref, readSkyPref, skyValueFromWeatherKey } from "../lib/skyTheme.mjs";
import { logError } from "../lib/errorHandling.mjs";
import { processPaymentReturnParams } from "../lib/monetization.mjs";
import { getWallpaperItem } from "../lib/wallpaperStorage.mjs";
// 2026-12-21 (item 4): the applied-wallpaper keys, the change event and the single
// "may the wallpaper paint the screen" rule, all from lib/wallpaperState.ts.
import { APPLIED_WALLPAPER_KEYS, WALLPAPER_CHANGE_EVENT, wallpaperBackdropVisible, } from "../lib/wallpaperState.mjs";
import { searchPlaces, reverseGeocode } from "../lib/geocoding.mjs";
import { getCanonicalUrl } from "../lib/constants.mjs";
import { preloadCriticalAssets } from "../lib/cdn.mjs";
const BANGKOK_DEFAULT = {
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
        const desc = t("meta_description", "Private local weather with fluid watercolor art, severe weather alerts, rain radar, and outfit advice. No ads, no trackers.");
        const ogDesc = t("og_description", "Live weather forecasts, watercolor wallpapers, outdoor activity planner, and sun/moon tracker.");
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
    const [place, setPlace] = useState(BANGKOK_DEFAULT);
    const [weather, setWeather] = useState(null);
    const [loading, setLoading] = useState(true);
    const [unit, setUnit] = useState("metric");
    const [favorites, setFavorites] = useState([]);
    const [customBgUrl, setCustomBgUrl] = useState(null);
    const [skyPref, setSkyPref] = useState("auto");
    const [isGalleryModalOpen, setIsGalleryModalOpen] = useState(false);
    // Search state
    const [query, setQuery] = useState("");
    const [suggestions, setSuggestions] = useState([]);
    const [searching, setSearching] = useState(false);
    const [searchError, setSearchError] = useState(false);
    const [showSearch, setShowSearch] = useState(false);
    const searchDebounceRef = useRef(null);
    // Severe alert watcher ticker items
    const [_tickerAlerts, setTickerAlerts] = useState([]);
    // Thank You modal after completed supporter tier payment
    const [thankYouTier, setThankYouTier] = useState(null);
    // Inline toast for payment errors (tier_mismatch, etc.)
    const [paymentToast, setPaymentToast] = useState(null);
    const [generalToast, setGeneralToast] = useState(null);
    const showToast = (msg) => {
        setGeneralToast(msg);
        setTimeout(() => setGeneralToast(null), 5000);
    };
    // Fetch weather data for given place and unit.
    // Declared here — before the effects and handlers that call it — so those can
    // list it in their dependency arrays without a temporal-dead-zone reference.
    // useCallback([], …) means its identity never changes, so listing it does not
    // make any effect re-run.
    const loadWeatherData = useCallback(async (targetPlace, currentUnit) => {
        setLoading(true);
        try {
            const data = await fetchWeather(targetPlace, currentUnit);
            setWeather(data);
        }
        catch (err) {
            logError("WeatherHomePage:loadWeatherData", err);
        }
        finally {
            setLoading(false);
        }
    }, []);
    // Sync unit and language preferences on first mount
    useEffect(() => {
        applyPersistedLanguage();
        const u = loadUnitPref();
        setUnit(u);
        // Preload critical assets (vibrant backgrounds & key weather icons)
        preloadCriticalAssets([
            "/backgrounds/vibrant/bangkok_sunny.avif",
            "/backgrounds/vibrant/kyoto_sunny.avif",
            "/backgrounds/vibrant/ratchaburi_haze.avif",
            "/icons/watercolor/01d_clear_sky.avif",
            "/icons/watercolor/01n_clear_night.avif",
            "/icons/watercolor/04d_overcast.avif",
            "/icons/watercolor/04n_overcast_night.avif",
            "/icons/watercolor/11d_thunderstorm.avif",
            "/icons/watercolor/10d_light_rain.avif",
            "/icons/watercolor/10n_rain_night.avif",
            "/icons/watercolor/13d_snow.avif",
            "/icons/watercolor/50d_fog.avif",
        ]);
        // Load saved favorites.
        // Was: safeGetItem<Place[]>("weather:favorites") + Array.isArray, which put
        // whatever elements were stored straight into state. loadFavorites() validates
        // every entry with isValidPlace (name + finite lat/lon) and normalises it, and
        // covers both the current and legacy key.
        setFavorites(loadFavorites());
        // Load last viewed place
        const savedPlace = loadLastPlace();
        if (savedPlace && typeof savedPlace.lat === "number" && typeof savedPlace.lon === "number") {
            setPlace(savedPlace);
            loadWeatherData(savedPlace, u);
        }
        else {
            setPlace(BANGKOK_DEFAULT);
            loadWeatherData(BANGKOK_DEFAULT, u);
        }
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
            const bg = readImageRef(APPLIED_WALLPAPER_KEYS.legacyMirror) ??
                readImageRef(APPLIED_WALLPAPER_KEYS.legacyHero);
            if (bg) {
                setCustomBgUrl(bg);
            }
            else {
                getWallpaperItem(APPLIED_WALLPAPER_KEYS.current).then((val) => {
                    // IndexedDB is the same trust level as localStorage here - anything on the
                    // device can write it - so it gets the same check.
                    if (val && isSafeImageRef(val))
                        setCustomBgUrl(val);
                });
            }
        }
        catch {
            /* intentionally ignored */
        }
        // Load sky theme preference: same allow-list AppMenu uses (lib/skyTheme.ts).
        setSkyPref(readSkyPref("index:skyPref"));
        const handleCustomBgChange = (e) => {
            const customEvent = e;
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
        window.addEventListener(WALLPAPER_CHANGE_EVENT, handleCustomBgChange);
        return () => {
            window.removeEventListener(WALLPAPER_CHANGE_EVENT, handleCustomBgChange);
        };
        // loadWeatherData is useCallback([], …) above, so its identity never changes.
        // Listing it satisfies exhaustive-deps without re-running this effect — it
        // still fires exactly once on mount, exactly as before.
    }, [loadWeatherData]);
    // Listen for sky theme preference changes from AppMenu
    useEffect(() => {
        const handleSkyChange = (e) => {
            const customEvent = e;
            const nextScheme = typeof customEvent.detail === "string" ? customEvent.detail : customEvent.detail?.scheme;
            // normalizeSkyPref maps legacy spellings and rejects anything else to
            // "auto", so the switch below can never be fed an unknown value.
            if (nextScheme) {
                setSkyPref(normalizeSkyPref(nextScheme));
            }
        };
        window.addEventListener("weather:sky-theme-change", handleSkyChange);
        window.addEventListener("weather:sky-scheme-change", handleSkyChange);
        return () => {
            window.removeEventListener("weather:sky-theme-change", handleSkyChange);
            window.removeEventListener("weather:sky-scheme-change", handleSkyChange);
        };
    }, []);
    // Change temperature unit °C / °F
    const handleUnitChange = (newUnit) => {
        setUnit(newUnit);
        saveUnitPref(newUnit);
        if (place) {
            loadWeatherData(place, newUnit);
        }
    };
    // Select place from search or favorites
    const selectPlace = (newPlace) => {
        setPlace(newPlace);
        saveLastPlace(newPlace);
        loadWeatherData(newPlace, unit);
        setShowSearch(false);
        setQuery("");
        setSuggestions([]);
    };
    // Search places with debounce
    const handleSearchInput = (text) => {
        setQuery(text);
        if (searchDebounceRef.current)
            clearTimeout(searchDebounceRef.current);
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
            }
            catch {
                setSuggestions([]);
                setSearchError(true);
            }
            finally {
                setSearching(false);
            }
        }, 350);
    };
    // Favorite places toggle
    const toggleFavorite = (targetPlace) => {
        const exists = favorites.some((f) => Math.abs(f.lat - targetPlace.lat) < 0.01 && Math.abs(f.lon - targetPlace.lon) < 0.01);
        let updated;
        if (exists) {
            updated = favorites.filter((f) => !(Math.abs(f.lat - targetPlace.lat) < 0.01 && Math.abs(f.lon - targetPlace.lon) < 0.01));
        }
        else {
            updated = [...favorites, targetPlace];
        }
        setFavorites(updated);
        // saveFavorites validates every entry (isValidPlace), writes both the current
        // and legacy key, and uses the quota-aware writer internally - so no call site
        // can bypass either. The old direct safeSetItem("weather:favorites", ...) here
        // wrote unvalidated state and missed the :v1 key the rest of the app reads.
        saveFavorites(updated);
    };
    const isFavorite = (targetPlace) => {
        return favorites.some((f) => Math.abs(f.lat - targetPlace.lat) < 0.01 && Math.abs(f.lon - targetPlace.lon) < 0.01);
    };
    // GPS Location handler
    const handleUseCurrentLocation = () => {
        if (!navigator.geolocation) {
            showToast(t("geo_unsupported", "Geolocation is not supported by your browser."));
            return;
        }
        navigator.geolocation.getCurrentPosition(async (pos) => {
            const { latitude, longitude } = pos.coords;
            try {
                const matched = await reverseGeocode(latitude, longitude);
                const currentPlace = {
                    name: matched.name || "Current Location",
                    lat: latitude,
                    lon: longitude,
                    country: matched.country || "",
                };
                selectPlace(currentPlace);
            }
            catch {
                const fallbackPlace = {
                    name: "Current Location",
                    lat: latitude,
                    lon: longitude,
                    country: "",
                };
                selectPlace(fallbackPlace);
            }
        }, () => {
            showToast(t("geo_denied", "Unable to retrieve your location. Check browser permissions."));
        }, { timeout: 10000, enableHighAccuracy: false });
    };
    const handleAlertsDiscovered = (items) => {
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
    const SKY_GRADIENTS = {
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
            if (gradient)
                return { background: gradient };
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
        if (typeof window === "undefined")
            return;
        try {
            const result = processPaymentReturnParams(window.location.search);
            if (result.success && result.tierId) {
                setThankYouTier(result.tierId);
                const cleanUrl = window.location.origin + window.location.pathname + window.location.hash;
                window.history.replaceState({}, document.title, cleanUrl);
            }
            else if (result.error === "tier_mismatch") {
                setPaymentToast(t("pay_tier_mismatch_error", "Payment tier does not match the requested package. Please contact support."));
                const cleanUrl = window.location.origin + window.location.pathname + window.location.hash;
                window.history.replaceState({}, document.title, cleanUrl);
            }
            else if (result.error === "cancelled") {
                const cleanUrl = window.location.origin + window.location.pathname + window.location.hash;
                window.history.replaceState({}, document.title, cleanUrl);
            }
        }
        catch (e) {
            logError("WeatherHomePage:processPaymentReturn", e);
        }
    }, [t]);
    // Auto-clear payment toast after 6 seconds
    useEffect(() => {
        if (!paymentToast)
            return;
        const timer = setTimeout(() => setPaymentToast(null), 6000);
        return () => clearTimeout(timer);
    }, [paymentToast]);
    return (_jsxs("div", { style: getSkyBackgroundStyle(), className: "app-page min-h-screen text-white font-sans transition-all duration-700 relative overflow-x-hidden", children: [generalToast && (_jsx("div", { className: "fixed top-4 left-4 right-4 z-50 animate-in slide-in-from-top-2", role: "status", "aria-live": "polite", children: _jsx("div", { className: "max-w-md mx-auto px-4", children: _jsx("div", { className: "bg-black/80 backdrop-blur-md border border-white/20 rounded-xl p-3 text-xs text-white", children: generalToast }) }) })), wallpaperVisible ? (_jsx("div", { "aria-hidden": "true", className: "app-wallpaper", style: {
                    backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.28), rgba(0, 0, 0, 0.45)), url(${customBgUrl})`,
                } })) : null, _jsxs("header", { "aria-label": "My Weather Pal", className: "sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-4 py-3 bg-black/20 backdrop-blur-md border-b border-white/10", children: [_jsxs("div", { className: "flex items-center gap-2 min-w-0", children: [_jsx("span", { className: "text-xl", "aria-hidden": "true", children: "\uD83C\uDF24\uFE0F" }), _jsx("span", { className: "hidden sm:inline font-bold text-base tracking-wide drop-shadow-xs", children: "My Weather Pal" })] }), _jsxs("div", { className: "flex items-center gap-2 shrink-0", children: [_jsxs("button", { type: "button", onClick: () => setShowSearch((prev) => !prev), className: "p-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 transition-all text-xs flex items-center gap-1.5 cursor-pointer", title: t("search_city", "Search city"), children: [_jsx("span", { children: "\uD83D\uDD0D" }), _jsx("span", { className: "hidden sm:inline font-medium", children: t("search", "Search") })] }), _jsx("button", { type: "button", onClick: handleUseCurrentLocation, className: "p-2 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 transition-all text-xs flex items-center gap-1.5 cursor-pointer", title: t("use_gps", "Use GPS location"), children: _jsx("span", { children: "\uD83D\uDCCD" }) }), _jsx(LanguageSelector, {}), _jsx(AppMenu, { unit: unit, onUnitChange: handleUnitChange, onToggleUnit: () => handleUnitChange(unit === "metric" ? "imperial" : "metric") })] })] }), showSearch && (_jsx("div", { className: "relative z-30 px-4 py-3 bg-black/40 backdrop-blur-md border-b border-white/10 animate-in slide-in-from-top-2", children: _jsxs("div", { className: "max-w-md mx-auto", children: [_jsxs("form", { onSubmit: (e) => {
                                e.preventDefault();
                                if (suggestions.length > 0) {
                                    // Enter picks the first suggestion (array is non-empty)
                                    selectPlace(suggestions[0]);
                                }
                            }, className: "flex items-center gap-2", children: [_jsx("input", { type: "text", value: query, onChange: (e) => handleSearchInput(e.target.value), placeholder: t("search_placeholder", "Search city (e.g. Tokyo, Paris, Chiang Mai)..."), autoFocus: true, className: "flex-1 bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-xs text-white placeholder-white/50 focus:outline-hidden focus:border-sky-300" }), _jsx("button", { type: "button", onClick: () => setShowSearch(false), className: "px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs text-white/80 cursor-pointer", children: "\u2715" })] }), searching && (_jsx("div", { className: "text-center py-2 text-xs text-white/60", children: t("searching", "Searching...") })), !searching && query.trim().length >= 2 && suggestions.length === 0 && (_jsx("div", { className: "text-center py-2 text-xs text-white/60", children: searchError
                                ? t("search_failed", "Search failed. Check your connection.")
                                : t("no_results", "No cities found. Try a different name.") })), suggestions.length > 0 && (_jsx("div", { className: "mt-2 divide-y divide-white/10 rounded-xl bg-black/60 border border-white/10 max-h-56 overflow-y-auto", children: suggestions.map((s, idx) => (_jsxs("button", { type: "button", onClick: () => selectPlace(s), className: "w-full text-left px-3 py-2 text-xs hover:bg-white/15 transition flex items-center justify-between cursor-pointer", children: [_jsx("span", { className: "font-medium text-white", children: s.name }), _jsx("span", { className: "text-[11px] text-white/60", children: s.country })] }, `${s.name}-${s.lat}-${s.lon}-${idx}`))) }))] }) })), _jsxs("main", { className: "max-w-md mx-auto px-4 py-4 pr-5 pb-24", children: [_jsx(ErrorBoundary, { section: "Weather Forecast", children: _jsx(WeatherView, { place: place, weather: weather, loading: loading, unit: unit, isFavorite: isFavorite(place), onToggleFavorite: () => toggleFavorite(place), onAlertsDiscovered: handleAlertsDiscovered, tickerAlerts: _tickerAlerts, customBgUrl: customBgUrl, 
                            // Item 4: the same boolean the wallpaper layer above is gated on, so the
                            // card can say whether the art it is showing is covering the screen.
                            wallpaperOnScreen: wallpaperVisible, onOpenSettings: () => {
                                // 2026-12-21: this used to query "button[aria-label='App
                                // settings']", but the gear's aria-label has always been "Menu" —
                                // so the click never found the button and the Settings button in
                                // the content did nothing. The gear now carries a stable
                                // data-app-settings-menu attribute (AppMenu.tsx).
                                const menuBtn = document.querySelector("button[data-app-settings-menu]");
                                if (menuBtn)
                                    menuBtn.click();
                            } }) }), _jsx("div", { className: "mt-6", children: _jsx(ErrorBoundary, { section: "City Comparison", children: _jsx(CityComparison, { favorites: favorites, currentPlace: place, unit: unit, onSelectPlace: selectPlace }) }) }), _jsxs("footer", { className: "mt-12 text-center text-[11px] text-white/50 pb-6 space-y-1", children: [_jsx("p", { children: t("footer_credits", "Weather data by Open-Meteo • 100% Client-Side & Private") }), _jsxs("div", { className: "flex items-center justify-center gap-3 text-white/60", children: [_jsx(Link, { to: "/privacy", className: "hover:underline", children: t("nav_privacy", "Privacy") }), _jsx("span", { children: "\u2022" }), _jsx(Link, { to: "/gallery", className: "hover:underline", children: t("art_gallery", "Art Gallery") })] })] })] }), _jsx(WeatherMascot, { weather: weather, stationary: true }), thankYouTier && _jsx(ThankYouModal, { tier: thankYouTier, onClose: () => setThankYouTier(null) }), paymentToast && (_jsx("div", { className: "fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-3 bg-red-600/90 backdrop-blur-md rounded-xl text-white text-sm shadow-xl animate-in slide-in-from-bottom-2", role: "alert", "aria-live": "polite", children: paymentToast }))] }));
}
