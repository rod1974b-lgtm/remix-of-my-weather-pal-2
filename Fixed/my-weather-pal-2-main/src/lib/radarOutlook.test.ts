import { describe, it, expect } from "vitest";
import {
  classifyHour,
  summariseOutlook,
  outlookGridCoords,
  validateOutlookGridPayload,
  outlookOverlayRects,
  outlookCellColor,
  PROB_FLOOR,
  type OutlookGrid,
} from "./radarOutlook";
import type { Weather } from "./weather";
import { lat2tile, lon2tile } from "./rainViewer";

type HourlyEntry = Weather["hourly"][number];

/** Build a forecast hour. Amounts are optional on purpose — see the old-cache test. */
function hour(over: Partial<HourlyEntry> & { code?: number; precipProb?: number }): HourlyEntry {
  return {
    time: "2026-12-20T18:00",
    temp: 28,
    code: 0,
    precipProb: 0,
    pop: 0,
    ...over,
  };
}

describe("radarOutlook", () => {
  describe("classifyHour — what falls out of the sky", () => {
    it("calls a rain code rain", () => {
      for (const code of [51, 53, 55, 61, 63, 65, 80, 81, 82]) {
        expect(classifyHour(hour({ code, precipProb: 60 })).kind).toBe("rain");
      }
    });

    it("calls the snow codes snow", () => {
      for (const code of [71, 73, 75, 76, 77, 85, 86]) {
        expect(classifyHour(hour({ code, precipProb: 60 })).kind).toBe("snow");
      }
    });

    it("calls a thunderstorm rain, not snow — matching describe()'s 'Thunderstorm' label", () => {
      // 95/96/99 are labelled "Thunderstorm" by lib/weather.ts describe(). The
      // outlook must not introduce a fourth word for the same hour.
      for (const code of [95, 96, 99]) {
        expect(classifyHour(hour({ code, precipProb: 80 })).kind).toBe("rain");
      }
    });

    it("calls freezing drizzle/rain rain, not snow — matching describe()", () => {
      // 56/57/66/67 are "Freezing Drizzle"/"Freezing Rain". Frozen on the ground,
      // liquid on the way down. An earlier draft of this file put them in the snow
      // bucket, which made the word ("Snow"), the icon (🌧 Freezing Rain) and the
      // overlay disagree about one hour. This is the test that keeps it fixed.
      for (const code of [56, 57, 66, 67]) {
        expect(classifyHour(hour({ code, precipProb: 70 })).kind).toBe("rain");
      }
    });

    it("does NOT call a snow hour 'mixed' just because precipitation is non-zero", () => {
      // The measured behaviour of the API, captured live 2026-12-20 (Reykjavik):
      //   22:00 code 71  precip 0.1 mm   snowfall 0.07 cm
      //   23:00 code 71  precip 0.2 mm   snowfall 0.14 cm
      //   00:00 code 73  precip 0.4 mm   snowfall 0.21 cm   (imperial mirror: 0.004 / 0.028 in)
      // `precipitation` is the water equivalent and already includes the snow, at
      // roughly 1.4-2.1x the snowfall figure. An earlier draft treated any liquid
      // amount as a liquid signal, which would have labelled EVERY snow hour on
      // the planet "Rain & Snow". These are the numbers from the real response.
      const reyk = [
        { code: 71, precipProb: 62, precipitation: 0.1, snowfall: 0.07 },
        { code: 71, precipProb: 64, precipitation: 0.2, snowfall: 0.14 },
        { code: 73, precipProb: 70, precipitation: 0.4, snowfall: 0.21 },
        { code: 71, precipProb: 66, precipitation: 0.3, snowfall: 0.14 },
      ];
      for (const h of reyk) {
        expect(classifyHour(hour(h), "metric").kind).toBe("snow");
      }
      // Imperial answers the same weather in inches: 0.004 in precip + 0.028 in snow.
      expect(
        classifyHour(
          hour({ code: 71, precipProb: 62, precipitation: 0.004, snowfall: 0.028 }),
          "imperial",
        ).kind,
      ).toBe("snow");
    });

    it("reports mixed when a LIQUID code is paired with a real snowfall", () => {
      expect(
        classifyHour(hour({ code: 61, precipProb: 70, precipitation: 2, snowfall: 1.5 })).kind,
      ).toBe("mixed");
    });

    it("trusts a snowfall amount even when the WMO code is liquid", () => {
      // Borderline temperature: code says rain, the snow field says 3 cm.
      const r = classifyHour(hour({ code: 61, precipProb: 60, precipitation: 0, snowfall: 3 }));
      expect(r.kind).toBe("mixed");
    });

    it("classifies nothing on a clear hour", () => {
      expect(classifyHour(hour({ code: 0, precipProb: 5 })).kind).toBe("none");
      expect(classifyHour(hour({ code: 2, precipProb: 10 })).kind).toBe("none");
    });

    it("falls back to the card's own probability floor when the code is dry", () => {
      // Code 1 (Mostly Clear) but a 40 % chance: this card has always treated
      // >= 35 % as "expected", and that behaviour is kept, not tightened.
      expect(PROB_FLOOR).toBe(35);
      expect(classifyHour(hour({ code: 1, precipProb: PROB_FLOOR })).kind).toBe("rain");
      expect(classifyHour(hour({ code: 1, precipProb: PROB_FLOOR - 1 })).kind).toBe("none");
    });

    it("treats an hour with no data at all as none, not NaN", () => {
      expect(classifyHour(undefined).kind).toBe("none");
      expect(classifyHour(undefined).intensity).toBe(0);
      const broken = hour({ code: Number.NaN, precipProb: Number.NaN });
      expect(classifyHour(broken).kind).toBe("none");
    });

    it("reads an OLD cached forecast that has no amount fields (added 2026-12-20)", () => {
      // Weather objects are cached in localStorage. Anything cached before this
      // round has no `precipitation` / `snowfall` keys at all. Classification must
      // still work from the code alone — this is the negative control for the type
      // change: without it, a returning user's cached forecast would render nothing.
      const oldCacheEntry = {
        time: "2026-12-20T18:00",
        temp: 30,
        code: 71,
        precipProb: 65,
        pop: 65,
        is_day: 1,
      } as HourlyEntry;
      expect(classifyHour(oldCacheEntry).kind).toBe("snow");
      const summary = summariseOutlook([oldCacheEntry, oldCacheEntry], "metric", 6);
      expect(summary.first?.kind).toBe("snow");
      expect(summary.snowHours).toBe(2);
    });

    it("uses unit-appropriate amount floors", () => {
      // 0.05 is meaningful in mm, and meaningful in inches too — but 0.05 in is
      // 1.27 mm, so the two units cannot share one threshold.
      expect(classifyHour(hour({ code: 0, precipProb: 0, precipitation: 0.2 })).kind).toBe("rain");
      expect(classifyHour(hour({ code: 0, precipProb: 0, precipitation: 0.05 })).kind).toBe("none");
      expect(
        classifyHour(hour({ code: 0, precipProb: 0, precipitation: 0.2 }), "imperial").kind,
      ).toBe("rain");
      // Snow: 0.5 cm counts; 0.5 in counts too (it is larger).
      expect(classifyHour(hour({ code: 0, precipProb: 0, snowfall: 0.5 })).kind).toBe("snow");
      expect(classifyHour(hour({ code: 0, precipProb: 0, snowfall: 0.001 }), "imperial").kind).toBe(
        "none",
      );
    });

    it("keeps intensity inside 0..1 and zero for a dry hour", () => {
      const heavy = classifyHour(
        hour({ code: 82, precipProb: 100, precipitation: 90, snowfall: 40 }),
        "metric",
      );
      expect(heavy.intensity).toBe(1);
      const dry = classifyHour(hour({ code: 0, precipProb: 0 }));
      expect(dry.intensity).toBe(0);
      const faint = classifyHour(hour({ code: 61, precipProb: 12 }));
      expect(faint.intensity).toBeGreaterThanOrEqual(0.12);
      expect(faint.intensity).toBeLessThanOrEqual(1);
    });
  });

  describe("summariseOutlook", () => {
    const week: HourlyEntry[] = [
      hour({ time: "2026-12-20T17:00", code: 1, precipProb: 10 }),
      hour({ time: "2026-12-20T18:00", code: 61, precipProb: 55, precipitation: 3.2 }),
      hour({ time: "2026-12-20T19:00", code: 71, precipProb: 80, snowfall: 2 }),
      hour({ time: "2026-12-20T20:00", code: 0, precipProb: 5 }),
      hour({ time: "2026-12-20T21:00", code: 63, precipProb: 90, precipitation: 12 }),
      hour({ time: "2026-12-20T22:00", code: 85, precipProb: 40, snowfall: 1 }),
      hour({ time: "2026-12-20T23:00", code: 61, precipProb: 99, precipitation: 20 }),
    ];

    it("takes at most the requested window", () => {
      expect(summariseOutlook(week, "metric", 6).hours.length).toBe(6);
      expect(summariseOutlook(week, "metric", 3).hours.length).toBe(3);
      expect(summariseOutlook(week, "metric", 99).hours.length).toBe(7);
    });

    it("indexes hours from 0 so the caller's 'now' is index 0", () => {
      const s = summariseOutlook(week, "metric", 6);
      expect(s.hours[0]?.index).toBe(0);
      expect(s.hours[5]?.index).toBe(5);
      expect(s.hours[5]?.time).toBe("2026-12-20T22:00");
      // The 7th entry is outside the window and must not appear.
      expect(s.hours.some((h) => h.time === "2026-12-20T23:00")).toBe(false);
    });

    it("picks the EARLIEST expected hour as `first` (the headline)", () => {
      const s = summariseOutlook(week, "metric", 6);
      expect(s.first?.index).toBe(1);
      expect(s.first?.kind).toBe("rain");
    });

    it("picks the busiest hour as `strongest`, not the first", () => {
      const s = summariseOutlook(week, "metric", 6);
      // index 4 is 90 % with 12 mm; index 2 is snow at 45 % with 2 cm. Busier,
      // and it is not the earliest — which is the point of a separate `strongest`.
      expect(s.first?.index).toBe(1);
      expect(s.strongest?.index).toBe(4);
    });

    it("counts rain, snow and mixed hours separately", () => {
      const s = summariseOutlook(week, "metric", 6);
      expect(s.rainHours).toBe(2); // 18:00 and 21:00
      expect(s.snowHours).toBe(2); // 19:00 and 22:00
      expect(s.mixedHours).toBe(0);
    });

    it("returns an empty summary — not null, not a crash — for missing input", () => {
      for (const bad of [undefined, null, [], "nope", {}]) {
        const s = summariseOutlook(bad as unknown as HourlyEntry[] | undefined, "metric", 6);
        expect(s.hours).toEqual([]);
        expect(s.first).toBeNull();
        expect(s.strongest).toBeNull();
        expect(s.rainHours + s.snowHours + s.mixedHours).toBe(0);
      }
    });

    it("normalises an unknown unit to metric rather than breaking thresholds", () => {
      for (const weird of [undefined, null, "METRIC", "Kelvin", 42, "imperial "]) {
        const s = summariseOutlook([hour({ code: 61, precipProb: 60 })], weird, 6);
        expect(["metric", "imperial"]).toContain(s.unit);
        expect(s.first?.kind).toBe("rain");
      }
      expect(summariseOutlook([], "imperial", 6).unit).toBe("imperial");
    });
  });

  describe("outlookGridCoords — the map sample", () => {
    it("samples a 5x5 field centred on the city", () => {
      const pts = outlookGridCoords(13.7563, 100.5018);
      expect(pts.length).toBe(25);
      const lats = pts.map((p) => p.lat);
      const lons = pts.map((p) => p.lon);
      // Centred: the city sits in the middle of the sampled box.
      expect(Math.max(...lats)).toBeGreaterThan(13.7563);
      expect(Math.min(...lats)).toBeLessThan(13.7563);
      expect(Math.max(...lons)).toBeGreaterThan(100.5018);
      expect(Math.min(...lons)).toBeLessThan(100.5018);
      // Coarse on purpose: the model's own cells are tens of km wide, and a finer
      // sample would look detailed while being fabricated.
      expect(Math.max(...lats) - Math.min(...lats)).toBeGreaterThan(2);
      expect(Math.max(...lons) - Math.min(...lons)).toBeGreaterThan(4);
    });

    it("refuses non-finite coordinates instead of sending NaN to the API", () => {
      expect(outlookGridCoords(NaN, 100.5)).toEqual([]);
      expect(outlookGridCoords(13.7, undefined as unknown as number)).toEqual([]);
    });

    it("keeps every sampled latitude inside the range Open-Meteo accepts", () => {
      // A city near the pole must not produce latitude 91.5 and lose the request.
      const pts = outlookGridCoords(89.5, 18.0);
      expect(pts.length).toBeGreaterThan(0);
      for (const p of pts) {
        expect(p.lat).toBeGreaterThanOrEqual(-90);
        expect(p.lat).toBeLessThanOrEqual(90);
      }
    });

    it("wraps longitude across the antimeridian instead of leaving the valid range", () => {
      const pts = outlookGridCoords(0, 179.5);
      for (const p of pts) {
        expect(p.lon).toBeGreaterThanOrEqual(-180);
        expect(p.lon).toBeLessThanOrEqual(180);
      }
    });
  });

  describe("validateOutlookGridPayload — the response gate", () => {
    const goodCell = (lat: number, lon: number) => ({
      latitude: lat,
      longitude: lon,
      hourly: {
        time: ["2026-12-20T18:00", "2026-12-20T19:00"],
        weather_code: [61, 71],
        precipitation_probability: [70, 40],
        precipitation: [2.5, 0],
        snowfall: [0, 3],
      },
    });

    it("accepts the array shape Open-Meteo actually returns for many locations", () => {
      const cells = validateOutlookGridPayload([goodCell(13.8, 100.5), goodCell(13.6, 100.7)], {
        unit: "metric",
        hoursAhead: 2,
      });
      expect(cells).not.toBeNull();
      expect(cells?.length).toBe(2);
      expect(cells?.[0]?.hours[0]?.kind).toBe("rain");
      // The second hour of that cell is code 71 with 3 cm of snow.
      expect(cells?.[0]?.hours[1]?.kind).toBe("snow");
      expect(cells?.[0]?.lat).toBe(13.8);
    });

    it("rejects anything that is not an array of usable locations", () => {
      for (const bad of [null, undefined, "[]", {}, [], [null], [{}], [{ hourly: {} }]]) {
        expect(validateOutlookGridPayload(bad, { unit: "metric", hoursAhead: 6 })).toBeNull();
      }
    });

    it("drops a malformed location but keeps the rest", () => {
      const cells = validateOutlookGridPayload([goodCell(13.8, 100.5), { latitude: 1 }, null], {
        unit: "metric",
        hoursAhead: 2,
      });
      expect(cells?.length).toBe(1);
    });

    it("clamps a nonsense hoursAhead instead of asking for the world", () => {
      const cells = validateOutlookGridPayload([goodCell(13.8, 100.5)], {
        unit: "metric",
        hoursAhead: 0,
      });
      expect(cells?.[0]?.hours.length).toBe(1);
    });
  });

  describe("outlookOverlayRects — placing the forecast on the map", () => {
    // The viewport the card actually uses. WeatherRadar centres the city in a
    // 460x300 box, so viewLeft/viewTop are the city's own tile position minus
    // half the box. Computed here with the same tile helpers the card uses
    // (lib/rainViewer.ts) rather than hard-coded numbers, so this also proves the
    // outlook and the tiles agree on where "here" is.
    const CITY_LAT = 13.7563;
    const CITY_LON = 100.5018;
    const VIEW = { tileSize: 256, zoom: 7 };
    const centered = (zoom = VIEW.zoom) => ({
      zoom,
      tileSize: VIEW.tileSize,
      viewWidth: 460,
      viewHeight: 300,
      viewLeft: lon2tile(CITY_LON, zoom) * VIEW.tileSize - 230,
      viewTop: lat2tile(CITY_LAT, zoom) * VIEW.tileSize - 150,
    });
    const grid: OutlookGrid = {
      cells: [
        {
          lat: 13.7563,
          lon: 100.5018,
          hours: [
            {
              index: 0,
              time: "2026-12-20T18:00",
              kind: "rain",
              precipProb: 70,
              temp: null,
              precipitation: 3,
              snowfall: 0,
              code: 61,
              intensity: 0.7,
            },
            {
              index: 1,
              time: "2026-12-20T19:00",
              kind: "none",
              precipProb: 0,
              temp: null,
              precipitation: 0,
              snowfall: null,
              code: 0,
              intensity: 0,
            },
          ],
        },
      ],
      lonStep: 1.125,
      latStep: 0.75,
      north: 15.2563,
      west: 98.2518,
      cols: 5,
      rows: 5,
      unit: "metric",
      hoursAhead: 2,
      fetchedAt: Date.now(),
    };

    it("produces a real, finite box at the card's default zoom", () => {
      const rects = outlookOverlayRects(grid, { ...centered(7), hourIndex: 0 });
      expect(rects.length).toBe(1);
      const r = rects[0];
      expect(r).toBeDefined();
      expect(Number.isFinite(r?.left)).toBe(true);
      expect(Number.isFinite(r?.top)).toBe(true);
      expect(r!.width).toBeGreaterThan(0);
      expect(r!.height).toBeGreaterThan(0);
      // At zoom 7 a 0.75° tall cell is a visible patch, not a hairline.
      expect(r!.height).toBeGreaterThan(10);
      // The cell is centred on the city, so it must straddle the city marker
      // (which the card draws at the viewport centre, 230/150).
      expect(r!.left).toBeLessThan(230);
      expect(r!.left + r!.width).toBeGreaterThan(230);
      expect(r!.top).toBeLessThan(150);
      expect(r!.top + r!.height).toBeGreaterThan(150);
    });

    it("drops hours with nothing expected, so a dry cell paints nothing", () => {
      const rects = outlookOverlayRects(grid, { ...centered(7), hourIndex: 1 });
      expect(rects).toEqual([]);
    });

    it("drops a cell that is entirely off-screen, keeps one that is partly visible", () => {
      // Panned 1500 px east: the field (about 4° wide) is well past the right edge
      // of a 460 px viewport, so nothing should be added to the DOM.
      const far = centered(7);
      const offscreen = outlookOverlayRects(grid, {
        ...far,
        viewLeft: far.viewLeft + 1500,
        hourIndex: 0,
      });
      expect(offscreen).toEqual([]);

      // Panned only 250 px: the cell is clipped but still partly on screen, and
      // that is the correct picture of a front arriving from the side.
      const partial = outlookOverlayRects(grid, {
        ...far,
        viewLeft: far.viewLeft + 250,
        hourIndex: 0,
      });
      expect(partial.length).toBe(1);
      expect(partial[0]!.left).toBeLessThan(460);
    });

    it("returns nothing for a null grid (a failed fetch must not paint)", () => {
      expect(outlookOverlayRects(null, { ...centered(7), hourIndex: 0 })).toEqual([]);
    });

    it("returns nothing when the viewport numbers are not finite", () => {
      expect(outlookOverlayRects(grid, { ...centered(7), zoom: NaN, hourIndex: 0 })).toEqual([]);
      expect(
        outlookOverlayRects(grid, { ...centered(7), viewLeft: Infinity, hourIndex: 0 }),
      ).toEqual([]);
      expect(outlookOverlayRects(grid, { ...centered(7), viewWidth: NaN, hourIndex: 0 })).toEqual(
        [],
      );
    });

    it("moves with the viewport: panning changes left/top, not size", () => {
      const base = outlookOverlayRects(grid, { ...centered(7), hourIndex: 0 })[0];
      const view = centered(7);
      const panned = outlookOverlayRects(grid, {
        ...view,
        viewLeft: view.viewLeft + 100,
        viewTop: view.viewTop + 60,
        hourIndex: 0,
      })[0];
      expect(base).toBeDefined();
      expect(panned?.left).toBe((base?.left ?? 0) - 100);
      expect(panned?.top).toBe((base?.top ?? 0) - 60);
      expect(panned?.width).toBe(base?.width);
      expect(panned?.height).toBe(base?.height);
    });

    it("shrinks with zoom: the same cell is smaller at zoom 4 than at zoom 7", () => {
      const wide = outlookOverlayRects(grid, { ...centered(7), hourIndex: 0 })[0];
      const far = outlookOverlayRects(grid, { ...centered(4), hourIndex: 0 })[0];
      expect(wide).toBeDefined();
      expect(far).toBeDefined();
      expect(far!.width).toBeLessThan(wide!.width);
      expect(far!.height).toBeLessThan(wide!.height);
    });
  });

  describe("outlookCellColor — forecast must not look like observation", () => {
    it("gives rain, snow and mixed three different colours", () => {
      const rain = outlookCellColor("rain", 0.7);
      const snow = outlookCellColor("snow", 0.7);
      const mixed = outlookCellColor("mixed", 0.7);
      expect(new Set([rain, snow, mixed]).size).toBe(3);
    });

    it("scales alpha with intensity and stays inside a legal rgba()", () => {
      for (const kind of ["rain", "snow", "mixed"] as const) {
        for (const i of [0, 0.5, 1, -3, 99, NaN]) {
          const c = outlookCellColor(kind, i);
          expect(c).toMatch(/^rgba\(\d{1,3}, \d{1,3}, \d{1,3}, 0?\.\d{3}\)$/);
          const alpha = Number(c.match(/, ([0-9.]+)\)$/)?.[1]);
          expect(alpha).toBeGreaterThanOrEqual(0);
          expect(alpha).toBeLessThanOrEqual(1);
        }
      }
    });
  });
});
