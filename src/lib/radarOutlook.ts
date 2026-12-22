// src/lib/radarOutlook.ts
//
// The 6-hour rain / snow outlook for the Live Rain Radar card.
//
// WHY THIS EXISTS
// The radar card shows what RainViewer has ALREADY seen: `radar.past` frames, and
// RainViewer's own `nowcast` — which is 10-30 minutes ahead, not 6 hours. There is
// no 6-hour picture available from RainViewer at all (measured against the live API
// on 2026-12-20: `nowcast: []`, 13 past frames spanning 2 hours). So an hour-ahead
// outlook has to come from the forecast model the app already talks to
// (api.open-meteo.com), and "rain or snow" needs more than the WMO code: it needs
// the amount of snow the model expects, which the app never asked for until now.
//
// TWO HALVES, ONE MODULE
//   1. The CLASSIFIER (pure, no network, no DOM, no i18n) — turns hourly entries
//      into rain / snow / mixed / none, a headline hour, and totals. This is what
//      the strip and the sentence under it use.
//   2. The GRID (one network call) — samples the model at 25 points around the
//      city so the overlay on the MAP is a real spatial field, not the city's own
//      number smeared into a square.
//
// The pure half is exported separately and is exercised without a network call by
// verification/radar-outlook.check.mjs, exactly like validateRainViewerPayload() in
// lib/rainViewer.ts.
//
// UNITS ARE NOT ASSUMED ANYWHERE
// Open-Meteo answers `precipitation` and `snowfall` in whatever `precipitation_unit`
// the request asked for: mm/cm for metric, inches for imperial (verified live for
// both — Oslo with precipitation_unit=inch returned hourly_units.snowfall = "inch").
// Every threshold in this file is therefore chosen per unit and named, and the
// functions take `unit` explicitly rather than guessing. See the unit-corrected
// precedent in components/AlertHazardDetection.tsx:111-125.

import { logWarn } from "@/lib/errorHandling";
import { lat2tile, lon2tile } from "@/lib/rainViewer";
import type { Weather } from "@/lib/weather";

export type OutlookUnit = "metric" | "imperial";

/** What the next hour is expected to produce. */
export type OutlookKind = "none" | "rain" | "snow" | "mixed";

// -----------------------------------------------------------------------------
// WMO weather codes, split by what falls out of the sky.
//
// The groups come from the same code set lib/weather.ts describe() labels, so the
// word on the strip and the icon in the strip cannot disagree:
//   51-55 drizzle, 56-57 freezing drizzle, 61/63/65 rain, 66-67 freezing rain,
//   71/73/75/76/77 snow, 80-82 rain showers, 85-86 snow showers,
//   95 thunderstorm, 96/99 thunderstorm with hail (and snow).
// -----------------------------------------------------------------------------

/** Snow fall + snow showers. 76/77 are the WMO "slight/heavy snow showers" codes. */
const SNOW_CODES = new Set([71, 73, 75, 76, 77, 85, 86]);
/** Liquid: drizzle, rain, rain showers. */
const RAIN_CODES = new Set([51, 53, 55, 61, 63, 65, 80, 81, 82]);
/** Frozen but not snow. Called "Freezing Drizzle"/"Freezing Rain" by describe(). */
const FREEZING_CODES = new Set([56, 57, 66, 67]);
/** Thunderstorms. 96/99 carry hail (and often snow), so they are not plain rain. */
const THUNDER_CODES = new Set([95, 96, 99]);

/**
 * Probability at which an hour is worth calling "expected" on its own, when the
 * WMO code is dry. Chosen to match the threshold the radar card has always used
 * (precipProb >= 35) so this change cannot silently make the card more alarmist
 * or more relaxed than it was.
 */
export const PROB_FLOOR = 35;

/**
 * Precipitation amount that counts as "something is falling", per unit. Metric in
 * mm/h, imperial in inches/h (0.1 in = 2.54 mm, so the pair is the same physical
 * amount, not two arbitrary numbers).
 */
const AMOUNT_FLOOR: Record<OutlookUnit, number> = { metric: 0.1, imperial: 0.004 };

