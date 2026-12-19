// src/components/AppMenu.tsx
import { useState, useRef, useEffect, useCallback } from "react";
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
import { PaymentModal } from "./PaymentModal";
import { clearIndexedDBExceptEssential } from "@/lib/storage";
import { clearWallpaperStore } from "@/lib/wallpaperStorage";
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

export function AppMenu({ unit, onUnitChange, onToggleUnit }: AppMenuProps) {
  const { t } = useTranslation();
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
          onClick={() => setOpen((prev) => !prev)}
          className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 backdrop-blur-md border border-white/20 shadow-md text-white transition-all cursor-pointer"
          aria-label={t("menu", "Menu")}
          aria-expanded={open}
        >
          <span className="text-lg">⚙️</span>
        </button>

        {open && (
          <div className="absolute right-0 top-12 w-80 max-h-[85vh] overflow-y-auto rounded-2xl bg-card/95 backdrop-blur-xl border border-border p-4 shadow-2xl space-y-4 text-card-foreground animate-in fade-in zoom-in-95 duration-150">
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
        <PaymentModal tierId={paymentTierId} onClose={() => setPaymentTierId(null)} />
      )}
    </>
  );
}

export default AppMenu;
