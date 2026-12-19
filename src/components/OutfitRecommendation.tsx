// src/components/OutfitRecommendation.tsx
//
// C1 (2026-12-12): "What to Wear Today" now has three activity contexts —
// Casual, Business, Outdoor — on top of the weather condition it already read.
//
// WHY THIS WAS NOT THERE BEFORE
//   The card had one recommendation per weather condition, so a 33 °C day told the
//   office worker the same thing it told the runner: "Cotton T-Shirt, Shorts,
//   Summer Dress". The translations for the other two contexts already existed —
//   `wear_cat_business`, `wear_biz_cold`, `outfit_outdoor_mild`, `tab_business`
//   and so on, all 14 languages, shipped in src/lib/i18n.ts — but nothing ever
//   asked for them. Verified by executing the compiled i18n module: 40 of those
//   keys had no consumer anywhere in src/.
//
// HOW THE ROWS ARE CHOSEN
//   Row = (weather condition) × (context). Casual rows are exactly what the card
//   showed before, so the default selection changes nothing for anyone. Business
//   and Outdoor rows read the `wear_biz_*` / `outfit_biz_*` / `wear_sport_*` /
//   `outfit_outdoor_*` keys that are already translated in all 14 languages, and
//   every chip is one of the 53 `outfit_chip_*` keys already in the dictionaries
//   (measured: 53 keys, present in 14/14 languages). No new strings, so this
//   cannot add untranslated English to a Thai or Arabic screen.
//
//   "Sport" is the tab id because the checklist asked for Sport; the visible label
//   is `tab_outdoor` ("Outdoor" / "กลางแจ้ง" / "Aire libre"), which is the label
//   the dictionaries actually carry for that context.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { CardTheme } from "@/lib/cardUtils";
import { cn } from "@/lib/utils";
import {
  DEFAULT_OUTFIT_STYLE,
  OUTFIT_STYLES,
  publishOutfitStyle,
  readStoredOutfitStyle,
  subscribeToOutfitStyle,
  type OutfitStyleKey,
} from "@/lib/outfitStyleState";

// Condition logic, the chip vocabulary and the outfit table moved to
// src/lib/outfitData.ts on 2026-12-18 (react-refresh: a component file
// should export components only). Import them from there.
import { computeOutfitRecommendation } from "@/lib/outfitData";

/** Tab labels: the three keys the dictionaries already ship for these contexts. */
const STYLE_TAB_META: Record<
  OutfitStyleKey,
  { labelKey: string; labelFallback: string; categoryKey: string; categoryFallback: string }
> = {
  casual: {
    labelKey: "tab_casual",
    labelFallback: "Casual",
    categoryKey: "wear_cat_casual",
    categoryFallback: "Daily Casual",
  },
  business: {
    labelKey: "tab_business",
    labelFallback: "Business",
    categoryKey: "wear_cat_business",
    categoryFallback: "Work & Formal",
  },
  sport: {
    labelKey: "tab_outdoor",
    labelFallback: "Outdoor",
    categoryKey: "wear_cat_sports",
    categoryFallback: "Sports & Outdoor",
  },
};

interface OutfitRecommendationProps {
  tempC: number;
  weatherCode: number;
  isRaining: boolean;
  /**
   * km/h. Required: this is the value that decides whether the day is windy,
   * replacing the old "cloudy means windy" proxy. Callers must convert an
   * imperial mph reading to km/h first (WeatherView already does this for the
   * activity planner) so the threshold is unit-independent.
   */
  windKmh: number;
  /** B4: card theme from useWeatherView. */
  theme: CardTheme;
  /**
   * Optional override for the selected context. When provided, the card is fully
   * controlled by the caller (useWeatherView owns the state so other components
   * can preselect a context). When omitted the card owns its own persisted state.
   */
  outfitStyle?: OutfitStyleKey;
  onOutfitStyleChange?: (style: OutfitStyleKey) => void;
}

