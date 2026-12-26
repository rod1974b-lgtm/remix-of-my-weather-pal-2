// src/components/ForecastDetailModal.tsx
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap";
import { WeatherIcon } from "@/lib/weatherIcons";
import { type Weather, type WeatherUnit, describe } from "@/lib/weather";
import { computeOutfitRecommendation } from "@/lib/outfitData";

export interface HourlyDetailItem {
  time: string;
  temp: number;
  feels?: number | undefined;
  code: number;
  pop: number;
  is_day?: number | null | undefined;
  windSpeed?: number | undefined;
  windDir?: number | undefined;
  humidity?: number | undefined;
  uv?: number | undefined;
}

export interface DailyPeriodDetail {
  code?: number;
  /** Period's coolest hour (active unit). Absent when no hour had a temp. */
  tempLow?: number;
  /** Period's warmest hour (active unit). Absent when no hour had a temp. */
  tempHigh?: number;
  /** Period rain total in the active unit (mm / inches). 0 = dry. */
  rain: number;
}

export interface DailyDetailItem {
  date: string;
  max: number;
  min: number;
  code: number;
  pop: number;
  sunrise?: string | undefined;
  sunset?: string | undefined;
  uvMax?: number | undefined;
  /** Daily rain total in the active unit (mm / inches). Absent when dry. */
  rainSum?: number | undefined;
  windMax?: number | undefined;
  /** Representative daytime WMO code; absent when the hourly data had no day hour. */
  codeDay?: number | undefined;
  /** Representative night WMO code; absent when the hourly data had no night hour. */
  codeNight?: number | undefined;
  /**
   * Per-period summaries (morning / afternoon / evening / night), derived from
   * the hourly series in lib/weather.ts (2026-12-23). Absent in forecasts
   * cached before that date, and per-period when the window had no hour in
   * that period — the renderer falls back to the day's `code`/`max`/`min`.
   */
  periods?: {
    morning?: DailyPeriodDetail | undefined;
    afternoon?: DailyPeriodDetail | undefined;
    evening?: DailyPeriodDetail | undefined;
    night?: DailyPeriodDetail | undefined;
  };
}

export interface ForecastDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: "hourly" | "daily";
  weather?: Weather | null;
  initialIndex?: number;
  selectedIndex?: number;
  onSelectIndex?: (idx: number) => void;
  onTypeChange?: (nextType: "hourly" | "daily") => void;
  hourlyList?: HourlyDetailItem[];
  dailyList?: DailyDetailItem[];
  unit: WeatherUnit;
  getConditionLabel?: (code: number) => string;
  getDayLabel?: (dateStr: string, idx: number) => string;
}