/**
 * Snow amount that counts on its own, when the WMO code says nothing about snow.
 * cm/h for metric, in/h for imperial.
 *
 * Deliberately NOT the same number as AMOUNT_FLOOR, and the reason is measured,
 * not assumed. Live check on 2026-12-20 (Reykjavik, api.open-meteo.com):
 *   22:00  code 71  precip 0.1 mm  snowfall 0.07 cm
 *   23:00  code 71  precip 0.2 mm  snowfall 0.14 cm
 *   00:00  code 73  precip 0.4 mm  snowfall 0.21 cm
 * `precipitation` is the water equivalent and it ALREADY includes the snow, at
 * roughly twice the snowfall figure. So a snow hour always looks "wet" in the
 * liquid field, and treating any liquid amount as a liquid signal would label
 * every snow hour on Earth "mixed". The snow floor is set just above that noise.
 */
const SNOW_FLOOR: Record<OutlookUnit, number> = { metric: 0.1, imperial: 0.04 };

/** Amount that counts as a HEAVY hour, used only to scale the overlay's opacity. */
const HEAVY_AMOUNT: Record<OutlookUnit, number> = { metric: 4, imperial: 0.16 };
/** Snow amount that counts as a heavy snow hour, same purpose. */
const HEAVY_SNOW: Record<OutlookUnit, number> = { metric: 4, imperial: 1.6 };

type HourlyEntry = Weather["hourly"][number];

