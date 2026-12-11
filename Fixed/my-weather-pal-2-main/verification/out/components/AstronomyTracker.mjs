import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/AstronomyTracker.tsx
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { getMoonPhaseInfo, getSunArcInfo, getAstronomyTexts } from "../lib/astronomy.mjs";
export const AstronomyTracker = ({ weather, onOpenGuide }) => {
  const { i18n, t } = useTranslation();
  const lang = i18n.language || "en";
  const texts = useMemo(() => getAstronomyTexts(lang), [lang]);
  // Extract solar endpoints from weather
  const todayDaily = weather?.daily?.[0];
  const sunriseRaw = todayDaily?.sunrise || weather?.sun?.sunrise;
  const sunsetRaw = todayDaily?.sunset || weather?.sun?.sunset;
  const localTimeIso = weather?.hourly?.[0]?.time;
  const isDayFlag = weather?.current?.is_day;
  const sunInfo = useMemo(() => {
    return getSunArcInfo(sunriseRaw, sunsetRaw, localTimeIso, isDayFlag);
  }, [sunriseRaw, sunsetRaw, localTimeIso, isDayFlag]);
  const moonInfo = useMemo(() => {
    return getMoonPhaseInfo(new Date());
  }, []);
  // Compute curved SVG coordinates along a parabolic daylight arc
  // ViewBox: 0 0 320 130
  // Arc start: (30, 105), apex: (160, 25), end: (290, 105)
  const arcProgress = sunInfo.sunProgressPercent / 100;
  // Quadratic Bézier: B(t) = (1-t)^2 * P0 + 2*(1-t)*t * P1 + t^2 * P2
  const p0 = { x: 30, y: 105 };
  const p1 = { x: 160, y: 18 };
  const p2 = { x: 290, y: 105 };
  const tVal = Math.max(0, Math.min(1, arcProgress));
  const sunX = Math.round(
    (1 - tVal) * (1 - tVal) * p0.x + 2 * (1 - tVal) * tVal * p1.x + tVal * tVal * p2.x,
  );
  const sunY = Math.round(
    (1 - tVal) * (1 - tVal) * p0.y + 2 * (1 - tVal) * tVal * p1.y + tVal * tVal * p2.x,
  );
  const phaseName = texts.phases[moonInfo.key] || moonInfo.key;
  return _jsxs("section", {
    className:
      "p-4 rounded-2xl bg-card border border-border/70 shadow-xs text-card-foreground space-y-4",
    children: [
      _jsxs("div", {
        className: "flex items-center justify-between border-b border-border/50 pb-2.5",
        children: [
          _jsxs("div", {
            className: "flex items-center gap-2",
            children: [
              _jsx("span", { className: "text-lg", children: "\u2728" }),
              _jsx("h3", {
                className: "text-xs font-semibold uppercase tracking-wider text-muted-foreground",
                children: texts.celestial_tracker,
              }),
            ],
          }),
          _jsxs("div", {
            className: "flex items-center gap-2",
            children: [
              sunInfo.currentLightState === "golden_hour" &&
                _jsxs("span", {
                  className:
                    "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-500/15 border border-amber-500/30 text-amber-500 dark:text-amber-400 animate-pulse",
                  children: ["\uD83C\uDF05 ", texts.golden_hour, " \u2022 ", texts.active_now],
                }),
              sunInfo.currentLightState === "blue_hour" &&
                _jsxs("span", {
                  className:
                    "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 animate-pulse",
                  children: ["\uD83C\uDF0C ", texts.blue_hour, " \u2022 ", texts.active_now],
                }),
              sunInfo.currentLightState === "daylight" &&
                _jsxs("span", {
                  className:
                    "text-[11px] font-semibold text-muted-foreground hidden sm:flex items-center gap-1",
                  children: [
                    "\u2600\uFE0F ",
                    texts.daylight,
                    " (",
                    sunInfo.daylightDurationStr,
                    ")",
                  ],
                }),
              sunInfo.currentLightState === "night" &&
                _jsxs("span", {
                  className:
                    "text-[11px] font-semibold text-muted-foreground hidden sm:flex items-center gap-1",
                  children: [
                    "\uD83C\uDF19 ",
                    texts.time_to_sunrise,
                    ": ",
                    sunInfo.timeUntilSunriseStr,
                  ],
                }),
              onOpenGuide &&
                _jsxs("button", {
                  type: "button",
                  onClick: onOpenGuide,
                  className:
                    "text-[11px] font-bold text-primary hover:underline transition cursor-pointer",
                  children: ["\uD83D\uDCD6 ", t("trajectory_guide", "Trajectory Guide ↗")],
                }),
            ],
          }),
        ],
      }),
      _jsxs("div", {
        className: "grid grid-cols-1 md:grid-cols-2 gap-4",
        children: [
          _jsxs("div", {
            className:
              "p-3.5 rounded-xl bg-muted/40 border border-border/50 flex flex-col justify-between",
            children: [
              _jsxs("div", {
                className:
                  "flex items-center justify-between text-xs font-medium text-muted-foreground mb-1",
                children: [
                  _jsxs("span", {
                    className: "flex items-center gap-1.5 font-bold text-foreground",
                    children: ["\u2600\uFE0F ", texts.solar_path],
                  }),
                  _jsx("span", {
                    className: "text-[11px]",
                    children: sunInfo.isDay
                      ? `${texts.daylight_remaining}: ${sunInfo.daylightRemainingStr || "-"}`
                      : `${texts.time_to_sunrise}: ${sunInfo.timeUntilSunriseStr || "-"}`,
                  }),
                ],
              }),
              _jsx("div", {
                className: "relative w-full h-32 flex items-center justify-center my-1 select-none",
                children: _jsxs("svg", {
                  viewBox: "0 0 320 130",
                  className: "w-full h-full overflow-visible",
                  "aria-label": "Solar parabolic trajectory path",
                  children: [
                    _jsxs("defs", {
                      children: [
                        _jsxs("linearGradient", {
                          id: "solarArcGrad",
                          x1: "0",
                          y1: "0",
                          x2: "1",
                          y2: "0",
                          children: [
                            _jsx("stop", {
                              offset: "0%",
                              stopColor: "#f59e0b",
                              stopOpacity: "0.4",
                            }),
                            _jsx("stop", {
                              offset: "50%",
                              stopColor: "#eab308",
                              stopOpacity: "0.9",
                            }),
                            _jsx("stop", {
                              offset: "100%",
                              stopColor: "#f97316",
                              stopOpacity: "0.4",
                            }),
                          ],
                        }),
                        _jsxs("radialGradient", {
                          id: "sunGlowGrad",
                          children: [
                            _jsx("stop", {
                              offset: "0%",
                              stopColor: "#fbbf24",
                              stopOpacity: "0.9",
                            }),
                            _jsx("stop", {
                              offset: "100%",
                              stopColor: "#f59e0b",
                              stopOpacity: "0",
                            }),
                          ],
                        }),
                      ],
                    }),
                    _jsx("line", {
                      x1: "20",
                      y1: "105",
                      x2: "300",
                      y2: "105",
                      stroke: "currentColor",
                      strokeDasharray: "3 3",
                      opacity: "0.25",
                    }),
                    _jsx("path", {
                      d: "M 30,105 Q 160,18 290,105",
                      fill: "none",
                      stroke: "url(#solarArcGrad)",
                      strokeWidth: "3.5",
                      strokeLinecap: "round",
                    }),
                    sunInfo.isDay &&
                      _jsxs("g", {
                        transform: `translate(${sunX}, ${sunY})`,
                        children: [
                          _jsx("circle", {
                            r: "14",
                            fill: "url(#sunGlowGrad)",
                            className: "animate-pulse",
                          }),
                          _jsx("circle", {
                            r: "6.5",
                            fill: "#f59e0b",
                            stroke: "#ffffff",
                            strokeWidth: "2",
                          }),
                        ],
                      }),
                    _jsxs("text", {
                      x: "30",
                      y: "122",
                      textAnchor: "middle",
                      fontSize: "10",
                      fontWeight: "700",
                      fill: "currentColor",
                      opacity: "0.8",
                      children: ["\u2191", sunInfo.sunriseStr],
                    }),
                    _jsxs("text", {
                      x: "290",
                      y: "122",
                      textAnchor: "middle",
                      fontSize: "10",
                      fontWeight: "700",
                      fill: "currentColor",
                      opacity: "0.8",
                      children: ["\u2193", sunInfo.sunsetStr],
                    }),
                  ],
                }),
              }),
              _jsxs("div", {
                className: "grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-border/40 text-[11px]",
                children: [
                  _jsxs("div", {
                    className:
                      "flex items-center justify-between p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20",
                    children: [
                      _jsxs("span", {
                        className:
                          "font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1",
                        children: ["\uD83D\uDCF8 ", texts.golden_hour],
                      }),
                      _jsx("span", {
                        className: "font-bold text-foreground",
                        children: sunInfo.eveningGoldenHour.start,
                      }),
                    ],
                  }),
                  _jsxs("div", {
                    className:
                      "flex items-center justify-between p-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20",
                    children: [
                      _jsxs("span", {
                        className:
                          "font-semibold text-indigo-500 dark:text-indigo-400 flex items-center gap-1",
                        children: ["\uD83C\uDF0C ", texts.blue_hour],
                      }),
                      _jsx("span", {
                        className: "font-bold text-foreground",
                        children: sunInfo.eveningBlueHour.start,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          _jsxs("div", {
            className:
              "p-3.5 rounded-xl bg-muted/40 border border-border/50 flex flex-col justify-between",
            children: [
              _jsxs("div", {
                className:
                  "flex items-center justify-between text-xs font-medium text-muted-foreground mb-2",
                children: [
                  _jsxs("span", {
                    className: "flex items-center gap-1.5 font-bold text-foreground",
                    children: ["\uD83C\uDF19 ", texts.lunar_phase],
                  }),
                  _jsxs("span", {
                    className: "font-semibold text-amber-400",
                    children: [moonInfo.illumination, "% ", texts.illuminated],
                  }),
                ],
              }),
              _jsxs("div", {
                className: "flex items-center gap-4 py-2",
                children: [
                  _jsxs("div", {
                    className:
                      "w-16 h-16 rounded-full bg-slate-900/80 border border-slate-700/60 shadow-inner flex items-center justify-center text-4xl select-none shrink-0 relative overflow-hidden",
                    children: [
                      _jsx("div", {
                        className:
                          "absolute inset-0 bg-radial from-amber-200/10 to-transparent pointer-events-none",
                      }),
                      _jsx("span", { children: moonInfo.icon }),
                    ],
                  }),
                  _jsxs("div", {
                    className: "flex-1 min-w-0",
                    children: [
                      _jsx("div", {
                        className: "text-sm font-extrabold text-foreground tracking-tight truncate",
                        children: phaseName,
                      }),
                      _jsxs("div", {
                        className: "text-[11px] text-muted-foreground mt-0.5",
                        children: [
                          texts.moon_age,
                          ": ",
                          _jsxs("strong", {
                            className: "text-foreground",
                            children: [moonInfo.ageDays, "d"],
                          }),
                          " / 29.5d",
                        ],
                      }),
                      _jsxs("div", {
                        className: "text-[11px] text-muted-foreground mt-0.5",
                        children: [
                          texts.next_full_moon,
                          ":",
                          " ",
                          _jsx("strong", {
                            className: "text-foreground",
                            children: texts.in_days.replace(
                              "{{days}}",
                              String(moonInfo.daysToFullMoon),
                            ),
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              _jsxs("div", {
                className:
                  "mt-2 pt-2 border-t border-border/40 text-[11px] text-muted-foreground flex items-center justify-between",
                children: [
                  _jsxs("span", {
                    className: "flex items-center gap-1",
                    children: ["\u2728 ", texts.magic_hours],
                  }),
                  _jsxs("span", {
                    className: "font-medium text-foreground",
                    children: [
                      texts.morning,
                      " ",
                      sunInfo.morningGoldenHour.start,
                      " \u2022 ",
                      texts.evening,
                      " ",
                      sunInfo.eveningGoldenHour.start,
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
};
export default AstronomyTracker;
