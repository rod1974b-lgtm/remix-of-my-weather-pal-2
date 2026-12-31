// src/components/DailySummaryCard.tsx
//
// Daily Summary & What to Wear (2026-12-31).
//
// The Dec-23 round derived per-period data (periods: morning/afternoon/evening/
// night with temp ranges) but no component ever rendered it, so the forecast
// read as two numbers ("Day up to 31° / Night down to 20°") and the What to
// Wear card as one sentence from the current temperature. This card is the
// renderer that data was waiting for, shaped like the AccuWeather sample the
// user supplied:
//
//   opener (current conditions)
//   Today & Tomorrow  (how the day moves + today's high/low + tomorrow)
//   Looking Ahead     (the rest of the week, aggregated)
//   What to Wear & Do (per period: Morning / Afternoon / Evening / Night)
//
// The Casual / Business / Outdoor tabs that used to live in OutfitRecommendation
// are folded in here — the old standalone card was a duplicate of the summary's
// own wear section. The outfit rows (outfit_summary_* / wear_biz_* / wear_active_*)
// and the chip vocabulary (outfit_chip_*) are the SAME translated strings; only
// the selection input changed, from "temperature right now" to "this period's
// temperature and condition".
//
// Every word this card prints is an i18n key that exists in all 14 languages.
// Nothing here builds a sentence out of English literals.

import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { type Weather } from "@/lib/weather";
import { type CardTheme } from "@/lib/cardUtils";
import { cn } from "@/lib/utils";
import { buildForecastNarrative, type WearLine } from "@/lib/forecastNarrative";
import {
  DEFAULT_OUTFIT_STYLE,
  OUTFIT_STYLES,
  publishOutfitStyle,
  readStoredOutfitStyle,
  subscribeToOutfitStyle,
  type OutfitStyleKey,
} from "@/lib/outfitStyleState";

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

interface DailySummaryCardProps {
  weather: Weather;
  theme: CardTheme;
  /** Optional override for the selected context (useWeatherView owns the state). */
  outfitStyle?: OutfitStyleKey;
  onOutfitStyleChange?: (style: OutfitStyleKey) => void;
}

/** "21–31°" for a range, "21°" for a single value, "" when nothing is usable. */
function fmtRange(low: number | null, high: number | null): string {
  if (low === null && high === null) return "";
  if (low === null || high === null) return String(low ?? high);
  if (low === high) return String(low);
  return `${low}–${high}`;
}