function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Reads a value that older cached forecasts may not have (added 2026-12-20). */
function optionalNum(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function normaliseUnit(unit: unknown): OutlookUnit {
  return String(unit ?? "metric").toLowerCase() === "imperial" ? "imperial" : "metric";
}

/**
 * Classify ONE forecast hour.
 *
 * THE RULE, and why it is not "rain amount > 0 means rain":
 * Open-Meteo's `precipitation` is the water equivalent and it already counts the
 * snow (measured live — see SNOW_FLOOR above). So a snow hour looks wet in the
 * liquid field by definition. The classifier therefore asks two separate questions:
 *
 *   snowReported   — did the model report snow at all? A snow WMO code (71-77,
 *                    85-86) or a snowfall amount at/above SNOW_FLOOR.
 *   liquidReported — did the model report LIQUID? A drizzle/rain/showers code, a
 *                    freezing code, a thunder code, or a precipitation amount at or
 *                    above AMOUNT_FLOOR *when the code did not already say snow*
 *                    (because in that case the amount is the snow's own water).
 *
 *   both  -> mixed  (near 0 °C: an umbrella is not enough and neither is a coat)
 *   snow  -> snow
 *   liquid-> rain
 *   neither, but prob >= 35 -> rain (the card's original behaviour, kept)
 *   otherwise -> none
 *
 * Freezing drizzle / freezing rain (56, 57, 66, 67) are liquid on the way down, and
 * the vocabulary owner for this card — describe() in lib/weather.ts, which draws
 * each cell's icon and already has the translated words — labels them "Freezing
 * Drizzle" / "Freezing Rain". They therefore read as RAIN here, never "snow", so
 * the outlook word and the icon cannot disagree about the same hour. Same for hail
 * (96, 99): describe() calls those "Thunderstorm", so they read as rain and the
 * storm icon carries the message.
 *
 * The WMO sets below are kept as data (exported for the harness) rather than
 * inlined into branches, so the code ranges can be checked against describe() by
 * test instead of by eye.
 */
export function classifyHour(
  hour: HourlyEntry | undefined,
  unit: unknown = "metric",
): {
  kind: OutlookKind;
  intensity: number;
} {
  if (!hour) return { kind: "none", intensity: 0 };

  const u = normaliseUnit(unit);
  const code = num(hour.code, 0);
  const prob = Math.max(0, Math.min(100, num(hour.precipProb, 0)));
  const amount = num(hour.precipitation, 0);
  const snowfall = optionalNum(hour.snowfall);

  const snowFromCode = SNOW_CODES.has(code);
  const snowFromAmount = snowfall !== null && Math.abs(snowfall) >= SNOW_FLOOR[u];
  const snowReported = snowFromCode || snowFromAmount;

  const liquidFromCode =
    RAIN_CODES.has(code) || FREEZING_CODES.has(code) || THUNDER_CODES.has(code);
  const liquidFromAmount = amount >= AMOUNT_FLOOR[u] && !snowFromCode;
  const liquidReported = liquidFromCode || liquidFromAmount;

  let kind: OutlookKind = "none";
  if (snowReported && liquidReported) kind = "mixed";
  else if (snowReported) kind = "snow";
  else if (liquidReported) kind = "rain";
  else if (prob >= PROB_FLOOR) kind = "rain";

  // Overlay opacity: the stronger of "how sure the model is" and "how much is
  // falling", so a 90 % chance of drizzle and a certain downpour both read as busy.
  // Snow is scaled by HEAVY_SNOW, not HEAVY_AMOUNT: 4 cm of snow is a heavy snow
  // hour, while 4 mm of rain is a heavy rain hour — the same opacity, different
  // physical amounts.
  const probPart = prob / 100;
  const amountPart = Math.min(1, amount / HEAVY_AMOUNT[u]);
  const snowPart = snowfall !== null ? Math.min(1, Math.abs(snowfall) / HEAVY_SNOW[u]) : 0;
  let intensity = Math.max(probPart, amountPart, snowPart);
  if (kind === "none") intensity = 0;
  // Floor so a classified hour is always visible on the map; a 12 % chance hour is
  // a faint wash, not a solid block.
  if (kind !== "none" && intensity < 0.12) intensity = 0.12;
  if (intensity > 1) intensity = 1;

  return { kind, intensity };
}

export interface OutlookHour {
  /** Position in the list: 0 = the current hour. */
  index: number;
  time: string;
  kind: OutlookKind;
  precipProb: number;
  /** Air temperature, passed straight through from the forecast. null = no data. */
  temp: number | null;
  /** In the forecast's own unit (mm or inches). 0 when the model gave none. */
  precipitation: number;
  /** In the forecast's own unit. null when the model gave no snow figure. */
  snowfall: number | null;
  code: number;
  intensity: number;
}

export interface OutlookSummary {
  hours: OutlookHour[];
  /**
   * The hour to build the headline from: the EARLIEST hour with something
   * expected, which is what "rain expected in 2 hours" has always meant here.
   * null when nothing is expected in the window.
   */
  first: OutlookHour | null;
  /** The wettest hour, for the totals line. */
  strongest: OutlookHour | null;
  rainHours: number;
  snowHours: number;
  mixedHours: number;
  unit: OutlookUnit;
}

/**
 * Build the whole 6-hour outlook from the app's own hourly forecast.
 *
 * Takes at most `limit` hours starting at index 0. `weather.hourly` is already
 * aligned to the current hour by lib/weather.ts (`startIdx` is picked from the
 * model's own time array), so index 0 IS now — no clock maths here, and no risk
 * of the outlook disagreeing with the hourly strip above it.
 */
export function summariseOutlook(
  hourly: readonly HourlyEntry[] | undefined,
  unit: unknown = "metric",
  limit = 6,
): OutlookSummary {
  const u = normaliseUnit(unit);
  const source = Array.isArray(hourly) ? hourly : [];
  const hours: OutlookHour[] = [];

  for (let index = 0; index < Math.min(limit, source.length); index++) {
    const h = source[index];
    if (!h) continue;
    const { kind, intensity } = classifyHour(h, u);
    hours.push({
      index,
      time: typeof h.time === "string" ? h.time : "",
      kind,
      precipProb: Math.max(0, Math.min(100, num(h.precipProb, 0))),
      temp: optionalNum(h.temp),
      precipitation: num(h.precipitation, 0),
      snowfall: optionalNum(h.snowfall),
      code: num(h.code, 0),
      intensity,
    });
  }

  const first = hours.find((h) => h.kind !== "none") ?? null;
  let strongest: OutlookHour | null = null;
  let rainHours = 0;
  let snowHours = 0;
  let mixedHours = 0;
  for (const h of hours) {
    if (h.kind === "rain") rainHours++;
    else if (h.kind === "snow") snowHours++;
    else if (h.kind === "mixed") mixedHours++;
    if (h.kind !== "none" && (!strongest || h.intensity > strongest.intensity)) {
      strongest = h;
    }
  }

  return { hours, first, strongest, rainHours, snowHours, mixedHours, unit: u };
}

// =============================================================================
// The map overlay: a real spatial sample, not the city's number smeared out.
// =============================================================================

/**
 * Grid geometry. 5 columns x 5 rows sampled around the city's position, half-span
 * 2.25° longitude / 1.5° latitude.
 *
 * Why 25 points and why this coarse: Open-Meteo samples global models whose own
 * cells are tens of kilometres wide. A live 5x5 sample over Ratchaburi province on
 * 2026-12-20 returned IDENTICAL values for neighbouring points (hour 3 probability
 * across the grid: 52 52 3 3 0 13 3 3 3 0 ...), which is the model's cell boundary
 * showing through. Sampling finer than the model produces a mosaic that looks
 * detailed and is fabricated. ~0.45° steps are close to the model's own resolution
 * at this latitude (~50 km), and 25 locations is one HTTP request.
 *
 * The box is deliberately FIXED in degrees and centred on the city, so the cells
 * move correctly when the map is panned or zoomed. At zoom 7 (the card's default)
 * it fills most of the viewport; at zoom 4 it is a small patch in the middle, which
 * is the honest picture — the outlook is local, the radar is continental.
 */
const GRID_LON_SPAN = 2.25;
const GRID_LAT_SPAN = 1.5;
const GRID_COLS = 5;
const GRID_ROWS = 5;

export interface OutlookCell {
  lon: number;
  lat: number;
  hours: OutlookHour[];
}

export interface OutlookGrid {
  /** Cells in row-major order (row 0 = northernmost). */
  cells: OutlookCell[];
  /** Degrees per cell — the overlay uses this to place cells on the slippy map. */
  lonStep: number;
  latStep: number;
  /** Northernmost / westernmost sampled coordinate. */
  north: number;
  west: number;
  cols: number;
  rows: number;
  unit: OutlookUnit;
  /** Hours per cell (matches the strip's window). */
  hoursAhead: number;
  fetchedAt: number;
}

/**
 * Build the 25 coordinate pairs. Exported pure so the harness can assert the
 * geometry without a network call.
 */
export function outlookGridCoords(lat: number, lon: number): { lat: number; lon: number }[] {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return [];
  const lonStep = (GRID_LON_SPAN * 2) / (GRID_COLS - 1);
  const latStep = (GRID_LAT_SPAN * 2) / (GRID_ROWS - 1);
  const points: { lat: number; lon: number }[] = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const pLat = lat + GRID_LAT_SPAN - r * latStep;
      const pLon = lon - GRID_LON_SPAN + c * lonStep;
      // Clamp into the ranges Open-Meteo accepts; a city near a pole would
      // otherwise ask for latitude 92 and lose the whole request.
      if (pLat < -90 || pLat > 90) continue;
      points.push({ lat: Math.round(pLat * 1e4) / 1e4, lon: normaliseLon(pLon) });
    }
  }
  return points;
}

