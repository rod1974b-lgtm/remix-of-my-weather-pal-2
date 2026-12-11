import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// src/components/WeatherRadar.tsx
import { useState, useEffect, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { getRadarDict } from "../lib/radarDict.mjs";
import {
  getRainViewerMetadata,
  lon2tile,
  lat2tile,
  getRadarTileUrl,
  getBaseMapTileUrl,
} from "../lib/rainViewer.mjs";
import { describe } from "../lib/weather.mjs";
export const WeatherRadar = ({ weather, lat: propLat, lon: propLon, cityName: propCityName }) => {
  const { t, i18n } = useTranslation();
  const dict = getRadarDict(i18n.language);
  // Center coordinates (read from explicit props or weather object, fallback to Bangkok)
  const cityLat = propLat ?? weather?.place?.lat ?? 13.7563;
  const cityLon = propLon ?? weather?.place?.lon ?? 100.5018;
  const cityName = propCityName ?? weather?.place?.name ?? "City";
  // Map viewport state
  const [zoom, setZoom] = useState(7);
  const [centerOffset, setCenterOffset] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0.75);
  const [showPin, setShowPin] = useState(true);
  // Radar data state
  const [metadata, setMetadata] = useState(null);
  const [frames, setFrames] = useState([]);
  const [currentFrameIndex, setCurrentFrameIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [loading, setLoading] = useState(true);
  // Dragging / Pan interaction state
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const startOffsetRef = useRef({ x: 0, y: 0 });
  const containerRef = useRef(null);
  // Reset pan offset whenever city or coordinates change
  useEffect(() => {
    setCenterOffset({ x: 0, y: 0 });
  }, [cityLat, cityLon, cityName]);
  // Load RainViewer metadata
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    getRainViewerMetadata().then((data) => {
      if (!mounted) return;
      if (data && data.radar && data.radar.past) {
        setMetadata(data);
        const allFrames = [...data.radar.past, ...(data.radar.nowcast || [])];
        setFrames(allFrames);
        setCurrentFrameIndex(Math.max(0, allFrames.length - 1));
      }
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);
  // Animation Loop for radar playback
  useEffect(() => {
    if (!isPlaying || frames.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentFrameIndex((prev) => (prev + 1) % frames.length);
    }, 700);
    return () => clearInterval(interval);
  }, [isPlaying, frames.length]);
  const handleRecenter = () => {
    setCenterOffset({ x: 0, y: 0 });
  };
  const handleZoomIn = () => {
    setZoom((z) => Math.min(z + 1, 10));
  };
  const handleZoomOut = () => {
    setZoom((z) => Math.max(z - 1, 4));
  };
  // Drag & Touch Event Handlers
  const handlePointerDown = (e) => {
    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    startOffsetRef.current = { ...centerOffset };
    e.target.setPointerCapture(e.pointerId);
  };
  const handlePointerMove = (e) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setCenterOffset({
      x: startOffsetRef.current.x + dx,
      y: startOffsetRef.current.y + dy,
    });
  };
  const handlePointerUp = (e) => {
    isDraggingRef.current = false;
    try {
      e.target.releasePointerCapture(e.pointerId);
    } catch {
      /* intentionally ignored */
    }
  };
  // Slippy Map Math: compute which 256x256 tiles cover the container
  const containerW = 460;
  const containerH = 300;
  const tileSize = 256;
  // Center tile coordinates for the city
  const centerTileX = lon2tile(cityLon, zoom);
  const centerTileY = lat2tile(cityLat, zoom);
  // Pixel coordinate of city center in world space
  const worldCenterX = centerTileX * tileSize - centerOffset.x;
  const worldCenterY = centerTileY * tileSize - centerOffset.y;
  // Top-left pixel coordinate of visible viewport
  const viewLeft = worldCenterX - containerW / 2;
  const viewTop = worldCenterY - containerH / 2;
  // Calculate visible tile range
  const minTileX = Math.floor(viewLeft / tileSize);
  const maxTileX = Math.floor((viewLeft + containerW) / tileSize);
  const minTileY = Math.floor(viewTop / tileSize);
  const maxTileY = Math.floor((viewTop + containerH) / tileSize);
  const numTiles = Math.pow(2, zoom);
  // Generate list of tiles to render
  const visibleTiles = useMemo(() => {
    const list = [];
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        const wrappedX = ((tx % numTiles) + numTiles) % numTiles;
        if (ty >= 0 && ty < numTiles) {
          const posX = tx * tileSize - viewLeft;
          const posY = ty * tileSize - viewTop;
          list.push({
            x: wrappedX,
            y: ty,
            posX,
            posY,
            key: `${zoom}-${wrappedX}-${ty}`,
          });
        }
      }
    }
    return list;
  }, [minTileX, maxTileX, minTileY, maxTileY, numTiles, viewLeft, viewTop, zoom]);
  // Current radar frame path
  const activeFrame = frames[currentFrameIndex];
  const activeTimeLabel = useMemo(() => {
    if (!activeFrame) return "";
    const diffSec = Math.round((Date.now() - activeFrame.time * 1000) / 1000);
    const diffMins = Math.round(diffSec / 60);
    if (diffMins <= 2 && diffMins >= -2) {
      return `${dict.live} (${dict.now})`;
    }
    if (diffMins > 0) {
      return dict.agoMins.replace("{m}", String(diffMins));
    }
    return dict.inMins.replace("{m}", String(Math.abs(diffMins)));
  }, [activeFrame, dict]);
  // Marker screen position for current city
  const markerX = centerTileX * tileSize - viewLeft;
  const markerY = centerTileY * tileSize - viewTop;
  const pinButtonText = showPin ? dict.hidePin : dict.showPin;
  // Future precipitation forecast from weather model (Next 6 Hours)
  const futureHours = useMemo(() => {
    if (!weather?.hourly || weather.hourly.length === 0) return [];
    return weather.hourly.slice(0, 6);
  }, [weather?.hourly]);
  // Analyze upcoming rain within next 6 hours
  const upcomingRainInsight = useMemo(() => {
    if (futureHours.length === 0) return null;
    const rainHourIndex = futureHours.findIndex(
      (h) =>
        h.precipProb >= 35 ||
        (h.code >= 51 && h.code <= 67) ||
        (h.code >= 80 && h.code <= 82) ||
        h.code >= 95,
    );
    if (rainHourIndex === -1) {
      return {
        hasRain: false,
        label: dict.noRainNext6h,
        badge: dict.clearOutlook,
      };
    }
    const rainHour = futureHours[rainHourIndex];
    if (!rainHour) return null;
    const timeStr =
      rainHourIndex === 0 ? dict.thisHour : dict.inHours.replace("{h}", String(rainHourIndex + 1));
    const label = dict.rainExpected
      .replace("{time}", timeStr)
      .replace("{prob}", String(rainHour.precipProb));
    return {
      hasRain: true,
      label,
      badge: rainHour.precipProb >= 70 ? dict.highChance : dict.moderateRain,
    };
  }, [futureHours, dict]);
  return _jsxs("section", {
    className:
      "p-4 rounded-2xl bg-card border border-border/70 shadow-xs text-card-foreground space-y-3",
    "aria-labelledby": "radar-title",
    children: [
      _jsxs("div", {
        className: "flex items-center justify-between gap-2 border-b border-border/50 pb-2.5",
        children: [
          _jsxs("div", {
            className: "flex items-center gap-2",
            children: [
              _jsx("span", {
                className: "text-base",
                "aria-hidden": "true",
                children: "\uD83D\uDCE1",
              }),
              _jsxs("div", {
                children: [
                  _jsxs("h3", {
                    id: "radar-title",
                    className:
                      "text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2",
                    children: [
                      _jsx("span", { children: dict.title }),
                      _jsxs("span", {
                        className:
                          "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20",
                        children: [
                          _jsx("span", {
                            className: "w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping",
                            "aria-hidden": "true",
                          }),
                          _jsx("span", { children: dict.live }),
                        ],
                      }),
                    ],
                  }),
                  _jsxs("p", {
                    className: "text-[11px] text-muted-foreground font-normal",
                    children: [cityName, " \u2022 ", dict.subtitle],
                  }),
                ],
              }),
            ],
          }),
          _jsxs("div", {
            className: "flex items-center gap-1.5",
            children: [
              _jsxs("button", {
                type: "button",
                onClick: () => setShowPin((prev) => !prev),
                className: `text-xs font-medium px-2.5 py-1 rounded-lg border transition cursor-pointer active:scale-95 flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900 ${
                  showPin
                    ? "bg-muted/60 hover:bg-muted text-foreground border-border/50"
                    : "bg-primary/10 text-primary border-primary/30"
                }`,
                title: pinButtonText,
                "aria-label": pinButtonText,
                "aria-pressed": showPin,
                children: [
                  _jsx("span", { "aria-hidden": "true", children: showPin ? "📍" : "📍⃠" }),
                  _jsx("span", { className: "hidden sm:inline", children: pinButtonText }),
                ],
              }),
              _jsxs("button", {
                type: "button",
                onClick: handleRecenter,
                className:
                  "text-xs font-medium px-2.5 py-1 rounded-lg bg-muted/60 hover:bg-muted text-foreground border border-border/50 transition cursor-pointer active:scale-95 flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900",
                title: dict.recenter,
                "aria-label": dict.recenter,
                children: [
                  _jsx("span", { "aria-hidden": "true", children: "\uD83C\uDFAF" }),
                  _jsx("span", { className: "hidden sm:inline", children: dict.recenter }),
                ],
              }),
            ],
          }),
        ],
      }),
      _jsxs("div", {
        ref: containerRef,
        onPointerDown: handlePointerDown,
        onPointerMove: handlePointerMove,
        onPointerUp: handlePointerUp,
        onPointerCancel: handlePointerUp,
        className:
          "relative w-full h-[280px] sm:h-[320px] rounded-2xl overflow-hidden border border-border/60 bg-muted/20 select-none cursor-grab active:cursor-grabbing touch-none",
        style: { touchAction: "none" },
        role: "region",
        "aria-label": dict.radar_map_label,
        children: [
          _jsx("div", {
            className: "absolute inset-0 pointer-events-none",
            "aria-hidden": "true",
            children: visibleTiles.map((tile) =>
              _jsx(
                "img",
                {
                  src: getBaseMapTileUrl(zoom, tile.x, tile.y),
                  alt: "",
                  loading: "lazy",
                  className: "absolute w-[256px] h-[256px] select-none",
                  style: {
                    left: `${tile.posX}px`,
                    top: `${tile.posY}px`,
                    filter: "saturate(0.85) contrast(1.05)",
                  },
                },
                `base-${tile.key}`,
              ),
            ),
          }),
          metadata &&
            activeFrame &&
            _jsx("div", {
              className: "absolute inset-0 pointer-events-none transition-opacity duration-300",
              style: { opacity },
              "aria-hidden": "true",
              children: visibleTiles.map((tile) =>
                _jsx(
                  "img",
                  {
                    src: getRadarTileUrl(
                      metadata.host,
                      activeFrame.path,
                      zoom,
                      tile.x,
                      tile.y,
                      2,
                      1,
                      1,
                    ),
                    alt: "",
                    className: "absolute w-[256px] h-[256px] select-none pointer-events-none",
                    style: {
                      left: `${tile.posX}px`,
                      top: `${tile.posY}px`,
                    },
                  },
                  `radar-${activeFrame.time}-${tile.key}`,
                ),
              ),
            }),
          showPin &&
            markerX >= 0 &&
            markerX <= containerW &&
            markerY >= 0 &&
            markerY <= containerH &&
            _jsxs("div", {
              className:
                "absolute z-20 -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center",
              style: { left: `${markerX}px`, top: `${markerY}px` },
              "aria-label": dict.city_marker.replace("{city}", cityName),
              children: [
                _jsxs("div", {
                  className:
                    "px-2 py-0.5 rounded-md bg-background/90 text-foreground font-bold text-[10px] shadow-sm border border-border/80 backdrop-blur-xs whitespace-nowrap mb-0.5",
                  children: ["\uD83D\uDCCD ", cityName],
                }),
                _jsx("div", {
                  className:
                    "w-3 h-3 rounded-full bg-primary border-2 border-background shadow-md animate-pulse",
                  "aria-hidden": "true",
                }),
              ],
            }),
          _jsxs("div", {
            className: "absolute top-3 right-3 z-30 flex flex-col gap-1.5 shadow-sm",
            role: "group",
            "aria-label": dict.zoom_controls,
            children: [
              _jsx("button", {
                type: "button",
                onClick: (e) => {
                  e.stopPropagation();
                  handleZoomIn();
                },
                className:
                  "w-8 h-8 rounded-xl bg-background/90 hover:bg-background text-foreground border border-border/70 flex items-center justify-center font-bold text-sm shadow-xs backdrop-blur-md cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900",
                title: dict.zoomIn,
                "aria-label": dict.zoomIn,
                children: "+",
              }),
              _jsx("button", {
                type: "button",
                onClick: (e) => {
                  e.stopPropagation();
                  handleZoomOut();
                },
                className:
                  "w-8 h-8 rounded-xl bg-background/90 hover:bg-background text-foreground border border-border/70 flex items-center justify-center font-bold text-sm shadow-xs backdrop-blur-md cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900",
                title: dict.zoomOut,
                "aria-label": dict.zoomOut,
                children: "\u2212",
              }),
            ],
          }),
          _jsx("div", {
            className: "absolute top-3 left-3 z-30 pointer-events-none",
            children: _jsxs("div", {
              className:
                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-background/90 backdrop-blur-md border border-border/70 shadow-sm text-xs font-bold text-foreground",
              children: [
                _jsx("span", {
                  className: "w-2 h-2 rounded-full bg-blue-500 animate-pulse",
                  "aria-hidden": "true",
                }),
                _jsx("span", { children: activeTimeLabel || dict.radarFrame }),
              ],
            }),
          }),
          loading &&
            _jsx("div", {
              className:
                "absolute inset-0 bg-background/60 backdrop-blur-xs flex items-center justify-center z-40",
              role: "status",
              "aria-live": "polite",
              "aria-label": dict.loadingRadar,
              children: _jsxs("div", {
                className:
                  "flex items-center gap-2 text-xs font-semibold text-muted-foreground bg-background/90 px-3 py-2 rounded-xl border border-border/60 shadow-md",
                children: [
                  _jsx("span", {
                    className:
                      "w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin",
                    "aria-hidden": "true",
                  }),
                  _jsx("span", { children: dict.loadingRadar }),
                ],
              }),
            }),
        ],
      }),
      _jsxs("div", {
        className: "flex items-center gap-3 pt-1",
        children: [
          _jsxs("button", {
            type: "button",
            onClick: () => setIsPlaying(!isPlaying),
            className: `px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer active:scale-95 border focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900 ${
              isPlaying
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-muted/70 hover:bg-muted text-foreground border-border/60"
            }`,
            "aria-label": isPlaying ? dict.pause : dict.play,
            "aria-pressed": isPlaying,
            children: [
              _jsx("span", { "aria-hidden": "true", children: isPlaying ? "⏸️" : "▶️" }),
              _jsx("span", { children: isPlaying ? dict.pause : dict.play }),
            ],
          }),
          _jsxs("div", {
            className: "flex-1 flex flex-col justify-center",
            children: [
              _jsx("input", {
                type: "range",
                min: 0,
                max: Math.max(0, frames.length - 1),
                value: currentFrameIndex,
                onChange: (e) => {
                  setIsPlaying(false);
                  setCurrentFrameIndex(Number(e.target.value));
                },
                className:
                  "w-full accent-primary h-1.5 rounded-lg bg-muted cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500",
                "aria-label": dict.scrubber_label,
              }),
              _jsxs("div", {
                className:
                  "flex justify-between text-[10px] text-muted-foreground font-medium mt-1",
                children: [
                  _jsx("span", { children: "\u22122h" }),
                  _jsx("span", {
                    className: "font-bold text-foreground",
                    children: activeTimeLabel,
                  }),
                  _jsx("span", { children: dict.now }),
                ],
              }),
            ],
          }),
          _jsxs("div", {
            className: "hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground",
            children: [
              _jsx("span", {
                className: "text-[11px]",
                "aria-hidden": "true",
                children: "\uD83D\uDCA7",
              }),
              _jsx("input", {
                type: "range",
                min: 0.3,
                max: 1.0,
                step: 0.05,
                value: opacity,
                onChange: (e) => setOpacity(Number(e.target.value)),
                className:
                  "w-16 accent-primary h-1.5 rounded-lg bg-muted cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500",
                title: dict.opacity,
                "aria-label": dict.opacity,
              }),
            ],
          }),
        ],
      }),
      futureHours.length > 0 &&
        _jsxs("div", {
          className: "p-3 rounded-xl bg-muted/30 border border-border/50 space-y-2",
          children: [
            _jsxs("div", {
              className: "flex items-center justify-between gap-2 text-xs",
              children: [
                _jsxs("div", {
                  className: "flex items-center gap-1.5 font-semibold text-foreground",
                  children: [
                    _jsx("span", { "aria-hidden": "true", children: "\u23F1" }),
                    _jsx("span", { children: dict.futureTimeline }),
                  ],
                }),
                upcomingRainInsight &&
                  _jsx("span", {
                    className: `text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      upcomingRainInsight.hasRain
                        ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
                        : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                    }`,
                    role: "status",
                    "aria-live": "polite",
                    children: upcomingRainInsight.badge,
                  }),
              ],
            }),
            upcomingRainInsight &&
              _jsx("p", {
                className: "text-[11px] text-muted-foreground",
                children: upcomingRainInsight.label,
              }),
            _jsx("div", {
              className: "grid grid-cols-6 gap-1.5 pt-1",
              role: "list",
              "aria-label": t("hourly_forecast"),
              children: futureHours.map((hour, idx) => {
                const displayTime = hour.time
                  ? hour.time.includes("T")
                    ? (hour.time.split("T")[1]?.slice(0, 5) ?? `+${idx + 1}h`)
                    : hour.time
                  : `+${idx + 1}h`;
                const prob = hour.precipProb ?? 0;
                const probColor =
                  prob >= 75
                    ? "bg-rose-500"
                    : prob >= 50
                      ? "bg-amber-500"
                      : prob >= 25
                        ? "bg-emerald-500"
                        : "bg-blue-400/40";
                const { icon } = describe(hour.code, t);
                return _jsxs(
                  "div",
                  {
                    className:
                      "p-1.5 rounded-lg bg-background/70 border border-border/60 flex flex-col items-center justify-between text-center gap-1 shadow-2xs",
                    role: "listitem",
                    children: [
                      _jsx("span", {
                        className: "text-[10px] font-medium text-muted-foreground",
                        children: idx === 0 ? dict.now : displayTime,
                      }),
                      _jsx("span", { className: "text-sm", "aria-hidden": "true", children: icon }),
                      _jsxs("span", {
                        className: "text-[11px] font-bold text-foreground",
                        children: [Math.round(hour.temp ?? 0), "\u00B0"],
                      }),
                      _jsxs("div", {
                        className: "w-full space-y-0.5",
                        children: [
                          _jsx("div", {
                            className: "w-full h-1 bg-muted rounded-full overflow-hidden",
                            children: _jsx("div", {
                              className: `h-full ${probColor} transition-all duration-300`,
                              style: { width: `${Math.max(8, prob)}%` },
                              "aria-hidden": "true",
                            }),
                          }),
                          _jsxs("span", {
                            className: "text-[9px] font-semibold text-muted-foreground block",
                            children: [prob, "%"],
                          }),
                        ],
                      }),
                    ],
                  },
                  `future-${idx}-${hour.time}`,
                );
              }),
            }),
          ],
        }),
      _jsxs("div", {
        className:
          "pt-2 border-t border-border/40 flex flex-wrap items-center justify-between gap-2 text-[10px]",
        role: "group",
        "aria-label": dict.legend_label,
        children: [
          _jsx("span", { className: "text-muted-foreground font-medium", children: dict.subtitle }),
          _jsxs("div", {
            className: "flex items-center gap-1.5",
            children: [
              _jsxs("div", {
                className: "flex items-center gap-1",
                children: [
                  _jsx("span", {
                    className: "w-3 h-2 rounded-xs bg-[#40e0d0]",
                    "aria-hidden": "true",
                  }),
                  _jsx("span", { className: "text-muted-foreground", children: dict.light }),
                ],
              }),
              _jsxs("div", {
                className: "flex items-center gap-1",
                children: [
                  _jsx("span", {
                    className: "w-3 h-2 rounded-xs bg-[#00ff00]",
                    "aria-hidden": "true",
                  }),
                  _jsx("span", { className: "text-muted-foreground", children: dict.moderate }),
                ],
              }),
              _jsxs("div", {
                className: "flex items-center gap-1",
                children: [
                  _jsx("span", {
                    className: "w-3 h-2 rounded-xs bg-[#ffff00]",
                    "aria-hidden": "true",
                  }),
                  _jsx("span", { className: "text-muted-foreground", children: dict.heavy }),
                ],
              }),
              _jsxs("div", {
                className: "flex items-center gap-1",
                children: [
                  _jsx("span", {
                    className: "w-3 h-2 rounded-xs bg-[#ff0000]",
                    "aria-hidden": "true",
                  }),
                  _jsx("span", { className: "text-muted-foreground", children: dict.severe }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
};
export default WeatherRadar;
