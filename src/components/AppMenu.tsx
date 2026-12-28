// src/components/AppMenu.tsx
import { useState, useRef, useEffect, useCallback, lazy, Suspense } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { WeatherUnit } from "@/lib/weather";
import {
  saveUnitPref,
  estimateStorageUsage,
  checkStorageQuota,
  clearWeatherCache,
} from "@/lib/weather";
import {
  ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE,
  isValidTierId,
  tierKeySuffix,
} from "@/lib/monetization";
import ModalLoadingFallback from "./ModalLoadingFallback";
// 2026-12-26: lazy-load the payment modal out of the initial bundle; it opens
// only when a supporter picks a tier from the menu.
const PaymentModalLazy = lazy(() => import("./PaymentModal"));
import { clearIndexedDBExceptEssential } from "@/lib/storage";
import { clearWallpaperStore } from "@/lib/wallpaperStorage";
import { isMascotVisible, setMascotVisible } from "@/lib/mascots";
import { useProStatus } from "@/lib/proStatus";
import {
  ALLOWED_CARD_STYLES,
  CARD_STYLE_KEY,
  readCardStyle,
  type CardStyleKey,
} from "@/lib/cardUtils";
import { publishCardStyle } from "@/lib/cardStyleState";
import { FONT_SIZE_VALUES, readFontSize } from "@/lib/storageSchema";
import {
  LEGACY_SKY_PREF_KEY,
  SKY_PREF_KEY,
  normalizeSkyPref,
  readSkyPref,
  type SkyValue,
} from "@/lib/skyTheme";

interface AppMenuProps {
  unit: WeatherUnit;
  onUnitChange?: (unit: WeatherUnit) => void;
  onToggleUnit?: () => void;
  /**
   * Which way the settings panel opens from the gear. Default "down"
   * (panel below the trigger, the classic header-corner behaviour). Pass
   * "up" when the gear is pinned to the BOTTOM of the viewport (2026-12-28
   * layout), so the panel grows up into view instead of off the screen.
   */
  panelDirection?: "down" | "up";
}

// Key names moved to lib/skyTheme.ts: routes/index.tsx reads the same keys and
// must accept the same set. FONT_SIZE_KEY stays local but its allow-list is
// shared (storageSchema.FONT_SIZE_VALUES) with routes/__root.tsx.
const FONT_SIZE_KEY = "weather:font-size";

// The key and its allow-list now live next to the styles themselves
// (lib/cardUtils.ts), because WeatherView reads the same key and the two must
// accept exactly the same set. Re-exported so existing imports keep working.
export { CARD_STYLE_KEY } from "@/lib/cardUtils";

export type CardStyleOption = CardStyleKey;

function resolveTierIdFromEventDetail(detail: unknown): string | null {
  if (!detail) return null;
  if (typeof detail === "string" && isValidTierId(detail)) return detail;
  if (typeof detail === "object") {
    const rec = detail as Record<string, unknown>;
    const tierIdVal = rec["tierId"];
    const tierVal = rec["tier"];
    if (typeof tierIdVal === "string" && isValidTierId(tierIdVal)) return tierIdVal;
    if (typeof tierVal === "string" && isValidTierId(tierVal)) return tierVal;
  }
  return null;
}