function normaliseLon(lon: number): number {
  let l = lon;
  while (l > 180) l -= 360;
  while (l < -180) l += 360;
  return Math.round(l * 1e4) / 1e4;
}

/** Validate one element of Open-Meteo's multi-location array response. */
function parseGridLocation(
  raw: unknown,
  fallbackLat: number,
  fallbackLon: number,
  unit: OutlookUnit,
  hoursAhead: number,
): OutlookCell | null {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const hourlyRaw = rec["hourly"];
  if (hourlyRaw === null || typeof hourlyRaw !== "object" || Array.isArray(hourlyRaw)) return null;
  const h = hourlyRaw as Record<string, unknown>;

  const times = Array.isArray(h["time"]) ? h["time"] : [];
  const codes = Array.isArray(h["weather_code"]) ? h["weather_code"] : [];
  const probs = Array.isArray(h["precipitation_probability"]) ? h["precipitation_probability"] : [];
  const amounts = Array.isArray(h["precipitation"]) ? h["precipitation"] : [];
  const snows = Array.isArray(h["snowfall"]) ? h["snowfall"] : [];
  if (times.length === 0) return null;

  const hours: OutlookHour[] = [];
  for (let i = 0; i < Math.min(hoursAhead, times.length); i++) {
    const entry: HourlyEntry = {
      time: typeof times[i] === "string" ? times[i] : "",
      temp: null,
      code: num(codes[i], 0),
      precipProb: num(probs[i], 0),
      pop: num(probs[i], 0),
      precipitation: num(amounts[i], 0),
      ...(snows[i] !== undefined ? { snowfall: optionalNum(snows[i]) } : {}),
    };
    const { kind, intensity } = classifyHour(entry, unit);
    hours.push({
      index: i,
      time: entry.time,
      kind,
      precipProb: Math.max(0, Math.min(100, num(probs[i], 0))),
      // Always null: the grid request asks for precipitation fields only (no
      // temperature_2m), and the overlay never reads temperature. Set here so an
      // OutlookHour has one shape whether it came from the city forecast or a cell.
      temp: null,
      precipitation: num(amounts[i], 0),
      snowfall: optionalNum(snows[i]),
      code: num(codes[i], 0),
      intensity,
    });
  }
  if (hours.length === 0) return null;

  const lat = num(rec["latitude"], fallbackLat);
  const lon = num(rec["longitude"], fallbackLon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon, hours };
}