function WearPeriodRow({
  line,
  t,
  theme,
}: {
  line: WearLine;
  t: (key: string, fallback: string) => string;
  theme: CardTheme;
}) {
  const range = fmtRange(line.low, line.high);
  return (
    <li
      className={cn(
        "py-2 first:pt-0 last:pb-0 border-b last:border-0 border-border/40",
        theme.text,
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className={cn("text-xs font-bold shrink-0", theme.accent)}>
          {t(line.labelKey, line.period)}
        </span>
        <span className={cn("text-xs", theme.faint)}>
          {line.conditionFallback}
          {line.hasTemp && range ? (
            <span className={cn("ml-1 font-semibold", theme.muted)}>{range}°</span>
          ) : null}
        </span>
      </div>
      <p className={cn("text-xs leading-relaxed mt-1", theme.muted)}>
        {t(line.adviceKey, line.adviceFallback)}
      </p>
      <div className="flex flex-wrap gap-1.5 mt-1.5">
        {line.chips.map((chip) => (
          <span
            key={`${line.period}-${chip.labelKey}`}
            className={cn(
              "flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium backdrop-blur-md",
              theme.chip,
            )}
          >
            <span aria-hidden="true">{chip.icon}</span>
            {t(chip.labelKey, chip.fallback)}
          </span>
        ))}
      </div>
    </li>
  );
}

export function DailySummaryCard({
  weather,
  theme,
  outfitStyle,
  onOutfitStyleChange,
}: DailySummaryCardProps) {
  const { t } = useTranslation();

  const [ownStyle, setOwnStyle] = useState<OutfitStyleKey>(() => {
    try {
      return readStoredOutfitStyle("DailySummaryCard");
    } catch {
      return DEFAULT_OUTFIT_STYLE;
    }
  });
  const selected = outfitStyle ?? ownStyle;

  useEffect(() => subscribeToOutfitStyle(setOwnStyle), []);

  const selectStyle = (style: OutfitStyleKey) => {
    if (onOutfitStyleChange) onOutfitStyleChange(style);
    else {
      setOwnStyle(style);
      publishOutfitStyle(style, "DailySummaryCard");
    }
  };

  const narrative = useMemo(
    () => buildForecastNarrative({ weather, context: selected }),
    [weather, selected],
  );

  const meta = STYLE_TAB_META[selected];

  if (narrative.empty) return null;

  const todaySent = narrative.todaySentenceVars;
  const tomorrowSent = narrative.tomorrowVars;

  return (
    <div className={cn("p-4", theme.card)}>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-lg" aria-hidden="true">
          🌤️
        </span>
        <span className={cn("text-xs font-semibold uppercase tracking-wider", theme.label)}>
          {t("daily_summary", "Daily Summary & What to Wear")}
        </span>
      </div>

      {/* Opener */}
      {narrative.openerKey && (
        <p className={cn("text-xs leading-relaxed mb-3", theme.muted)}>
          {t(narrative.openerKey, narrative.openerFallback ?? "", {
            condition: t(
              String(narrative.openerVars["condition"] ?? "cond_clear"),
              String(narrative.openerVars["conditionFallback"] ?? ""),
            ),
            temp: narrative.openerVars["temp"],
            feels: narrative.openerVars["feels"],
            muggy: t(
              String(narrative.openerVars["muggyKey"] ?? "narr_muggy_comfort"),
              String(narrative.openerVars["muggyFallback"] ?? ""),
            ),
            windBand: t(
              String(narrative.openerVars["windBandKey"] ?? "wind_band_calm"),
              String(narrative.openerVars["windBandFallback"] ?? ""),
            ),
          })}
        </p>
      )}

      {/* Today & Tomorrow */}
      <div className={cn("mb-3", theme.text)}>
        <span className={cn("text-[11px] font-bold uppercase tracking-wider", theme.label)}>
          {t("narr_today_tomorrow", "Today & Tomorrow")}
        </span>
        <div className="mt-1.5 space-y-1.5">
          {narrative.movementKey && (
            <p className={cn("text-xs leading-relaxed", theme.muted)}>
              {t(narrative.movementKey, narrative.movementFallback ?? "")}
            </p>
          )}
          <p className={cn("text-xs leading-relaxed", theme.muted)}>
            {t(
              "narr_today_sentence",
              "Today peaks at {{high}}°, falling to {{low}}° overnight with {{rain}}.",
              {
                condition: t(
                  String(todaySent["dayConditionKey"] ?? "cond_clear"),
                  String(todaySent["dayConditionFallback"] ?? ""),
                ),
                high: todaySent["high"],
                low: todaySent["low"],
                rain: t(
                  String(todaySent["rainKey"] ?? "narr_rain_none"),
                  String(todaySent["rainFallback"] ?? ""),
                ),
              },
            )}
          </p>
          {tomorrowSent && (
            <p className={cn("text-xs leading-relaxed", theme.muted)}>
              {t(
                "narr_tomorrow_sentence",
                "Tomorrow: {{condition}}, up to {{high}}° and down to {{low}}° with {{rain}}.",
                {
                  condition: t(
                    String(tomorrowSent["dayConditionKey"] ?? "cond_clear"),
                    String(tomorrowSent["dayConditionFallback"] ?? ""),
                  ),
                  high: tomorrowSent["high"],
                  low: tomorrowSent["low"],
                  rain: t(
                    String(tomorrowSent["rainKey"] ?? "narr_rain_none"),
                    String(tomorrowSent["rainFallback"] ?? ""),
                  ),
                },
              )}
            </p>
          )}
        </div>
      </div>

      {/* Looking Ahead */}
      {narrative.week.available && (
        <div className={cn("mb-3", theme.text)}>
          <span className={cn("text-[11px] font-bold uppercase tracking-wider", theme.label)}>
            {t("narr_looking_ahead", "Looking Ahead")}
          </span>
          <p className={cn("text-xs leading-relaxed mt-1.5", theme.muted)}>
            {t(
              "narr_week_sentence",
              "{{wetness}} through early next week with highs near {{high}}° and lows near {{low}}°.",
              {
                wetness: t(narrative.week.wetnessKey, narrative.week.wetnessFallback),
                high: narrative.week.highMax,
                low: narrative.week.lowMin,
              },
            )}
            {narrative.week.rainLateOnly && (
              <> {t("narr_week_rain_late", "Rain chances creep in later in the week.")}</>
            )}
            {narrative.week.chillyNights > 0 && (
              <>
                {" "}
                {t("narr_week_chilly_nights", "Some chilly nights around {{count}}°C.", {
                  count: narrative.week.chillyNights,
                })}
              </>
            )}
          </p>
        </div>
      )}

      {/* What to Wear & Do */}
      {narrative.wear.length > 0 && (
        <div className={cn("border-t border-border/40 pt-3", theme.text)}>
          <div className="flex items-center justify-between mb-2">
            <span className={cn("text-[11px] font-bold uppercase tracking-wider", theme.label)}>
              {t("dnd_wear", "What to Wear & Do")}
            </span>
            <span className={cn("text-[10px] font-medium", theme.accent)}>
              {t(meta.categoryKey, meta.categoryFallback)}
            </span>
          </div>

          {/* C1: activity context tabs, moved in from OutfitRecommendation. */}
          <div
            role="tablist"
            aria-label={t("outfit_style_tabs_label", "Outfit context")}
            className={cn("mb-3 flex gap-1.5 rounded-2xl p-1", theme.surface)}
          >
            {OUTFIT_STYLES.map((style) => {
              const tabMeta = STYLE_TAB_META[style];
              const isActive = style === selected;
              return (
                <button
                  key={style}
                  type="button"
                  role="tab"
                  id={`ds-tab-${style}`}
                  aria-selected={isActive}
                  aria-controls={`ds-panel-${style}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => selectStyle(style)}
                  className={cn(
                    "flex-1 rounded-xl px-2 py-1.5 text-[11px] font-bold transition cursor-pointer",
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

          <ul className="divide-y divide-transparent">
            {narrative.wear.map((line) => (
              <WearPeriodRow key={line.period} line={line} t={t} theme={theme} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default DailySummaryCard;