export function AppMenu({
  unit,
  onUnitChange,
  onToggleUnit,
  panelDirection = "down",
}: AppMenuProps) {
  // panelDirection="up" pins the panel to the TOP of the trigger (for a
  // bottom-pinned gear) so it grows into view; "down" is the classic
  // header-corner behaviour (panel below the trigger).
  const panelPos =
    panelDirection === "up" ? "absolute right-0 bottom-12" : "absolute right-0 top-12";
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [showTiers, setShowTiers] = useState(false);
  const [paymentTierId, setPaymentTierId] = useState<string | null>(null);
  const [clearingCache, setClearingCache] = useState(false);
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Same three keys and the same allow-list as routes/index.tsx, so the menu's
  // <select> cannot show a value the gradient does not recognise.
  const [skyPref, setSkyPref] = useState<SkyValue>(() => readSkyPref("AppMenu:skyPref"));

  // readCardStyle / readFontSize are the shared validators. The previous code did
  // `getItem(...) as CardStyleOption` and `getItem(FONT_SIZE_KEY)` with no check,
  // then wrote the font value into document.documentElement.style.fontSize - see
  // lib/storageSchema.ts for why that pair was the riskiest read in the app.
  const [cardStyle, setCardStyle] = useState<CardStyleOption>(() =>
    readCardStyle(CARD_STYLE_KEY, "AppMenu:cardStyle"),
  );

  const [fontSize, setFontSize] = useState<string>(() =>
    readFontSize(FONT_SIZE_KEY, "AppMenu:fontSize"),
  );

  // 2026-12-18: two supporter settings that had no home in this menu.
  //
  // The companion show/hide switch existed only at the bottom of the mascot picker
  // modal (WeatherMascot.tsx), i.e. behind the mascot badge on the forecast - so a
  // user who wanted the pal gone had to open the very thing they wanted to hide.
  // Both switches now read and write through isMascotVisible()/setMascotVisible(),
  // the same pair the modal uses, so there is one stored value ("weather:
  // mascot_visible") and the modal's own pill follows this one automatically via
  // the "weather:mascot-visibility-changed" event.
  const [mascotVisible, setMascotVisibleState] = useState<boolean>(() => isMascotVisible());

  // The ad-free period was granted (30 days Medium, 365 days Large, none Party Pack)
  // and enforced by expiry, but never shown. useProStatus recomputes on
  // "weather:pro-unlocked" and on the cross-tab "storage" event.
  const proStatus = useProStatus();

  const handleCompanionToggle = () => {
    const next = !mascotVisible;
    setMascotVisible(next);
    // The read-back, not the local guess: if localStorage refused the write, the
    // switch must not sit in a position the mascot does not agree with.
    setMascotVisibleState(isMascotVisible());
  };

  const [storageUsage, setStorageUsage] = useState<{
    used: number;
    available: number;
    percentage: number;
  }>({ used: 0, available: 0, percentage: 0 });

  const updateStorageUsage = useCallback(() => {
    setStorageUsage(estimateStorageUsage());
  }, []);

  useEffect(() => {
    updateStorageUsage();
    const interval = setInterval(updateStorageUsage, 30 * 1000); // Update every 30 seconds
    return () => clearInterval(interval);
  }, [updateStorageUsage]);

  useEffect(() => {
    try {
      document.documentElement.style.fontSize = fontSize;
    } catch (_) {
      // ignore fontSize parse errors
    }
  }, [fontSize]);

  useEffect(() => {
    const handleOpenPaymentEvent = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const tierId = resolveTierIdFromEventDetail(detail);
      if (!tierId) return;
      setPaymentTierId(tierId);
      setOpen(false);
    };
    window.addEventListener("weather:open-payment-modal", handleOpenPaymentEvent);
    return () => {
      window.removeEventListener("weather:open-payment-modal", handleOpenPaymentEvent);
    };
  }, []);

  // Re-read the supporter status while the menu is OPEN only. The countdown is
  // minutes-granular; refreshing it on a 60s tick for a closed menu would be churn,
  // and useProStatus already refreshes on "weather:pro-unlocked" and on the
  // cross-tab "storage" event.
  const refreshProStatus = proStatus.refresh;
  useEffect(() => {
    if (!open) return;
    refreshProStatus();
    const tick = setInterval(refreshProStatus, 60_000);
    return () => clearInterval(tick);
  }, [open, refreshProStatus]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside, { passive: true });
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const handleUnitSelect = (newUnit: WeatherUnit) => {
    if (onUnitChange) {
      onUnitChange(newUnit);
    } else if (onToggleUnit && newUnit !== unit) {
      onToggleUnit();
    }
    saveUnitPref(newUnit);
  };

  const handleSkyChange = (val: string) => {
    const normalized = normalizeSkyPref(val);
    setSkyPref(normalized);
    try {
      localStorage.setItem(SKY_PREF_KEY, normalized);
      try {
        localStorage.removeItem(LEGACY_SKY_PREF_KEY);
      } catch (_) {
        // ignore legacy key removal errors
      }
      window.dispatchEvent(new CustomEvent("weather:sky-theme-change", { detail: normalized }));
    } catch (_) {
      // ignore localStorage write errors
    }
  };
  // Takes a raw string (the <select> gives `e.target.value as CardStyleOption`
  // today) and validates it instead of trusting the cast. An unknown value keeps
  // the current style rather than storing junk.
  //
  // 2026-12-12: the write and the broadcast moved to publishCardStyle() in
  // lib/cardStyleState.ts, which is also where the event name and the allow-list
  // check live. This used to spell "weather:card-style-change" here and again in
  // useWeatherView - two string literals that nothing verified were the only link
  // between this picker and the cards it is supposed to restyle.
  const handleCardStyleChange = (style: string) => {
    if (!(ALLOWED_CARD_STYLES as string[]).includes(style)) return;
    const published = publishCardStyle(style, "AppMenu");
    if (published === null) return;
    setCardStyle(published);
  };

  // The date half of the ad-free line. Every word in it is a translated key; only
  // the digits and the calendar come from the stored expiry, formatted with the
  // reader's own locale (i18n.language), never a hand-written English date.
  const adfreeUntilLabel = (() => {
    const r = proStatus.adFreeRemaining;
    if (!r) return null;
    try {
      return new Intl.DateTimeFormat(i18n.language, {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(r.untilMs));
    } catch {
      // Intl rejects an unusual language tag. The raw timestamp is worse than an
      // ISO date, so fall back to that rather than throwing inside a render.
      return new Date(r.untilMs).toISOString().slice(0, 10);
    }
  })();

  const handleFontChange = (val: string) => {
    if (!(FONT_SIZE_VALUES as readonly string[]).includes(val)) return;
    setFontSize(val);
    try {
      localStorage.setItem(FONT_SIZE_KEY, val);
    } catch (_) {
      // ignore localStorage write errors
    }
  };

  const handleSelectTier = (tierId: string) => {
    setPaymentTierId(tierId);
    setShowTiers(false);
    setOpen(false);
  };

  const handleClearCache = async () => {
    setClearingCache(true);
    setCacheMessage(null);
    try {
      // Clear IndexedDB completely
      await clearIndexedDBExceptEssential();

      // Wallpapers live in a SECOND IndexedDB database ("MyWeatherPalDB") that
      // the call above cannot see; without this the button cleared the wrong
      // store and freed almost nothing.
      await clearWallpaperStore();

      // Force clear all weather cache keys
      clearWeatherCache();

      // Clear all related localStorage items
      const keysToRemove = [
        "weather:wallpaper_cache",
        "weather:custom_bg",
        "weather:custom-hero-art",
        "weather:gallery-ad-bonus-time",
        "weather:favorites:v1",
      ];
      keysToRemove.forEach((k) => {
        try {
          localStorage.removeItem(k);
        } catch (_) {
          // ignore localStorage remove errors
        }
      });

      setCacheMessage(t("cache_cleared_success", "Cache cleared successfully!"));
      setTimeout(() => {
        setCacheMessage(null);
        window.location.reload(); // Hard reload to reset application state
      }, 1500);
    } catch (_) {
      setCacheMessage(t("cache_clear_error", "Error clearing cache"));
      setTimeout(() => setCacheMessage(null), 3000);
    } finally {
      setClearingCache(false);
    }
  };

  const skyOptions = [
    { value: "auto", label: t("sky_auto", "Automatic (Follows Weather)") },
    { value: "clear-day", label: t("sky_clear_day", "Clear Day") },
    { value: "clear-night", label: t("sky_clear_night", "Clear Night") },
    { value: "cloudy-day", label: t("sky_cloudy_day", "Cloudy Day") },
    { value: "cloudy-night", label: t("sky_cloudy_night", "Cloudy Night") },
    { value: "rain-day", label: t("sky_rain_day", "Rainy Day") },
    { value: "rain-night", label: t("sky_rain_night", "Rainy Night") },
    { value: "thunderstorm", label: t("sky_thunderstorm", "Thunderstorm") },
    { value: "snow-day", label: t("sky_snow_day", "Snow Day") },
    { value: "snow-night", label: t("sky_snow_night", "Snow Night") },
    { value: "mist-day", label: t("sky_mist_day", "Misty Day") },
    { value: "mist-night", label: t("sky_mist_night", "Misty Night") },
  ];

  const cardStyleOptions: { value: CardStyleOption; label: string }[] = [
    { value: "glass-dark", label: t("card_frosted_dark", "Frosted Dark (Default)") },
    { value: "glass-deep", label: t("card_deep_charcoal", "Deep Charcoal") },
    { value: "glass-light", label: t("card_frosted_light", "Frosted Light") },
    { value: "glass-vibrant", label: t("card_vibrant_tint", "Vibrant Tint") },
    { value: "glass-clear", label: t("card_ultra_clear", "Ultra Clear") },
  ];

  const fontSizes = [
    { value: "14px", label: t("small", "Small") },
    { value: "16px", label: t("medium", "Medium") },
    { value: "18px", label: t("large", "Large") },
  ];

  return (
    <>
      <div ref={menuRef} className="relative z-50">
        <button
          type="button"
          data-app-settings-menu
          onClick={() => setOpen((prev) => !prev)}
          className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 backdrop-blur-md border border-white/20 shadow-md text-white transition-all cursor-pointer"
          aria-label={t("menu", "Menu")}
          aria-expanded={open}
        >
          <span className="text-lg">⚙️</span>
        </button>

        {open && (
          <div
            className={`${panelPos} w-80 max-w-[calc(100vw-3rem)] sm:max-w-[20rem] max-h-[85vh] overflow-y-auto rounded-2xl bg-card/95 backdrop-blur-xl border border-border p-4 shadow-2xl space-y-4 text-card-foreground animate-in fade-in zoom-in-95 duration-150`}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <span className="font-bold text-sm tracking-wide">
                {t("app_settings", "Settings")}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-xs text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                aria-label={t("close", "Close")}
              >
                ✕
              </button>
            </div>

            {/* Root Beer Support Tier Box */}
            <div className="rounded-xl p-3 bg-amber-500/10 border border-amber-500/30 space-y-2">
              <button
                type="button"
                onClick={() => setShowTiers((prev) => !prev)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-base">🍺</span>
                  <div>
                    <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
                      {t("buy_root_beer", "Buy Me a Root Beer")}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {t("support_app_sub", "Support app & unlock bonus art")}
                    </div>
                  </div>
                </div>
                <span className="text-xs text-amber-700 dark:text-amber-300 font-semibold">
                  {showTiers ? "▲" : "▼"}
                </span>
              </button>

              {showTiers && (
                <div className="space-y-1.5 pt-1.5 border-t border-amber-500/20">
                  {ROOT_BEER_TIERS_DEEPER_AMBER_NO_PRICE.map((tier) => (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => handleSelectTier(tier.id)}
                      className="w-full text-left p-2 rounded-lg bg-card/80 hover:bg-amber-500/15 border border-border/80 hover:border-amber-500/40 transition cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-foreground truncate">
                          {t(`tier_name_${tierKeySuffix(tier.id) ?? "small"}`, tier.name)}
                        </div>
                        <div className="text-[10px] text-muted-foreground line-clamp-1">
                          {t(
                            `tier_bonus_label_${tierKeySuffix(tier.id) ?? "small"}`,
                            tier.bonus.label,
                          )}
                        </div>
                      </div>
                      <span className="text-xs font-bold text-amber-600 dark:text-amber-400 shrink-0 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30">
                        {tier.displayPrice}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Units Selection */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                {t("units", "Units")}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleUnitSelect("metric")}
                  className={`py-2 text-xs font-medium rounded-lg transition cursor-pointer ${
                    unit === "metric"
                      ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                      : "bg-muted hover:bg-muted/80 text-foreground"
                  }`}
                >
                  °C • {t("metric", "Metric")}
                </button>
                <button
                  type="button"
                  onClick={() => handleUnitSelect("imperial")}
                  className={`py-2 text-xs font-medium rounded-lg transition cursor-pointer ${
                    unit === "imperial"
                      ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                      : "bg-muted hover:bg-muted/80 text-foreground"
                  }`}
                >
                  °F • {t("imperial", "US")}
                </button>
              </div>
            </div>

            {/* Card Appearance Selection */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                {t("card_appearance", "Card Appearance (Top & Cards)")}
              </label>
              <select
                value={cardStyle}
                onChange={(e) => handleCardStyleChange(e.target.value as CardStyleOption)}
                className="w-full rounded-lg border border-border bg-muted px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
              >
                {cardStyleOptions.map((c) => (
                  <option key={c.value} value={c.value} className="bg-card text-foreground">
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Sky Background Selection */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                {t("sky_background", "Sky Background")}
              </label>
              <select
                value={skyPref}
                onChange={(e) => handleSkyChange(e.target.value)}
                className="w-full rounded-lg border border-border bg-muted px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
              >
                {skyOptions.map((s) => (
                  <option key={s.value} value={s.value} className="bg-card text-foreground">
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Weather Companion on/off */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                {t("companion_settings_title", "Weather Companion")}
              </label>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold ${
                    mascotVisible
                      ? "bg-amber-500 text-white"
                      : "bg-muted text-muted-foreground border border-border"
                  }`}
                >
                  {mascotVisible ? t("enabled", "Enabled") : t("hidden", "Hidden")}
                </span>
                <button
                  type="button"
                  onClick={handleCompanionToggle}
                  className="py-2 px-3 text-xs font-medium rounded-lg bg-muted hover:bg-muted/80 text-foreground transition cursor-pointer"
                >
                  {mascotVisible
                    ? t("companion_hide", "Hide companion on weather screen")
                    : t("companion_show", "Show companion on weather screen")}
                </button>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1.5 leading-snug">
                {t(
                  "companion_hint",
                  "Your mascot pal appears beside the forecast; change who it is with the 🐾 badge.",
                )}
              </p>
            </div>

            {/* Ad-Free Status (supporter period countdown) */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                {t("adfree_status_title", "Ad-Free Status")}
              </label>
              <p className="text-[11px] text-foreground leading-snug">
                {proStatus.adFreeRemaining
                  ? t("adfree_active_until", "Ad-free until {{date}}", { date: adfreeUntilLabel })
                  : proStatus.adFree
                    ? // Ad-free with no expiry recorded. readProPackage() only reports
                      // adFree true without an expiry for the lifetime grant (Party Pack
                      // clears PRO_UNTIL on purpose), so this branch is that case.
                      t("adfree_forever", "Ad-free forever 🎉")
                    : t(
                        "adfree_not_active",
                        "Ads are active. Unlock a Root Beer tier to go ad-free.",
                      )}
              </p>
              {proStatus.adFreeRemaining && (
                <p className="text-[11px] text-muted-foreground mt-1 font-medium tabular-nums">
                  {t("adfree_time_left", "{{days}}d {{hours}}h {{minutes}}m remaining", {
                    days: proStatus.adFreeRemaining.days,
                    hours: proStatus.adFreeRemaining.hours,
                    minutes: proStatus.adFreeRemaining.minutes,
                  })}
                </p>
              )}
            </div>

            {/* Text Size */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                {t("font_size", "Text Size")}
              </label>
              <div className="grid grid-cols-3 gap-1">
                {fontSizes.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => handleFontChange(f.value)}
                    className={`py-2 text-xs rounded-lg transition cursor-pointer ${
                      fontSize === f.value
                        ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                        : "bg-muted hover:bg-muted/80 text-foreground"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Storage & Clear Cache */}
            <div className="pt-2 border-t border-border">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {t("storage_cache", "Storage & Cache")}
                </label>
                {cacheMessage && (
                  <span className="text-[11px] text-primary font-medium animate-in fade-in">
                    {cacheMessage}
                  </span>
                )}
              </div>

              {/* Storage Usage Indicator */}
              <div className="mb-2">
                <div className="flex items-center justify-between text-[10px] mb-1">
                  <span className="text-muted-foreground">
                    {t("storage_usage", "LocalStorage Usage")}:{" "}
                    {(storageUsage.used / 1024).toFixed(1)} KB /{" "}
                    {(storageUsage.available / 1024).toFixed(1)} KB
                  </span>
                  <span
                    className={`font-medium ${storageUsage.percentage >= 85 ? "text-red-400" : storageUsage.percentage >= 60 ? "text-amber-400" : "text-emerald-400"}`}
                  >
                    {storageUsage.percentage}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      storageUsage.percentage >= 85
                        ? "bg-red-500"
                        : storageUsage.percentage >= 60
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                    }`}
                    style={{ width: `${Math.min(storageUsage.percentage, 100)}%` }}
                  />
                </div>
                {storageUsage.percentage >= 85 && (
                  <p className="text-[10px] text-red-400 mt-1">
                    {t("storage_warning", "Storage nearly full. Consider clearing cache.")}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleClearCache}
                disabled={clearingCache}
                className="w-full py-2 px-3 text-xs font-medium rounded-lg bg-muted hover:bg-muted/80 active:scale-98 transition flex items-center justify-center gap-2 cursor-pointer border border-border"
              >
                <span>🧹</span>
                <span>
                  {clearingCache
                    ? t("clearing_cache", "Clearing...")
                    : t("clear_cache_btn", "Clear Offline Cache")}
                </span>
              </button>
              <p className="text-[10px] text-muted-foreground mt-1">
                {t(
                  "clear_cache_note",
                  "Frees cached wallpapers and maps while preserving your preferences.",
                )}
              </p>
            </div>

            {/* Footer Actions */}
            <div className="border-t border-border pt-3 flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-3">
                <Link
                  to="/gallery"
                  onClick={() => setOpen(false)}
                  className="hover:text-foreground underline underline-offset-2 font-medium"
                >
                  🎨 {t("art_gallery", "Art Gallery")}
                </Link>
                <Link
                  to="/privacy"
                  onClick={() => setOpen(false)}
                  className="hover:text-foreground underline underline-offset-2"
                >
                  {t("privacy_policy", "Privacy")}
                </Link>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-muted hover:bg-muted/80 text-foreground font-medium transition cursor-pointer"
              >
                {t("close", "Close")}
              </button>
            </div>
          </div>
        )}
      </div>

      {paymentTierId && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <PaymentModalLazy tierId={paymentTierId} onClose={() => setPaymentTierId(null)} />
        </Suspense>
      )}
    </>
  );
}

export default AppMenu;