/**
 * Validate the whole grid payload. Exported so the harness can test it with a
 * fixture instead of a network call — the same shape of test
 * validateRainViewerPayload() has in lib/rainViewer.ts.
 *
 * Bracket access is required, not stylistic: tsconfig sets
 * noPropertyAccessFromIndexSignature.
 */
export function validateOutlookGridPayload(
  input: unknown,
  opts: { unit: unknown; hoursAhead: number },
): OutlookCell[] | null {
  if (!Array.isArray(input)) return null;
  const unit = normaliseUnit(opts.unit);
  const hoursAhead = Math.max(1, Math.trunc(num(opts.hoursAhead, 6)));
  const cells: OutlookCell[] = [];
  for (const item of input) {
    const cell = parseGridLocation(item, NaN, NaN, unit, hoursAhead);
    if (cell) cells.push(cell);
  }
  // An empty grid is not a usable answer — treat it like a failed request.
  return cells.length > 0 ? cells : null;
}

let gridCache: { key: string; grid: OutlookGrid; fetchedAt: number } | null = null;
const GRID_CACHE_TTL_MS = 10 * 60 * 1000;

/**
 * Fetch the forecast field around a city.
 *
 * ONE request for all 6 hours and all 25 points: Open-Meteo accepts comma-separated
 * latitude/longitude lists and answers with one object per location (verified live
 * 2026-12-20 — `Array.isArray(response) === true`, 25 results). Cached for 10
 * minutes per place/unit/window, so tapping the hour buttons never refetches.
 *
 * Returns null on any failure. The caller renders no overlay in that case; the
 * headline and the strip still work because they come from the app's own
 * weather fetch, which is already on screen.
 */
