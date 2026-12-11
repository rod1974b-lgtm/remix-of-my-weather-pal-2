import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
// src/components/ForecastDetailModal.tsx
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FocusTrap } from "./FocusTrap.mjs";
import { WeatherIcon } from "../lib/weatherIcons.mjs";
import { describe } from "../lib/weather.mjs";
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
}) {
  const { t, i18n } = useTranslation();
  const activeLang = i18n.language || "en";
  const closeButtonRef = useRef(null);
  // Internal index state if uncontrolled
  const [internalIndex, setInternalIndex] = useState(initialIndex);
  const activeIndex = selectedIndex !== undefined ? selectedIndex : internalIndex;
  const setActiveIndex = useCallback(
    (idx) => {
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
  const resolvedHourlyList = useMemo(() => {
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
  const resolvedDailyList = useMemo(() => {
    if (propDailyList && propDailyList.length > 0) return propDailyList;
    if (weather?.daily && weather.daily.length > 0) {
      return weather.daily.slice(0, 7).map((d) => {
        const extra = d;
        const item = {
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
    const handleKeyDown = (e) => {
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
  return _jsx("div", {
    className:
      "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200",
    onClick: onClose,
    children: _jsx(FocusTrap, {
      active: true,
      onDeactivate: onClose,
      initialFocusRef: closeButtonRef,
      children: _jsxs("div", {
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "forecast-detail-title",
        className:
          "relative w-full max-w-md rounded-3xl bg-card border border-border/80 p-5 sm:p-6 shadow-2xl text-card-foreground space-y-4 max-h-[92vh] overflow-y-auto",
        onClick: (e) => e.stopPropagation(),
        children: [
          _jsxs("div", {
            className: "flex items-center justify-between border-b border-border/50 pb-3",
            children: [
              _jsxs("div", {
                className: "flex items-center gap-2",
                children: [
                  _jsx("span", {
                    className: "text-lg",
                    "aria-hidden": "true",
                    children: "\uD83D\uDCCA",
                  }),
                  _jsxs("div", {
                    children: [
                      _jsx("h3", {
                        id: "forecast-detail-title",
                        className: "font-bold text-sm sm:text-base leading-tight",
                        children: weather?.place?.name ?? t("forecast", "Forecast"),
                      }),
                      _jsxs("p", {
                        className: "text-[11px] text-muted-foreground",
                        children: [
                          isHourly
                            ? t("hourly_forecast", "Hourly Breakdown")
                            : t("daily_forecast", "7-Day Outlook"),
                          " ",
                          "\u2022 ",
                          activeIndex + 1,
                          " / ",
                          totalItems,
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              _jsxs("div", {
                className: "flex items-center gap-1.5",
                children: [
                  onTypeChange &&
                    _jsx("button", {
                      type: "button",
                      onClick: () => onTypeChange(isHourly ? "daily" : "hourly"),
                      className:
                        "px-2.5 py-1 text-xs font-semibold rounded-lg bg-muted hover:bg-muted/80 text-foreground transition",
                      "aria-label": isHourly
                        ? t("tab_daily", "7-Day Outlook")
                        : t("tab_hourly", "Hourly Forecast"),
                      children: isHourly ? t("tab_daily", "7-Day") : t("tab_hourly", "Hourly"),
                    }),
                  _jsx("button", {
                    type: "button",
                    ref: closeButtonRef,
                    onClick: onClose,
                    className:
                      "w-8 h-8 rounded-full flex items-center justify-center hover:bg-muted text-muted-foreground hover:text-foreground text-sm transition",
                    "aria-label": t("close", "Close"),
                    children: _jsx("span", { "aria-hidden": "true", children: "\u2715" }),
                  }),
                ],
              }),
            ],
          }),
          _jsxs("div", {
            className:
              "p-4 rounded-2xl bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border border-primary/20 flex items-center justify-between",
            children: [
              _jsxs("div", {
                children: [
                  _jsx("span", {
                    className: "text-xs font-bold text-primary tracking-wide uppercase",
                    children: titleTime,
                  }),
                  _jsx("div", {
                    className: "text-3xl sm:text-4xl font-black mt-0.5 tracking-tight",
                    children: isHourly
                      ? _jsxs("span", {
                          children: [Math.round(currentHourly?.temp ?? 0), tempUnit],
                        })
                      : _jsxs("div", {
                          className: "flex items-baseline gap-2",
                          children: [
                            _jsxs("span", {
                              children: [Math.round(currentDaily?.max ?? 0), tempUnit],
                            }),
                            _jsxs("span", {
                              className: "text-lg sm:text-xl font-semibold text-muted-foreground",
                              children: ["/ ", Math.round(currentDaily?.min ?? 0), tempUnit],
                            }),
                          ],
                        }),
                  }),
                  _jsx("p", {
                    className: "text-xs sm:text-sm font-medium text-muted-foreground mt-0.5",
                    children: conditionText,
                  }),
                ],
              }),
              _jsx("div", {
                className: "w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center",
                children: _jsx(WeatherIcon, {
                  code: activeCode,
                  isDay: isHourly ? currentHourly?.is_day : 1,
                  className: "w-full h-full object-contain",
                }),
              }),
            ],
          }),
          _jsxs("div", {
            className: "grid grid-cols-2 gap-2 text-xs",
            children: [
              _jsxs("div", {
                className: "p-3 rounded-xl bg-muted/40 border border-border/50",
                children: [
                  _jsxs("span", {
                    className:
                      "text-muted-foreground flex items-center gap-1 font-medium text-[11px]",
                    children: ["\uD83D\uDCA7 ", t("rain_chance", "Precipitation")],
                  }),
                  _jsxs("p", {
                    className: "text-sm font-bold text-foreground mt-1",
                    children: [
                      isHourly ? (currentHourly?.pop ?? 0) : (currentDaily?.pop ?? 0),
                      "%",
                    ],
                  }),
                ],
              }),
              isHourly &&
                typeof currentHourly?.feels === "number" &&
                _jsxs("div", {
                  className: "p-3 rounded-xl bg-muted/40 border border-border/50",
                  children: [
                    _jsxs("span", {
                      className:
                        "text-muted-foreground flex items-center gap-1 font-medium text-[11px]",
                      children: ["\uD83C\uDF21 ", t("feels_like", "Feels Like")],
                    }),
                    _jsxs("p", {
                      className: "text-sm font-bold text-foreground mt-1",
                      children: [Math.round(currentHourly.feels), tempUnit],
                    }),
                  ],
                }),
              !isHourly &&
                _jsxs(_Fragment, {
                  children: [
                    _jsxs("div", {
                      className: "p-3 rounded-xl bg-muted/40 border border-border/50",
                      children: [
                        _jsxs("span", {
                          className:
                            "text-muted-foreground flex items-center gap-1 font-medium text-[11px]",
                          children: ["\uD83C\uDF05 ", t("sunrise", "Sunrise")],
                        }),
                        _jsx("p", {
                          className: "text-sm font-bold text-foreground mt-1",
                          children: currentDaily?.sunrise || "--:--",
                        }),
                      ],
                    }),
                    _jsxs("div", {
                      className: "p-3 rounded-xl bg-muted/40 border border-border/50",
                      children: [
                        _jsxs("span", {
                          className:
                            "text-muted-foreground flex items-center gap-1 font-medium text-[11px]",
                          children: ["\uD83C\uDF07 ", t("sunset", "Sunset")],
                        }),
                        _jsx("p", {
                          className: "text-sm font-bold text-foreground mt-1",
                          children: currentDaily?.sunset || "--:--",
                        }),
                      ],
                    }),
                  ],
                }),
              isHourly &&
                typeof currentHourly?.humidity === "number" &&
                _jsxs("div", {
                  className: "p-3 rounded-xl bg-muted/40 border border-border/50",
                  children: [
                    _jsxs("span", {
                      className:
                        "text-muted-foreground flex items-center gap-1 font-medium text-[11px]",
                      children: ["\uD83D\uDCA6 ", t("humidity", "Humidity")],
                    }),
                    _jsxs("p", {
                      className: "text-sm font-bold text-foreground mt-1",
                      children: [currentHourly.humidity, "%"],
                    }),
                  ],
                }),
              isHourly &&
                typeof currentHourly?.windSpeed === "number" &&
                _jsxs("div", {
                  className: "p-3 rounded-xl bg-muted/40 border border-border/50",
                  children: [
                    _jsxs("span", {
                      className:
                        "text-muted-foreground flex items-center gap-1 font-medium text-[11px]",
                      children: ["\uD83D\uDCA8 ", t("wind", "Wind")],
                    }),
                    _jsxs("p", {
                      className: "text-sm font-bold text-foreground mt-1",
                      children: [
                        Math.round(currentHourly.windSpeed),
                        " ",
                        unit === "imperial" ? "mph" : "km/h",
                      ],
                    }),
                  ],
                }),
            ],
          }),
          _jsxs("div", {
            className: "flex items-center justify-between gap-2 pt-2 border-t border-border/50",
            children: [
              _jsxs("button", {
                type: "button",
                disabled: activeIndex <= 0,
                onClick: () => setActiveIndex(activeIndex - 1),
                className:
                  "flex-1 py-2 px-3 rounded-xl bg-muted hover:bg-muted/80 disabled:opacity-40 disabled:cursor-not-allowed font-semibold text-xs transition cursor-pointer",
                children: ["\u2190 ", t("prev", "Previous")],
              }),
              _jsxs("span", {
                className: "text-xs text-muted-foreground font-mono",
                children: [activeIndex + 1, " / ", totalItems],
              }),
              _jsxs("button", {
                type: "button",
                disabled: activeIndex >= totalItems - 1,
                onClick: () => setActiveIndex(activeIndex + 1),
                className:
                  "flex-1 py-2 px-3 rounded-xl bg-muted hover:bg-muted/80 disabled:opacity-40 disabled:cursor-not-allowed font-semibold text-xs transition cursor-pointer",
                children: [t("next", "Next"), " \u2192"],
              }),
            ],
          }),
        ],
      }),
    }),
  });
}
