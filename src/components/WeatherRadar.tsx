// src/components/WeatherRadar.tsx
import React, { useState, useEffect, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { getRadarDict } from "@/lib/radarDict";
import type { Weather } from "@/lib/weather";
import {
  type RainViewerData,
  type RainViewerFrame,
  getRainViewerMetadata,
  lon2tile,
  lat2tile,
  getRadarTileUrl,
  getBaseMapTileUrl,
} from "@/lib/rainViewer";
import { describe } from "@/lib/weather";
import type { WeatherUnit } from "@/lib/weather";
import {
  fetchOutlookGrid,
  outlookCellColor,
  outlookOverlayRects,
  summariseOutlook,
  type OutlookGrid,
  type OutlookKind,
} from "@/lib/radarOutlook";
import { makeCardTheme, type CardTheme } from "@/lib/cardUtils";
import { cn } from "@/lib/utils";

/**
 * Outlook window. Six hours, matching the strip the card has always had.
 * lib/radarOutlook.ts caps what it will ask the model for at 24; the card keeps
 * its own number here so the strip, the hour buttons and the overlay cannot drift
 * to different window lengths.
 */
const OUTLOOK_HOURS = 6;

export interface WeatherRadarProps {
  weather?: Weather | null;
  lat?: number;
  lon?: number;
  cityName?: string;
  /**
   * Unit the outlook amounts are read in. Open-Meteo answers hourly precipitation
   * and snowfall in whatever unit the request asked for (mm/cm for metric, inches
   * for imperial), so the card has to know which one it is displaying. See the
   * UNITS note at the top of lib/radarOutlook.ts. Defaults to metric.
   */
  unit?: WeatherUnit;
  /** Card theme from the AppMenu Card Appearance setting. */
  theme?: CardTheme;
}

export const WeatherRadar: React.FC<WeatherRadarProps> = ({
  weather,
  lat: propLat,
  lon: propLon,
  cityName: propCityName,
  unit = "metric",
  theme = makeCardTheme(),
}) => {
  const { t, i18n } = useTranslation();
  const dict = getRadarDict(i18n.language);

  // Center coordinates (read from explicit props or weather object, fallback to Bangkok)
  const cityLat = propLat ?? weather?.place?.lat ?? 13.7563;
  const cityLon = propLon ?? weather?.place?.lon ?? 100.5018;
  const cityName = propCityName ?? weather?.place?.name ?? "City";

  // Map viewport state
  const [zoom, setZoom] = useState<number>(7);
  const [centerOffset, setCenterOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState<number>(0.75);
  const [showPin, setShowPin] = useState<boolean>(true);

  // Radar data state
  const [metadata, setMetadata] = useState<RainViewerData | null>(null);
  const [frames, setFrames] = useState<RainViewerFrame[]>([]);
  const [currentFrameIndex, setCurrentFrameIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);

  // 6-hour outlook state (added 2026-12-20)
  const [outlookHour, setOutlookHour] = useState<number>(0);
  const [outlookOnMap, setOutlookOnMap] = useState<boolean>(true);
  const [outlookGrid, setOutlookGrid] = useState<OutlookGrid | null>(null);

  // Dragging / Pan interaction state
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const startOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // Actual container dimensions (responsive, replaces hardcoded 460x300).
  // 2026-12-22 (360px pass): the slippy-map math used fixed 460x300 but the
  // rendered container is `w-full h-[280px]` / `sm:h-[320px]` (324px wide at a
  // 360px viewport with px-4). Without measuring, the city pin was placed at the
  // 460px center (230px) instead of the actual center (162px), and the
  // marker-in-view test below used the wrong bounds. We now read the container's
  // offsetWidth/Height after first paint and fall back to the Tailwind heights
  // while loading.
  const [containerDims, setContainerDims] = useState<{ w: number; h: number }>({ w: 460, h: 300 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.offsetWidth || 460;
      const h = el.offsetHeight || 300;
      setContainerDims({ w, h });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Reset pan offset whenever city or coordinates change
  useEffect(() => {
    setCenterOffset({ x: 0, y: 0 });
    setOutlookHour(0);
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

  // Is the map actually on screen? (2026-12-29)
  // The radar card sits well below the fold on a phone, but its animation loop ran
  // whenever the tab was open. Each frame swap re-renders every tile <img> with a new
  // src (the key includes the frame time), so an off-screen or background-tab map kept
  // firing 6–12 tile requests every 700 ms — OSM basemap tiles plus RainViewer radar
  // tiles. Chrome reports the surplus as net::ERR_INSUFFICIENT_RESOURCES on those
  // .png lines, and OSM's tile usage policy asks clients not to fetch tiles nobody is
  // looking at. Pausing while the map is out of view (or the tab is hidden) stops that
  // without changing anything the user can see.
  const [inView, setInView] = useState<boolean>(false);
  const [pageVisible, setPageVisible] = useState<boolean>(
    typeof document === "undefined" ? true : document.visibilityState !== "hidden",
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      // No observer available: keep the pre-2026-12-29 behaviour rather than never
      // animating.
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => setInView(entries.some((entry) => entry.isIntersecting)),
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const onVisibility = () => setPageVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Animation Loop for radar playback
  useEffect(() => {
    if (!isPlaying || frames.length <= 1) return;
    if (!inView || !pageVisible) return;

    const interval = setInterval(() => {
      setCurrentFrameIndex((prev) => (prev + 1) % frames.length);
    }, 700);

    return () => clearInterval(interval);
  }, [isPlaying, frames.length, inView, pageVisible]);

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
  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    startOffsetRef.current = { ...centerOffset };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setCenterOffset({
      x: startOffsetRef.current.x + dx,
      y: startOffsetRef.current.y + dy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    isDraggingRef.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* intentionally ignored */
    }
  };

  // Slippy Map Math: compute which 256x256 tiles cover the container
  const { w: containerW, h: containerH } = containerDims;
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
    const list: { x: number; y: number; posX: number; posY: number; key: string }[] = [];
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

  // ===========================================================================
  // 6-HOUR RAIN / SNOW OUTLOOK
  //
  // Three separate things, deliberately not merged:
  //   `outlook`     — the sentence and the strip. Comes from weather.hourly, the
  //                   forecast the app already fetched for the hourly strip, so the
  //                   card adds no request for its text.
  //   `outlookGrid` — the map overlay only. One extra request, for 25 points around
  //                   the city, because a single city number cannot draw a field.
  //                   Skipped entirely when nothing is expected in the window.
  //   `overlayRects`— pure geometry that places those cells on the same slippy-map
  //                   maths the radar tiles use, so pan and zoom move both together.
  // ===========================================================================
  const outlook = useMemo(
    () => summariseOutlook(weather?.hourly, unit, OUTLOOK_HOURS),
    [weather?.hourly, unit],
  );
  const outlookHasAnything = outlook.first !== null;

  const kindWord = (kind: OutlookKind): string =>
    kind === "snow"
      ? dict.kindSnow
      : kind === "mixed"
        ? dict.kindMixed
        : kind === "rain"
          ? dict.kindRain
          : dict.kindDry;

  /** "Now" for the current hour, "+2h" for later ones. */
  const hourTag = (index: number): string =>
    index === 0 ? dict.now : dict.outlookPlusHour.replace("{h}", String(index));

  // Unit words. Open-Meteo answers BOTH hourly precipitation and snowfall in the
  // unit the request asked for (mm + cm for metric, inches + inches for imperial —
  // verified live 2026-12-20), so imperial labels inches for each, not mm.
  const liquidUnit = unit === "imperial" ? dict.unitInch : dict.unitMm;
  const snowUnit = unit === "imperial" ? dict.unitInch : dict.unitCm;
  const fmtAmount = (value: number | null, unitWord: string): string => {
    if (value === null || !Number.isFinite(value) || value <= 0) return "";
    // Inches are small numbers (0.04 in is real drizzle); mm are not. Two
    // decimals for inches, one for millimetres, so neither reads as noise.
    const shown = unit === "imperial" ? value.toFixed(2) : value.toFixed(1);
    return `${shown}${unitWord}`;
  };

  const upcomingRainInsight = useMemo(() => {
    const first = outlook.first;
    if (!first) {
      return {
        hasRain: false,
        label: dict.noRainNext6h,
        badge: dict.clearOutlook,
      };
    }

    // `index + 1` keeps the convention this card has always used (index 1 was
    // "in 2 hours"), which verification/radar-i18n.check.mjs asserts. It reads the
    // hour bucket's far edge: the 18:00 bucket covers 18:00-18:59, so "in 2 hours"
    // is the conservative bound, not an off-by-one.
    const timeStr =
      first.index === 0 ? dict.thisHour : dict.inHours.replace("{h}", String(first.index + 1));

    const template =
      first.kind === "snow"
        ? dict.snowExpected
        : first.kind === "mixed"
          ? dict.mixedExpected
          : dict.rainExpected;

    const label = template.replace("{time}", timeStr).replace("{prob}", String(first.precipProb));

    // Badge. highChance / moderateRain are this card's existing rain badges and
    // stay exactly as they were for rain, so a Bangkok forecast reads the same as
    // before. A SNOW hour must never be badged "Moderate Rain" — for snow and
    // mixed the strong badge is the new snow wording and the softer one is the
    // plain kind word, which is true at any probability in any language.
    const strong = first.precipProb >= 70;
    const badge =
      first.kind === "snow"
        ? strong
          ? dict.snowChance
          : dict.kindSnow
        : first.kind === "mixed"
          ? strong
            ? dict.mixedChance
            : dict.kindMixed
          : strong
            ? dict.highChance
            : dict.moderateRain;

    return { hasRain: true, label, badge, kind: first.kind };
  }, [outlook, dict]);

  const outlookTotalsLine = useMemo(() => {
    if (!outlookHasAnything) return "";
    return dict.outlookTotals
      .replace("{rain}", String(outlook.rainHours))
      .replace("{snow}", String(outlook.snowHours + outlook.mixedHours))
      .replace("{n}", String(outlook.hours.length));
  }, [outlook, dict, outlookHasAnything]);

  // Fetch the forecast field around the city — only when the outlook has something
  // to draw. A dry window would produce a guaranteed-empty map layer, and asking
  // the model for 25 locations to paint nothing is a request worth skipping.
  // lib/radarOutlook.ts caches the result for 10 minutes per place/unit/window, so
  // tapping between the six hour buttons never refetches.
  //
  // Declared HERE, not next to the other effects above: its dependency array reads
  // `outlookHasAnything`, and a useEffect whose deps reference a const declared
  // later is a reference error during render, not something the compiler complains
  // about in this file's current shape. That is the same TDZ failure mode that
  // crashed the gallery (useGallerySlots) earlier in this project's history.
  useEffect(() => {
    if (!outlookHasAnything) {
      setOutlookGrid(null);
      return;
    }
    let mounted = true;
    fetchOutlookGrid(cityLat, cityLon, unit, OUTLOOK_HOURS)
      .then((grid) => {
        if (mounted) setOutlookGrid(grid);
      })
      .catch(() => {
        // AbortError, or a network failure lib/radarOutlook.ts already logged.
        // No overlay is better than a wrong one; the text outlook is unaffected.
        if (mounted) setOutlookGrid(null);
      });
    return () => {
      mounted = false;
    };
  }, [cityLat, cityLon, unit, outlookHasAnything]);

  // Place the forecast cells on the map. Same viewport maths as the tiles above,
  // so dragging the map drags the outlook with it. Pure function, no DOM.
  const overlayRects = useMemo(
    () =>
      outlookOnMap
        ? outlookOverlayRects(outlookGrid, {
            zoom,
            viewLeft,
            viewTop,
            // The container's own size. This is React state, not a ref read, so
            // SSR renders the overlay at the 460x300 initial value and a client
            // render re-computes it from the measured box.
            viewWidth: containerW,
            viewHeight: containerH,
            tileSize,
            hourIndex: outlookHour,
          })
        : [],
    [
      outlookOnMap,
      outlookGrid,
      zoom,
      viewLeft,
      viewTop,
      containerW,
      containerH,
      tileSize,
      outlookHour,
    ],
  );

  const overlayButtonText = outlookOnMap ? dict.outlookOverlayOff : dict.outlookOverlayOn;
  const overlayCaption = dict.outlookOverlayCaption.replace("{time}", hourTag(outlookHour));

  /** The selected hour's own data — shown wherever the selection can otherwise be invisible. */
  const selectedOutlookHour = outlook.hours.find((h) => h.index === outlookHour) ?? null;

  // In a dry outlook the overlay paints nothing for ANY hour (the model sees no
  // precipitation anywhere in the window, so the grid fetch is skipped entirely).
  // Without this chip, tapping the hour buttons produces no visible change on the
  // map — which is what made them "not work". The chip confirms the selection
  // landed even when there is nothing to paint. In a WET outlook the left-side
  // caption already echoes the selection for every hour, so no chip is needed.
  const showDrySelectedChip =
    outlookOnMap &&
    selectedOutlookHour !== null &&
    selectedOutlookHour.kind === "none" &&
    !outlookHasAnything;
  const drySelectedNote =
    selectedOutlookHour !== null
      ? dict.outlookDrySelected.replace("{time}", hourTag(selectedOutlookHour.index))
      : "";

  return (
    <section
      className={cn("p-4 rounded-2xl shadow-xs space-y-3", theme.card)}
      aria-labelledby="radar-title"
    >
      {/* Header with Title & Action Controls */}
      <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="text-base" aria-hidden="true">
            📡
          </span>
          <div>
            <h3
              id="radar-title"
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2"
            >
              <span>{dict.title}</span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"
                  aria-hidden="true"
                />
                <span>{dict.live}</span>
              </span>
            </h3>
            <p className="text-[11px] text-muted-foreground font-normal">
              {cityName} • {dict.subtitle}
            </p>
          </div>
        </div>

        {/* Action Controls: Outlook-on-map toggle, Hide/Show Pin & Recenter.
            flex-wrap so three buttons cannot squeeze the title out of a 360px screen;
            the labels are icon-only below the sm breakpoint for the same reason. */}
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setOutlookOnMap((prev) => !prev)}
            className={`text-xs font-medium px-2.5 py-1 rounded-lg border transition cursor-pointer active:scale-95 flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900 ${
              outlookOnMap
                ? "bg-sky-500/15 text-sky-700 border-sky-500/35 dark:text-sky-300"
                : "bg-muted/60 hover:bg-muted text-foreground border-border/50"
            }`}
            title={overlayButtonText}
            aria-label={overlayButtonText}
            aria-pressed={outlookOnMap}
          >
            <span aria-hidden="true">{outlookOnMap ? "🌦" : "🌦⃠"}</span>
            <span className="hidden sm:inline">{overlayButtonText}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPin((prev) => !prev)}
            className={`text-xs font-medium px-2.5 py-1 rounded-lg border transition cursor-pointer active:scale-95 flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900 ${
              showPin
                ? "bg-muted/60 hover:bg-muted text-foreground border-border/50"
                : "bg-primary/10 text-primary border-primary/30"
            }`}
            title={pinButtonText}
            aria-label={pinButtonText}
            aria-pressed={showPin}
          >
            <span aria-hidden="true">{showPin ? "📍" : "📍⃠"}</span>
            <span className="hidden sm:inline">{pinButtonText}</span>
          </button>

          <button
            type="button"
            onClick={handleRecenter}
            className="text-xs font-medium px-2.5 py-1 rounded-lg bg-muted/60 hover:bg-muted text-foreground border border-border/50 transition cursor-pointer active:scale-95 flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900"
            title={dict.recenter}
            aria-label={dict.recenter}
          >
            <span aria-hidden="true">🎯</span>
            <span className="hidden sm:inline">{dict.recenter}</span>
          </button>
        </div>
      </div>

      {/* Interactive Map Viewport Container */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative w-full h-[280px] sm:h-[320px] rounded-2xl overflow-hidden border border-border/60 bg-muted/20 select-none cursor-grab active:cursor-grabbing touch-none"
        style={{ touchAction: "none" }}
        role="region"
        aria-label={dict.radar_map_label}
      >
        {/* Render Base Map Tiles */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          {visibleTiles.map((tile) => (
            <img
              key={`base-${tile.key}`}
              src={getBaseMapTileUrl(zoom, tile.x, tile.y)}
              alt=""
              loading="lazy"
              className="absolute w-[256px] h-[256px] select-none"
              style={{
                left: `${tile.posX}px`,
                top: `${tile.posY}px`,
                filter: "saturate(0.85) contrast(1.05)",
              }}
            />
          ))}
        </div>

        {/* Render RainViewer Animated Radar Tiles */}
        {metadata && activeFrame && (
          <div
            className="absolute inset-0 pointer-events-none transition-opacity duration-300"
            style={{ opacity }}
            aria-hidden="true"
          >
            {visibleTiles.map((tile) => (
              <img
                key={`radar-${activeFrame.time}-${tile.key}`}
                src={getRadarTileUrl(
                  metadata.host,
                  activeFrame.path,
                  zoom,
                  tile.x,
                  tile.y,
                  2,
                  1,
                  1,
                )}
                alt=""
                className="absolute w-[256px] h-[256px] select-none pointer-events-none"
                style={{
                  left: `${tile.posX}px`,
                  top: `${tile.posY}px`,
                }}
              />
            ))}
          </div>
        )}

        {/* 6-HOUR OUTLOOK OVERLAY (added 2026-12-20).
            A DIFFERENT layer from the radar above it, on purpose: the radar tiles
            show what RainViewer already detected, this shows what the forecast
            model expects for the selected hour, sampled at 25 points around the
            city. Different colours (see outlookCellColor) so a forecast can never
            be misread as an observed storm. aria-hidden because the same
            information is spelled out in text by the strip and the totals line
            below — a screen reader gets the words, not 25 anonymous boxes. */}
        {outlookOnMap && overlayRects.length > 0 && (
          <div
            className="absolute inset-0 pointer-events-none transition-opacity duration-300"
            aria-hidden="true"
          >
            {overlayRects.map((rect) => (
              <div
                key={rect.key}
                className="absolute rounded-[3px] border border-white/25"
                style={{
                  left: `${rect.left}px`,
                  top: `${rect.top}px`,
                  width: `${rect.width}px`,
                  height: `${rect.height}px`,
                  background: outlookCellColor(rect.kind, rect.intensity),
                }}
              />
            ))}
          </div>
        )}

        {/* City Location Pin Marker */}
        {showPin &&
          markerX >= 0 &&
          markerX <= containerW &&
          markerY >= 0 &&
          markerY <= containerH && (
            <div
              className="absolute z-20 -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center"
              style={{ left: `${markerX}px`, top: `${markerY}px` }}
              aria-label={dict.city_marker.replace("{city}", cityName)}
            >
              <div className="px-2 py-0.5 rounded-md bg-background/90 text-foreground font-bold text-[10px] shadow-sm border border-border/80 backdrop-blur-xs whitespace-nowrap mb-0.5">
                📍 {cityName}
              </div>
              <div
                className="w-3 h-3 rounded-full bg-primary border-2 border-background shadow-md animate-pulse"
                aria-hidden="true"
              />
            </div>
          )}

        {/* Floating Zoom Controls */}
        <div
          className="absolute top-3 right-3 z-30 flex flex-col gap-1.5 shadow-sm"
          role="group"
          aria-label={dict.zoom_controls}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleZoomIn();
            }}
            className="w-8 h-8 rounded-xl bg-background/90 hover:bg-background text-foreground border border-border/70 flex items-center justify-center font-bold text-sm shadow-xs backdrop-blur-md cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900"
            title={dict.zoomIn}
            aria-label={dict.zoomIn}
          >
            +
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleZoomOut();
            }}
            className="w-8 h-8 rounded-xl bg-background/90 hover:bg-background text-foreground border border-border/70 flex items-center justify-center font-bold text-sm shadow-xs backdrop-blur-md cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900"
            title={dict.zoomOut}
            aria-label={dict.zoomOut}
          >
            −
          </button>
        </div>

        {/* Active Frame Timestamp Badge + which outlook hour is painted */}
        <div className="absolute top-3 left-3 z-30 pointer-events-none flex flex-col gap-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-background/90 backdrop-blur-md border border-border/70 shadow-sm text-xs font-bold text-foreground">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" aria-hidden="true" />
            <span>{activeTimeLabel || dict.radarFrame}</span>
          </div>
          {outlookOnMap && outlookHasAnything && (
            <div className="inline-flex w-fit items-center gap-1.5 px-2.5 py-1 rounded-xl bg-sky-500/15 backdrop-blur-md border border-sky-500/35 shadow-sm text-[11px] font-bold text-sky-700 dark:text-sky-200">
              <span aria-hidden="true">🌦</span>
              <span>{overlayCaption}</span>
            </div>
          )}
        </div>

        {/* Bottom-right: confirms which hour the overlay is set to. In a wet outlook
            the left-side caption already says it; in a dry one NOTHING else changes
            on the map when the hour buttons are tapped, so this is the only feedback.
            Bottom-right keeps it clear of the zoom controls (top-right) and the
            timestamp badge (top-left). */}
        {outlookOnMap && showDrySelectedChip && (
          <div className="absolute bottom-3 right-3 z-30 pointer-events-none">
            <div
              className="inline-flex w-fit items-center gap-1.5 px-2.5 py-1 rounded-xl bg-muted/80 backdrop-blur-md border border-border/60 shadow-sm text-[11px] font-bold text-foreground"
              role="status"
              aria-live="polite"
            >
              <span aria-hidden="true">☂️</span>
              <span>{drySelectedNote}</span>
            </div>
          </div>
        )}

        {/* Loading Spinner */}
        {loading && (
          <div
            className="absolute inset-0 bg-background/60 backdrop-blur-xs flex items-center justify-center z-40"
            role="status"
            aria-live="polite"
            aria-label={dict.loadingRadar}
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground bg-background/90 px-3 py-2 rounded-xl border border-border/60 shadow-md">
              <span
                className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"
                aria-hidden="true"
              />
              <span>{dict.loadingRadar}</span>
            </div>
          </div>
        )}
      </div>

      {/* Radar Animation Scrubber & Play/Pause Controls */}
      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => setIsPlaying(!isPlaying)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer active:scale-95 border focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900 ${
            isPlaying
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-muted/70 hover:bg-muted text-foreground border-border/60"
          }`}
          aria-label={isPlaying ? dict.pause : dict.play}
          aria-pressed={isPlaying}
        >
          <span aria-hidden="true">{isPlaying ? "⏸️" : "▶️"}</span>
          <span>{isPlaying ? dict.pause : dict.play}</span>
        </button>

        {/* Scrubber slider across frames */}
        <div className="flex-1 flex flex-col justify-center">
          <input
            type="range"
            min={0}
            max={Math.max(0, frames.length - 1)}
            value={currentFrameIndex}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentFrameIndex(Number(e.target.value));
            }}
            className="w-full accent-primary h-1.5 rounded-lg bg-muted cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500"
            aria-label={dict.scrubber_label}
          />
          <div className="flex justify-between text-[10px] text-muted-foreground font-medium mt-1">
            <span>{t("radar_minus_2h", "−2h")}</span>
            <span className="font-bold text-foreground">{activeTimeLabel}</span>
            <span>{dict.now}</span>
          </div>
        </div>

        {/* Opacity slider */}
        <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="text-[11px]" aria-hidden="true">
            💧
          </span>
          <input
            type="range"
            min={0.3}
            max={1.0}
            step={0.05}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
            className="w-16 accent-primary h-1.5 rounded-lg bg-muted cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500"
            title={dict.opacity}
            aria-label={dict.opacity}
          />
        </div>
      </div>

      {/* 6-HOUR RAIN / SNOW OUTLOOK */}
      {outlook.hours.length > 0 && (
        <div className="p-3 rounded-xl bg-muted/30 border border-border/50 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <span aria-hidden="true">⏱</span>
              <span>{dict.futureTimeline}</span>
            </div>
            {upcomingRainInsight && (
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  upcomingRainInsight.hasRain
                    ? upcomingRainInsight.kind === "snow" || upcomingRainInsight.kind === "mixed"
                      ? "bg-violet-500/10 text-violet-600 dark:text-violet-300 border-violet-500/25"
                      : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
                    : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                }`}
                role="status"
                aria-live="polite"
              >
                {upcomingRainInsight.badge}
              </span>
            )}
          </div>

          {upcomingRainInsight && (
            <p className="text-[11px] text-muted-foreground">{upcomingRainInsight.label}</p>
          )}

          {outlookTotalsLine && (
            <p className="text-[10px] font-medium text-muted-foreground">{outlookTotalsLine}</p>
          )}

          {/* Which hour the map overlay is painting. Buttons rather than the strip
              cells themselves: the strip is a list of six readings, this picks one
              of them for the map. 6 x 44px + gaps fits a 360px screen. */}
          {outlook.hours.length > 1 && (
            <div
              className="flex flex-wrap items-center gap-1"
              role="group"
              aria-label={dict.outlookHoursLabel}
            >
              {outlook.hours.map((h) => (
                <button
                  key={`outlook-btn-${h.index}-${h.time}`}
                  type="button"
                  onClick={() => setOutlookHour(h.index)}
                  className={`text-[11px] font-bold px-2 py-1 rounded-lg border transition cursor-pointer active:scale-95 flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-zinc-900 ${
                    outlookHour === h.index
                      ? "bg-sky-500/20 text-sky-700 border-sky-500/40 dark:text-sky-200"
                      : "bg-background/70 hover:bg-background text-muted-foreground border-border/60"
                  }`}
                  title={hourTag(h.index)}
                  aria-label={hourTag(h.index)}
                  aria-pressed={outlookHour === h.index}
                >
                  <span aria-hidden="true">
                    {h.kind === "snow"
                      ? "🌨"
                      : h.kind === "mixed"
                        ? "🌨"
                        : h.kind === "rain"
                          ? "🌧"
                          : "☂️"}
                  </span>
                  <span>{hourTag(h.index)}</span>
                </button>
              ))}
            </div>
          )}

          {/* 6-Hour Horizontal Pill Strip */}
          <div
            className="grid grid-cols-6 gap-1.5 pt-1"
            role="list"
            aria-label={t("hourly_forecast")}
          >
            {outlook.hours.map((hour) => {
              const displayTime = hour.time
                ? hour.time.includes("T")
                  ? (hour.time.split("T")[1]?.slice(0, 5) ?? hourTag(hour.index))
                  : hour.time
                : hourTag(hour.index);

              const prob = hour.precipProb ?? 0;
              const probColor =
                prob >= 75
                  ? "bg-rose-500"
                  : prob >= 50
                    ? "bg-amber-500"
                    : prob >= 25
                      ? "bg-emerald-500"
                      : "bg-blue-400/40";

              // describe() already maps the WMO code to the app's translated
              // vocabulary in all 14 languages, so a snow hour carries a snow icon.
              const { icon } = describe(hour.code, t);

              // Which numbers to show, following how the model actually reports:
              // Open-Meteo's `precipitation` is the water equivalent and already
              // includes snow (measured live 2026-12-20: a code-71 hour came back as
              // precip 0.1 mm AND snowfall 0.07 cm). So a SNOW hour prints its snow
              // depth alone — "0.1mm 4.5cm" in a narrow cell would read as two kinds
              // of weather when the model named one. A MIXED hour prints both,
              // because there the model really did report both.
              const liquid = fmtAmount(hour.precipitation, liquidUnit);
              const snow = fmtAmount(hour.snowfall, snowUnit);
              const amountLine =
                hour.kind === "snow"
                  ? snow || liquid
                  : hour.kind === "mixed"
                    ? [liquid, snow].filter(Boolean).join(" + ")
                    : hour.kind === "rain"
                      ? liquid
                      : "";

              // Full text for assistive technology: the visual cell is too narrow
              // to show the kind word without truncating it in several languages.
              const cellLabel = [hourTag(hour.index), kindWord(hour.kind), `${prob}%`, amountLine]
                .filter(Boolean)
                .join(" · ");

              const kindRing =
                hour.kind === "snow"
                  ? "border-violet-400/70"
                  : hour.kind === "mixed"
                    ? "border-violet-500/50"
                    : hour.kind === "rain"
                      ? "border-sky-400/60"
                      : "border-border/60";

              return (
                <div
                  key={`future-${hour.index}-${hour.time}`}
                  className={`p-1.5 rounded-lg bg-background/70 border ${kindRing} flex flex-col items-center justify-between text-center gap-1 shadow-2xs ${
                    outlookHour === hour.index ? "ring-1 ring-sky-500/60" : ""
                  }`}
                  role="listitem"
                  aria-label={cellLabel}
                >
                  <span className="text-[10px] font-medium text-muted-foreground">
                    {hour.index === 0 ? dict.now : displayTime}
                  </span>
                  <span className="text-sm" aria-hidden="true">
                    {icon}
                  </span>
                  <span className="text-[11px] font-bold text-foreground">
                    {Math.round(hour.temp ?? 0)}°
                  </span>
                  {/* Amount expected this hour — the mm/cm pair is what separates a
                      rain hour from a snow hour at a glance. */}
                  <span className="text-[9px] font-semibold text-muted-foreground leading-tight">
                    {amountLine || "—"}
                  </span>
                  {/* Probability Bar */}
                  <div className="w-full space-y-0.5">
                    <div className="w-full h-1 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full ${probColor} transition-all duration-300`}
                        style={{ width: `${Math.max(8, prob)}%` }}
                        aria-hidden="true"
                      />
                    </div>
                    <span className="text-[9px] font-semibold text-muted-foreground block">
                      {prob}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Outlook colour key. Separate from the radar legend below for the same
              reason the layers are separate colours: this is forecast, that is observed. */}
          {outlookOnMap && outlookHasAnything && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[9px]">
              <div className="flex items-center gap-1">
                <span
                  className="w-3 h-2 rounded-xs border border-white/20"
                  style={{ background: outlookCellColor("rain", 0.7) }}
                  aria-hidden="true"
                />
                <span className="text-muted-foreground">{dict.kindRain}</span>
              </div>
              <div className="flex items-center gap-1">
                <span
                  className="w-3 h-2 rounded-xs border border-white/20"
                  style={{ background: outlookCellColor("snow", 0.7) }}
                  aria-hidden="true"
                />
                <span className="text-muted-foreground">{dict.kindSnow}</span>
              </div>
              <div className="flex items-center gap-1">
                <span
                  className="w-3 h-2 rounded-xs border border-white/20"
                  style={{ background: outlookCellColor("mixed", 0.7) }}
                  aria-hidden="true"
                />
                <span className="text-muted-foreground">{dict.kindMixed}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Color Intensity Scale Legend */}
      <div
        className="pt-2 border-t border-border/40 flex flex-wrap items-center justify-between gap-2 text-[10px]"
        role="group"
        aria-label={dict.legend_label}
      >
        <span className="text-muted-foreground font-medium">{dict.subtitle}</span>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1">
            <span className="w-3 h-2 rounded-xs bg-[#40e0d0]" aria-hidden="true" />
            <span className="text-muted-foreground">{dict.light}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-3 h-2 rounded-xs bg-[#00ff00]" aria-hidden="true" />
            <span className="text-muted-foreground">{dict.moderate}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-3 h-2 rounded-xs bg-[#ffff00]" aria-hidden="true" />
            <span className="text-muted-foreground">{dict.heavy}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-3 h-2 rounded-xs bg-[#ff0000]" aria-hidden="true" />
            <span className="text-muted-foreground">{dict.severe}</span>
          </div>
        </div>
      </div>
    </section>
  );
};

export default WeatherRadar;