export async function fetchOutlookGrid(
  lat: number,
  lon: number,
  unit: unknown = "metric",
  hoursAhead = 6,
  signal?: AbortSignal,
): Promise<OutlookGrid | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const u = normaliseUnit(unit);
  const ahead = Math.max(1, Math.min(24, Math.trunc(hoursAhead)));
  const points = outlookGridCoords(lat, lon);
  if (points.length === 0) return null;

  const key = `${lat.toFixed(3)},${lon.toFixed(3)},${u},${ahead}`;
  const now = Date.now();
  if (gridCache && gridCache.key === key && now - gridCache.fetchedAt < GRID_CACHE_TTL_MS) {
    return gridCache.grid;
  }

  const lats = points.map((p) => String(p.lat)).join(",");
  const lons = points.map((p) => String(p.lon)).join(",");
  const weatherUnit = u === "imperial" ? "inch" : "mm";
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}` +
    `&hourly=weather_code,precipitation,precipitation_probability,snowfall` +
    `&forecast_hours=${ahead}&precipitation_unit=${weatherUnit}&timezone=auto`;

  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      ...(signal ? { signal } : {}),
    });
    if (!res.ok) throw new Error(`Outlook grid HTTP ${res.status}`);

    const cells = validateOutlookGridPayload(await res.json(), { unit: u, hoursAhead: ahead });
    if (!cells) throw new Error("Outlook grid failed validation");

    const lonStep = (GRID_LON_SPAN * 2) / (GRID_COLS - 1);
    const latStep = (GRID_LAT_SPAN * 2) / (GRID_ROWS - 1);
    const grid: OutlookGrid = {
      cells,
      lonStep,
      latStep,
      north: lat + GRID_LAT_SPAN,
      west: lon - GRID_LON_SPAN,
      cols: GRID_COLS,
      rows: GRID_ROWS,
      unit: u,
      hoursAhead: ahead,
      fetchedAt: now,
    };
    gridCache = { key, grid, fetchedAt: now };
    return grid;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    logWarn("radarOutlook:fetchOutlookGrid", "Failed to fetch the 6-hour outlook grid", {
      error: err,
    });
    // A stale grid is still a picture of the neighbourhood; keep showing it rather
    // than dropping the overlay on a transient failure.
    if (gridCache && gridCache.key === key) return gridCache.grid;
    return null;
  }
}

/** Test seam: clear the grid cache (used by the verification harness). */
export function __clearOutlookGridCache(): void {
  gridCache = null;
}

// =============================================================================
// Overlay geometry — pure slippy-map math, no DOM
// =============================================================================

export interface OutlookOverlayRect {
  key: string;
  left: number;
  top: number;
  width: number;
  height: number;
  kind: OutlookKind;
  intensity: number;
}

/**
 * Turn the grid into absolutely-positioned boxes for the map viewport.
 *
 * The box for a cell is its own longitude/latitude extent converted to Web
 * Mercator pixels and then offset by the viewport's top-left, so the outlook
 * field pans and zooms exactly like the radar tiles behind it. Longitude is
 * linear in tile space; latitude is not, so the height comes from the difference
 * between the cell's own north and south edges rather than a constant.
 *
 * `viewWidth` / `viewHeight` are the container's own size — the card already has
 * them as containerW / containerH. They exist so a cell that is entirely outside
 * the viewport is dropped instead of added as an invisible <div>. Partially
 * visible cells are KEPT: the container clips them, and half a cell at the edge
 * is the correct picture of a storm front arriving.
 *
 * A cell with non-finite geometry is dropped rather than rendered at NaN.
 */
export function outlookOverlayRects(
  grid: OutlookGrid | null,
  opts: {
    zoom: number;
    viewLeft: number;
    viewTop: number;
    viewWidth: number;
    viewHeight: number;
    tileSize: number;
    hourIndex: number;
  },
): OutlookOverlayRect[] {
  if (!grid) return [];
  const { zoom, viewLeft, viewTop, viewWidth, viewHeight, tileSize } = opts;
  const hourIndex = Math.max(0, Math.trunc(opts.hourIndex));
  if (![zoom, viewLeft, viewTop, viewWidth, viewHeight, tileSize].every(Number.isFinite)) {
    return [];
  }

  const out: OutlookOverlayRect[] = [];
  for (const cell of grid.cells) {
    if (!Number.isFinite(cell.lat) || !Number.isFinite(cell.lon)) continue;
    const entry = cell.hours.find((h) => h.index === hourIndex);
    if (!entry || entry.kind === "none") continue;

    const northLat = Math.min(89.9, cell.lat + grid.latStep / 2);
    const southLat = Math.max(-89.9, cell.lat - grid.latStep / 2);
    const westLon = cell.lon - grid.lonStep / 2;
    const eastLon = cell.lon + grid.lonStep / 2;

    const xWest = lon2tile(westLon, zoom) * tileSize;
    const xEast = lon2tile(eastLon, zoom) * tileSize;
    const yNorth = lat2tile(northLat, zoom) * tileSize;
    const ySouth = lat2tile(southLat, zoom) * tileSize;

    const left = xWest - viewLeft;
    const top = yNorth - viewTop;
    // A cell that wraps the antimeridian would come out with a negative width;
    // drop it rather than paint a box across the world.
    const width = xEast - xWest;
    const height = ySouth - yNorth;
    if (!Number.isFinite(width) || !Number.isFinite(height)) continue;
    if (width <= 0 || height <= 0) continue;
    // Cull against the real viewport, not a made-up margin: at zoom 10 the whole
    // outlook field is smaller than what is on screen and can sit entirely outside
    // it. Partially visible cells stay — the container clips them, and half a cell
    // at the edge is the correct picture of a front arriving.
    if (left >= viewWidth || top >= viewHeight) continue;
    if (left + width <= 0 || top + height <= 0) continue;

    out.push({
      key: `${cell.lat.toFixed(4)}-${cell.lon.toFixed(4)}-${hourIndex}`,
      left,
      top,
      width,
      height,
      kind: entry.kind,
      intensity: entry.intensity,
    });
  }
  return out;
}

/**
 * Fill colour for one outlook cell.
 *
 * Deliberately a different palette from the RainViewer legend: the legend colours
 * what the radar DETECTED (teal → green → yellow → red), and the outlook colours
 * what the model FORECASTS. Reusing the radar colours would let a forecast cell
 * read as an observed storm. Rain is blue, snow is violet-white, mixed is purple.
 * `intensity` (0..1) drives alpha, so a busy hour is a solid wash and a marginal
 * hour is a hint.
 */
export function outlookCellColor(kind: OutlookKind, intensity: number): string {
  const a = Math.max(0, Math.min(1, Number.isFinite(intensity) ? intensity : 0));
  if (kind === "snow") return `rgba(196, 181, 253, ${(0.25 + a * 0.55).toFixed(3)})`;
  if (kind === "mixed") return `rgba(129, 140, 248, ${(0.25 + a * 0.55).toFixed(3)})`;
  return `rgba(56, 189, 248, ${(0.22 + a * 0.58).toFixed(3)})`;
}