export function ForecastDetailModal({
  isOpen,
  onClose,
  type,
  weather,
  initialIndex = 0,
  selectedIndex,
  onSelectIndex,
  onTypeChange,
  hourlyList: propHourlyList,
  dailyList: propDailyList,
  unit,
  getConditionLabel,
  getDayLabel,
}: ForecastDetailModalProps) {
  const { t, i18n } = useTranslation();
  const activeLang = i18n.language || "en";
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Internal index state if uncontrolled
  const [internalIndex, setInternalIndex] = useState(initialIndex);
  const activeIndex = selectedIndex !== undefined ? selectedIndex : internalIndex;

  const setActiveIndex = useCallback(
    (idx: number) => {
      setInternalIndex(idx);
      onSelectIndex?.(idx);
    },
    [onSelectIndex],
  );

  // Reset index when modal opens
  useEffect(() => {
    if (isOpen) {
      setInternalIndex(initialIndex);
    }
  }, [isOpen, initialIndex]);

  // Focus close button on open
  useEffect(() => {
    if (isOpen) {
      closeButtonRef.current?.focus({ preventScroll: true });
    }
  }, [isOpen]);

  // Lock body scroll while open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Normalize hourly items
  const resolvedHourlyList = useMemo<HourlyDetailItem[]>(() => {
    if (propHourlyList && propHourlyList.length > 0) return propHourlyList;
    if (weather?.hourly && weather.hourly.length > 0) {
      return weather.hourly.slice(0, 24).map((h) => ({
        time: h.time,
        temp: h.temp ?? 0,
        code: h.code,
        pop: h.pop ?? h.precipProb ?? 0,
        is_day: h.is_day,
      }));
    }
    return [];
  }, [propHourlyList, weather]);

  // Normalize daily items with exactOptionalPropertyTypes compliance
  const resolvedDailyList = useMemo<DailyDetailItem[]>(() => {
    if (propDailyList && propDailyList.length > 0) return propDailyList;
    if (weather?.daily && weather.daily.length > 0) {
      return weather.daily.slice(0, 7).map((d) => {
        const extra = d as unknown as Partial<DailyDetailItem>;
        const item: DailyDetailItem = {
          date: d.date,
          max: d.max ?? 0,
          min: d.min ?? 0,
          code: d.code,
          pop: d.pop ?? d.precipProbMax ?? 0,
          sunrise: d.sunrise,
          sunset: d.sunset,
        };
        if (typeof extra.uvMax === "number") item.uvMax = extra.uvMax;
        if (typeof extra.rainSum === "number") item.rainSum = extra.rainSum;
        if (typeof extra.windMax === "number") item.windMax = extra.windMax;
        if (typeof extra.codeDay === "number") item.codeDay = extra.codeDay;
        if (typeof extra.codeNight === "number") item.codeNight = extra.codeNight;
        // Per-period summaries: pass through only periods whose numbers are
        // actually numbers, so a stale/half-shaped cache never prints NaN.
        // Per-period summaries: pass through only periods whose numbers are
        // actually numbers, so a stale/half-shaped cache never prints NaN.
        // A valid period has `rain` as a number; `code`/`tempLow`/`tempHigh`
        // each either a number or absent (never null - exactOptionalPropertyTypes).
        const periodsRaw = extra.periods;
        if (periodsRaw && typeof periodsRaw === "object") {
          const cleaned: NonNullable<DailyDetailItem["periods"]> = {};
          for (const key of ["morning", "afternoon", "evening", "night"] as const) {
            const p = (periodsRaw as Record<string, unknown>)[key];
            if (!p || typeof p !== "object") continue;
            const per = p as Record<string, unknown>;
            if (
              typeof per["rain"] !== "number" ||
              !(
                (per["code"] === undefined || typeof per["code"] === "number") &&
                (per["tempLow"] === undefined || typeof per["tempLow"] === "number") &&
                (per["tempHigh"] === undefined || typeof per["tempHigh"] === "number")
              )
            ) {
              continue;
            }
            const entry: DailyPeriodDetail = { rain: per["rain"] as number };
            if (typeof per["code"] === "number") entry.code = per["code"];
            if (typeof per["tempLow"] === "number") entry.tempLow = per["tempLow"];
            if (typeof per["tempHigh"] === "number") entry.tempHigh = per["tempHigh"];
            cleaned[key] = entry;
          }
          if (Object.keys(cleaned).length > 0) item.periods = cleaned;
        }
        return item;
      });
    }
    return [];
  }, [propDailyList, weather]);

  const isHourly = type === "hourly";
  const totalItems = isHourly ? resolvedHourlyList.length : resolvedDailyList.length;

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft") {
        setActiveIndex(Math.max(0, activeIndex - 1));
      } else if (e.key === "ArrowRight") {
        setActiveIndex(Math.min(totalItems - 1, activeIndex + 1));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, activeIndex, totalItems, onClose, setActiveIndex]);

  if (!isOpen || totalItems === 0) return null;

  const currentHourly = isHourly ? resolvedHourlyList[activeIndex] : null;
  const currentDaily = !isHourly ? resolvedDailyList[activeIndex] : null;

  const activeCode = isHourly ? (currentHourly?.code ?? 0) : (currentDaily?.code ?? 0);
  const conditionText = getConditionLabel
    ? getConditionLabel(activeCode)
    : describe(activeCode, t).label;

  // Time & date formatting bound to active app language
  const titleTime = isHourly
    ? (() => {
        if (!currentHourly) return "";
        try {
          const date = new Date(currentHourly.time);
          return date.toLocaleTimeString(activeLang, { hour: "numeric", minute: "2-digit" });
        } catch {
          return currentHourly.time;
        }
      })()
    : (() => {
        if (!currentDaily) return "";
        if (getDayLabel) return getDayLabel(currentDaily.date, activeIndex);
        try {
          const date = new Date(currentDaily.date + "T12:00:00");
          return date.toLocaleDateString(activeLang, {
            weekday: "long",
            month: "short",
            day: "numeric",
          });
        } catch {
          return currentDaily.date;
        }
      })();

  const tempUnit = unit === "imperial" ? "°F" : "°C";
  // Rain totals arrive in the requested unit; a short number + unit reads better
  // than a bare value ("12mm rain expected", "0.4in rain expected"). Whole
  // numbers when >= 10, one decimal below, mirroring the 7-day card.
  const rainUnit = unit === "imperial" ? "in" : "mm";
  const fmtRainAmt = (v: number) =>
    v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <FocusTrap active={true} onDeactivate={onClose} initialFocusRef={closeButtonRef}>
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="forecast-detail-title"
          className="relative w-full max-w-md rounded-3xl bg-card border border-border/80 p-3.5 sm:p-6 shadow-2xl text-card-foreground space-y-3 sm:space-y-4 max-h-[95vh] sm:max-h-[92vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header & Mode Switcher */}
          <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-lg shrink-0" aria-hidden="true">
                📊
              </span>
              <div className="min-w-0">
                <h3
                  id="forecast-detail-title"
                  className="font-bold text-sm sm:text-base leading-tight truncate"
                >
                  {weather?.place?.name ?? t("forecast", "Forecast")}
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  {isHourly
                    ? t("hourly_forecast", "Hourly Breakdown")
                    : t("daily_forecast", "7-Day Outlook")}{" "}
                  • {activeIndex + 1} / {totalItems}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {onTypeChange && (
                <button
                  type="button"
                  onClick={() => onTypeChange(isHourly ? "daily" : "hourly")}
                  className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-muted hover:bg-muted/80 text-foreground transition"
                  aria-label={
                    isHourly ? t("tab_daily", "7-Day Outlook") : t("tab_hourly", "Hourly Forecast")
                  }
                >
                  {isHourly ? t("tab_daily", "7-Day") : t("tab_hourly", "Hourly")}
                </button>
              )}
              <button
                type="button"
                ref={closeButtonRef}
                onClick={onClose}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground text-sm transition"
                aria-label={t("close", "Close")}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>
          </div>

          {/* Hero Card */}
          <div className="p-3 sm:p-4 rounded-2xl bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border border-primary/20 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-xs font-bold text-primary tracking-wide uppercase">
                {titleTime}
              </span>
              <div className="text-2xl sm:text-3xl lg:text-4xl font-black mt-0.5 tracking-tight">
                {isHourly ? (
                  <span>
                    {Math.round(currentHourly?.temp ?? 0)}
                    {tempUnit}
                  </span>
                ) : (
                  <div className="flex items-baseline gap-1.5 sm:gap-2">
                    <span>
                      {Math.round(currentDaily?.max ?? 0)}
                      {tempUnit}
                    </span>
                    <span className="text-base sm:text-lg lg:text-xl font-semibold text-muted-foreground">
                      / {Math.round(currentDaily?.min ?? 0)}
                      {tempUnit}
                    </span>
                  </div>
                )}
              </div>
              <p className="text-xs sm:text-sm font-medium text-muted-foreground mt-0.5 truncate">
                {conditionText}
              </p>
            </div>

            <div className="w-12 h-12 sm:w-14 sm:h-14 lg:w-16 lg:h-16 shrink-0 flex items-center justify-center">
              <WeatherIcon
                code={activeCode}
                isDay={isHourly ? (currentHourly?.is_day ?? 1) : 1}
                className="w-full h-full object-contain"
              />
            </div>
          </div>

          {/* Day / Night summary (daily mode only). Reads the hourly `is_day`
              split that weather.ts derives into `codeDay` / `codeNight`. Either
              can be absent when the hourly window had no hours of that period,
              so each falls back to the day's overall `code` - never 0, which
              would print "Clear Sky" for a rainy night. `rainSum` is in the
              active unit and only shown when it is a positive amount. */}
          {!isHourly && currentDaily && (
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
              {(() => {
                const dayCode = currentDaily.codeDay ?? currentDaily.code;
                const nightCode = currentDaily.codeNight ?? currentDaily.code;
                const dayCond = getConditionLabel
                  ? getConditionLabel(dayCode)
                  : describe(dayCode, t).label;
                const nightCond = getConditionLabel
                  ? getConditionLabel(nightCode)
                  : describe(nightCode, t).label;
                const maxT = Math.round(currentDaily.max);
                const minT = Math.round(currentDaily.min);
                const rain =
                  typeof currentDaily.rainSum === "number" && currentDaily.rainSum > 0
                    ? currentDaily.rainSum
                    : null;
                return (
                  <>
                    <span className="font-semibold text-foreground">{t("dnd_day", "Day")}</span>{" "}
                    {dayCond}{" "}
                    {t("dnd_up_to", "up to {{temp}}°", { temp: maxT })}
                    {" · "}
                    <span className="font-semibold text-foreground">
                      {t("dnd_night", "Night")}
                    </span>{" "}
                    {nightCond}{" "}
                    {t("dnd_down_to", "down to {{temp}}°", { temp: minT })}
                    {rain !== null && (
                      <>
                        {" · "}
                        <span className="text-foreground">
                          {t("dnd_rain", "{{amount}} {{unit}} rain expected", {
                            amount: fmtRainAmt(rain),
                            unit: rainUnit,
                          })}
                        </span>
                      </>
                    )}
                  </>
                );
              })()}
            </p>
          )}

          {/* Per-period summaries (daily mode, 2026-12-23). Matches the user's
              AccuWeather sample: prose paragraph per period with condition,
              temperature, rain, and what-to-wear recommendations. */}
          {!isHourly &&
            currentDaily &&
            currentDaily.periods &&
            Object.keys(currentDaily.periods).length > 0 && (
              <div className="rounded-2xl border border-border/50 bg-muted/30 p-3 sm:p-4 space-y-2.5">
                <div className="pb-2 border-b border-border/50">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("daily_summary", "Daily Summary & What to Wear")}
                  </span>
                </div>
                <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
                  {(
                    Object.keys(currentDaily.periods) as Array<
                      "morning" | "afternoon" | "evening" | "night"
                    >
                  )
                    .filter((k) => currentDaily.periods?.[k])
                    .map((periodKey) => {
                      const p = currentDaily.periods![periodKey]!;
                      const pCode = p.code ?? currentDaily.code;
                      // Temperature range for display. Fall back to the day's
                      // overall figure when a period carried no temperatures.
                      const fallbackTemp =
                        periodKey === "morning" || periodKey === "afternoon"
                          ? currentDaily.max
                          : currentDaily.min;
                      const tLow = p.tempLow ?? fallbackTemp;
                      const tHigh = p.tempHigh ?? tLow;
                      const tempRange =
                        tLow === tHigh
                          ? `${Math.round(tLow)}`
                          : `${Math.round(tLow)}…${Math.round(tHigh)}`;
                      // Outfit recommendation keys on a representative °C value:
                      // the midpoint of the range (the "typical" period temp),
                      // converted when the app is in imperial units.
                      const pMidActive = (tLow + tHigh) / 2;
                      const pMidC = unit === "imperial" ? ((pMidActive - 32) * 5) / 9 : pMidActive;
                      const pCond = getConditionLabel
                        ? getConditionLabel(pCode)
                        : describe(pCode, t).label;
                      const pLabelKey =
                        periodKey === "morning"
                          ? "dnd_period_morning"
                          : periodKey === "afternoon"
                            ? "dnd_period_afternoon"
                            : periodKey === "evening"
                              ? "dnd_period_evening"
                              : "dnd_period_night";
                      const pLabelFallback =
                        periodKey === "morning"
                          ? "Morning"
                          : periodKey === "afternoon"
                            ? "Afternoon"
                            : periodKey === "evening"
                              ? "Evening"
                              : "Night";
                      const hasRain = p.rain > 0;
                      const outfit = computeOutfitRecommendation(pCode, hasRain, pMidC, 0);
                      const chipsText = outfit.rows.casual.chips
                        .map((c) => t(c.labelKey, c.fallback))
                        .join(", ");
                      return (
                        <div
                          key={periodKey}
                          className="border-b border-border/20 pb-2 last:border-b-0 last:pb-0"
                        >
                          <p>
                            <span className="font-semibold text-foreground capitalize">
                              {t(pLabelKey, pLabelFallback)}
                            </span>
                            {": "}
                            {pCond}, {tempRange}
                            {tempUnit}
                            {hasRain && ` · 💧 ${fmtRainAmt(p.rain)}${rainUnit}`}
                            {outfit.rows.casual.summaryKey &&
                              ` — ${t(outfit.rows.casual.summaryKey, outfit.rows.casual.summaryFallback)}`}
                          </p>
                          {chipsText && (
                            <p className="text-[11px] text-muted-foreground/80 mt-0.5">
                              <span className="font-medium text-foreground">
                                {t("dnd_wear", "What to wear")}:
                              </span>{" "}
                              {chipsText}
                            </p>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

          {/* Detailed Metrics Grid */}
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 text-xs sm:text-sm">
            {/* Rain / POP */}
            <div className="p-2.5 sm:p-3 rounded-xl bg-muted/40 border border-border/50 min-h-[44px]">
              <span className="text-muted-foreground flex items-center gap-1 font-medium text-[10px] sm:text-[11px]">
                💧 {t("rain_chance", "Precipitation")}
              </span>
              <p className="text-sm font-bold text-foreground mt-0.5">
                {isHourly ? (currentHourly?.pop ?? 0) : (currentDaily?.pop ?? 0)}%
              </p>
            </div>

            {/* Feels Like (Hourly only, when caller provides it) */}
            {isHourly && typeof currentHourly?.feels === "number" && (
              <div className="p-2.5 sm:p-3 rounded-xl bg-muted/40 border border-border/50 min-h-[44px]">
                <span className="text-muted-foreground flex items-center gap-1 font-medium text-[10px] sm:text-[11px]">
                  🌡 {t("feels_like", "Feels Like")}
                </span>
                <p className="text-sm font-bold text-foreground mt-0.5">
                  {Math.round(currentHourly.feels)}
                  {tempUnit}
                </p>
              </div>
            )}

            {/* Sunrise / Sunset (Daily only) */}
            {!isHourly && (
              <>
                <div className="p-2.5 sm:p-3 rounded-xl bg-muted/40 border border-border/50 min-h-[44px]">
                  <span className="text-muted-foreground flex items-center gap-1 font-medium text-[10px] sm:text-[11px]">
                    🌅 {t("sunrise", "Sunrise")}
                  </span>
                  <p className="text-sm font-bold text-foreground mt-0.5">
                    {currentDaily?.sunrise || "--:--"}
                  </p>
                </div>

                <div className="p-2.5 sm:p-3 rounded-xl bg-muted/40 border border-border/50 min-h-[44px]">
                  <span className="text-muted-foreground flex items-center gap-1 font-medium text-[10px] sm:text-[11px]">
                    🌇 {t("sunset", "Sunset")}
                  </span>
                  <p className="text-sm font-bold text-foreground mt-0.5">
                    {currentDaily?.sunset || "--:--"}
                  </p>
                </div>
              </>
            )}

            {/* Humidity if present */}
            {isHourly && typeof currentHourly?.humidity === "number" && (
              <div className="p-2.5 sm:p-3 rounded-xl bg-muted/40 border border-border/50 min-h-[44px]">
                <span className="text-muted-foreground flex items-center gap-1 font-medium text-[10px] sm:text-[11px]">
                  💦 {t("humidity", "Humidity")}
                </span>
                <p className="text-sm font-bold text-foreground mt-0.5">
                  {currentHourly.humidity}%
                </p>
              </div>
            )}

            {/* Wind if present */}
            {isHourly && typeof currentHourly?.windSpeed === "number" && (
              <div className="p-2.5 sm:p-3 rounded-xl bg-muted/40 border border-border/50 min-h-[44px]">
                <span className="text-muted-foreground flex items-center gap-1 font-medium text-[10px] sm:text-[11px]">
                  💨 {t("wind", "Wind")}
                </span>
                <p className="text-sm font-bold text-foreground mt-0.5">
                  {Math.round(currentHourly.windSpeed)} {unit === "imperial" ? "mph" : "km/h"}
                </p>
              </div>
            )}
          </div>

          {/* Stepper Navigation */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/50">
            <button
              type="button"
              disabled={activeIndex <= 0}
              onClick={() => setActiveIndex(activeIndex - 1)}
              className="flex-1 py-2.5 px-3 rounded-xl bg-muted hover:bg-muted/80 disabled:opacity-40 disabled:cursor-not-allowed font-semibold text-xs transition cursor-pointer min-h-[44px]"
            >
              ← {t("prev", "Previous")}
            </button>

            <span className="text-xs text-muted-foreground font-mono shrink-0 px-2">
              {activeIndex + 1} / {totalItems}
            </span>

            <button
              type="button"
              disabled={activeIndex >= totalItems - 1}
              onClick={() => setActiveIndex(activeIndex + 1)}
              className="flex-1 py-2.5 px-3 rounded-xl bg-muted hover:bg-muted/80 disabled:opacity-40 disabled:cursor-not-allowed font-semibold text-xs transition cursor-pointer min-h-[44px]"
            >
              {t("next", "Next")} →
            </button>
          </div>
        </div>
      </FocusTrap>
    </div>
  );
}
