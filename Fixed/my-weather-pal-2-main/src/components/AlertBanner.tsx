// src/components/AlertBanner.tsx
//
// B3 (2026-12-12): two fixes in this one component.
//
// 1. TIMING. A banner used to print what was detected and what to do, never
//    when. `item.timing` (see lib/hazardTiming.ts) now renders as its own line:
//    a forecast window for thunderstorm / rain / heat / cold, or "Now" for wind
//    and air, which have no forward data in this payload. The line is digits,
//    an arrow, and either the `now` or `today` locale key — deliberately, so a
//    safety-critical timestamp is translatable without inventing English-only
//    wording.
//
// 2. THE RE-TRANSLATION GUARD WAS COMPUTED BUT NEVER USED. Lines 15-17 built
//    `title`, `description` and `advice` from the *Text fields that
//    resolveOfficialAlertCopy() puts the authority's own bulletin text into —
//    and the JSX below ignored all three, calling t(item.titleKey) /
//    t(item.descKey) / t(item.adviceKey) directly. So a real Thai TMD warning
//    displayed the generic English strings "Emergency weather bulletin issued by
//    regional meteorological authorities" instead of the actual headline the
//    TMD issued, in every language. The guard was decoration. All three
//    resolved values are rendered now.
//
// Severity is now labelled, not just coloured: the chip says ALERT or ADVISORY
// using the existing `alert_hazard` / `alert_advisory` keys (present in all 14
// locales) so the difference does not depend on reading red vs amber.

import React from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { AlertBannerProps, DetectedHazard } from "./WeatherAlertTypes";
import type { HazardTiming } from "@/lib/hazardTiming";
import { cn } from "@/lib/utils";

/**
 * The when-line.
 *
 * It renders clock digits, an arrow, an up/down glyph and — the only words in
 * it — either the `today` or the `now` key. Both exist in all 14 locales
 * (verified against src/locales/*.ts). No new English-only wording is invented
 * here, because an invented label in a safety banner is untranslated in 13 of
 * the 14 languages the app ships. ▲ is the day's forecast high (heat), ▼ the
 * forecast low (cold); DailyForecast already uses bare ° numbers the same way.
 */
function TimingLine({
  timing,
  t,
}: {
  timing: HazardTiming | undefined;
  // i18next's own type, not a hand-written `(key: string) => string`. i18next's t()
  // takes an optional default value, so this prop's narrower signature made the real
  // calls below — `t("today", "Today")` — arity errors. Measured 2026-12-12: they
  // were 2 of the 4 errors that made `tsc --noEmit`, and therefore CI's typecheck
  // stage, fail. The defaults are kept on purpose: a missing key then renders
  // readable English instead of the raw identifier.
  t: TFunction;
}) {
  if (!timing) return null;

  let content: React.ReactNode;
  if (timing.windowFrom) {
    const range =
      timing.windowTo && timing.windowTo !== timing.windowFrom
        ? `${timing.windowFrom} → ${timing.windowTo}`
        : timing.windowFrom;
    content = <span>{range}</span>;
  } else if (timing.forecastExtreme) {
    content = (
      <>
        <span>{t("today", "Today")}</span>
        <span aria-hidden="true">{timing.forecastExtremeKind === "low" ? "▼" : "▲"}</span>
        <span>{timing.forecastExtreme}</span>
      </>
    );
  } else {
    content = <span>{t("now", "Now")}</span>;
  }

  return (
    <p className="text-[10px] font-bold tracking-wide mt-1 flex items-center gap-1 text-white/95">
      <span aria-hidden="true">🕐</span>
      {content}
    </p>
  );
}

/**
 * The safety line. `advice` is the resolved text: the authority's own instruction
 * for an official bulletin, otherwise the translated hazard advice. Rendered as
 * a labelled block rather than an italic afterthought.
 */
function SafetyLine({ advice }: { advice: string }) {
  return (
    <div className="mt-2 rounded-xl bg-black/25 border border-white/15 px-2.5 py-1.5">
      <p className="text-[11px] leading-relaxed text-white/95">
        <span aria-hidden="true">💡 </span>
        {advice}
      </p>
    </div>
  );
}

export function AlertBanner({ item, onDismiss, onOpenDetail, onOpenSettings }: AlertBannerProps) {
  const { t } = useTranslation();
  const isDanger = item.severity === "danger";
  const bannerId = `alert-banner-${item.id}`;

  // For alerts sourced from an external feed the *Text fields hold copy that
  // already came from the alerting authority in the reader's language. Running
  // those through t() is the re-translation bug this guards against, so prefer
  // explicit text and only translate the verified locale keys.
  const title = item.titleText ?? t(item.titleKey);
  const description = item.descText ?? t(item.descKey);
  const advice = item.adviceText ?? t(item.adviceKey);

  const severityLabel = isDanger ? t("alert_hazard", "ALERT") : t("alert_advisory", "ADVISORY");

  return (
    <div
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
      id={bannerId}
      onClick={onOpenDetail}
      className={cn(
        "relative overflow-hidden rounded-2xl p-3.5 border transition cursor-pointer shadow-lg backdrop-blur-md",
        isDanger
          ? "bg-red-500/25 border-red-400/40 text-red-100 hover:bg-red-500/35"
          : "bg-amber-500/25 border-amber-400/40 text-amber-100 hover:bg-amber-500/35",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="text-2xl drop-shadow-sm select-none" aria-hidden="true">
            {item.icon}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-md text-[9px] font-extrabold tracking-widest text-white",
                  isDanger ? "bg-red-600/80" : "bg-amber-600/80",
                )}
              >
                {severityLabel}
              </span>
              <h4 className="font-extrabold text-xs sm:text-sm text-white drop-shadow-xs">
                {title}
              </h4>
              {item.metricValue && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/20 font-bold text-white">
                  {item.metricValue}
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-white/90 mt-0.5 leading-relaxed">
              {description}
            </p>
            <TimingLine timing={item.timing} t={t} />
          </div>
        </div>

        {/* Action Buttons: Settings & Dismiss */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            className="p-1 rounded-lg bg-white/10 hover:bg-white/25 text-white/80 text-xs transition cursor-pointer"
            aria-label={t("watcher_settings", "Watcher settings")}
            aria-describedby={bannerId}
          >
            <span aria-hidden="true">⚙️</span>
            <span className="sr-only">{t("watcher_settings", "Watcher settings")}</span>
          </button>
          <button
            type="button"
            onClick={(e) => onDismiss(item.id, e)}
            className="p-1 rounded-lg bg-white/10 hover:bg-white/25 text-white/80 text-xs transition cursor-pointer"
            aria-label={t("dismiss_alert", "Dismiss alert")}
            aria-describedby={bannerId}
          >
            <span aria-hidden="true">✕</span>
            <span className="sr-only">{t("dismiss_alert", "Dismiss alert")}</span>
          </button>
        </div>
      </div>

      <SafetyLine advice={advice} />
    </div>
  );
}

export default AlertBanner;

/** Exported so the summary header can reuse the same severity wording. */
export type { DetectedHazard };