export function OutfitRecommendation({
  tempC,
  weatherCode,
  isRaining,
  windKmh,
  theme,
  outfitStyle,
  onOutfitStyleChange,
}: OutfitRecommendationProps) {
  const { t } = useTranslation();

  // Controlled when the caller passes a value, otherwise self-managed and persisted.
  const [ownStyle, setOwnStyle] = useState<OutfitStyleKey>(() => {
    try {
      return readStoredOutfitStyle("OutfitRecommendation");
    } catch {
      return DEFAULT_OUTFIT_STYLE;
    }
  });
  const selected = outfitStyle ?? ownStyle;

  // Keep in step with changes made from outside this component.
  useEffect(() => subscribeToOutfitStyle(setOwnStyle), []);

  const outfit = useMemo(
    () => computeOutfitRecommendation(weatherCode, isRaining, tempC, windKmh),
    [weatherCode, isRaining, tempC, windKmh],
  );
  const row = outfit.rows[selected] ?? outfit.rows[DEFAULT_OUTFIT_STYLE];
  const meta = STYLE_TAB_META[selected];

  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const selectStyle = (style: OutfitStyleKey) => {
    if (onOutfitStyleChange) onOutfitStyleChange(style);
    else {
      setOwnStyle(style);
      publishOutfitStyle(style, "OutfitRecommendation");
    }
  };

  // Roving tabindex: one tab stop for the group, arrows move the selection.
  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const order = OUTFIT_STYLES;
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (index + 1) % order.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + order.length) % order.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = order.length - 1;
    if (next === null) return;
    e.preventDefault();
    // noUncheckedIndexedAccess: indexing a readonly tuple yields T | undefined even
    // though next is always in range, so narrow explicitly rather than sprinkle !.
    const style = order[next];
    if (!style) return;
    selectStyle(style);
    tabRefs.current[style]?.focus();
  };

  return (
    <div className={cn("p-4", theme.card)}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-lg" aria-hidden="true">
            👔
          </span>
          <span className={cn("text-xs font-semibold uppercase tracking-wider", theme.label)}>
            {t("what_to_wear", "What to Wear")}
          </span>
        </div>
        {/* The context name, not the weather word — this is what the tabs select. */}
        <span className={cn("text-[11px] font-medium", theme.accent)}>
          {t(meta.categoryKey, meta.categoryFallback)}
        </span>
      </div>

      {/* C1: activity context tabs. */}
      <div
        role="tablist"
        aria-label={t("outfit_style_tabs_label", "Outfit context")}
        className={cn("mb-3 flex gap-1.5 rounded-2xl p-1", theme.surface)}
      >
        {OUTFIT_STYLES.map((style, i) => {
          const tabMeta = STYLE_TAB_META[style];
          const isActive = style === selected;
          return (
            <button
              key={style}
              ref={(el) => {
                tabRefs.current[style] = el;
              }}
              type="button"
              role="tab"
              id={`outfit-tab-${style}`}
              aria-selected={isActive}
              aria-controls={`outfit-panel-${style}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => selectStyle(style)}
              onKeyDown={(e) => handleTabKeyDown(e, i)}
              className={cn(
                "flex-1 rounded-xl px-2.5 py-2 text-[11px] font-bold transition cursor-pointer",
                isActive
                  ? cn(theme.chip, "shadow-sm")
                  : cn(theme.surface, theme.muted, theme.rowHover, "border border-transparent"),
              )}
            >
              {t(tabMeta.labelKey, tabMeta.labelFallback)}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`outfit-panel-${selected}`}
        aria-labelledby={`outfit-tab-${selected}`}
        aria-live="polite"
      >
        <p className={cn("text-xs mb-3 leading-relaxed", theme.muted)}>
          {t(row.summaryKey, row.summaryFallback)}
        </p>
        <div className="flex flex-wrap gap-2">
          {row.chips.map((chip) => (
            <div
              key={`${selected}-${chip.labelKey}`}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs backdrop-blur-md",
                theme.chip,
              )}
            >
              <span aria-hidden="true">{chip.icon}</span>
              <span className="font-medium">{t(chip.labelKey, chip.fallback)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default OutfitRecommendation;
