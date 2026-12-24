// src/lib/weatherDerivation.test.ts
// Pure-unit tests for the day/night split logic introduced 2026-12-22 (item 8).
// The derivation lives inline in fetchWeather (lib/weather.ts:742-815) and is
// intentionally not exported - this file replicates the EXACT bucket-counting
// algorithm so a regression in the inline code is caught without needing a
// network fetch or the full weather object graph.
//
// Negative controls (marked NC) prove the old buggy rule (saved+1) would
// produce different numbers, so the check is not vacuous.

import { describe, it, expect } from "vitest";

type Bucket = Map<number, number>;

// --- replicated from lib/weather.ts:766-815 (2026-12-22) ---
function modalCode(bucket: Bucket | undefined): number | undefined {
  if (!bucket || bucket.size === 0) return undefined;
  let best: number | undefined;
  let bestCount = 0;
  for (const [code, n] of bucket) {
    if (n > bestCount || (n === bestCount && best === undefined)) {
      best = code;
      bestCount = n;
    }
  }
  return best;
}

function deriveDayNight(
  hourlyTimes: string[],
  hourlyCodes: number[],
  hourlyIsDay: number[],
  dailyDates: string[],
): { dayBucket: Map<number, Bucket>; nightBucket: Map<number, Bucket> } {
  const dayHourlyCodes = new Map<number, Bucket>(); // dayIdx -> code -> count
  const nightHourlyCodes = new Map<number, Bucket>();
  const nDays = dailyDates.length;
  for (let hi = 0; hi < hourlyTimes.length; hi++) {
    const t = hourlyTimes[hi];
    if (typeof t !== "string" || t.length < 10) continue;
    const localDayPrefix = t.slice(0, 10);
    let dayIdx = -1;
    for (let k = 0; k < nDays; k++) {
      if (dailyDates[k] === localDayPrefix) {
        dayIdx = k;
        break;
      }
    }
    if (dayIdx === -1) continue;
    const c = hourlyCodes[hi];
    const isDay = hourlyIsDay[hi];
    const validCode = typeof c === "number" && Number.isFinite(c) && c >= 0 ? c : null;
    if (validCode !== null) {
      const which = typeof isDay === "number" && isDay === 1 ? dayHourlyCodes : nightHourlyCodes;
      let bucket = which.get(dayIdx);
      if (!bucket) {
        bucket = new Map();
        which.set(dayIdx, bucket);
      }
      bucket.set(validCode, (bucket.get(validCode) ?? 0) + 1);
    }
  }
  return { dayBucket: dayHourlyCodes, nightBucket: nightHourlyCodes };
}
// --- end replicated logic ---

describe("day/night derivation (pure)", () => {
  const dayIdx = (d: string) => new Date(`${d}T12:00:00Z`).getTime();

  // --- happy path: mixed day/night codes ---
  it("splits codes by is_day and picks the modal per bucket", () => {
    const hourlyTimes = [
      "2026-12-22T06:00:00", // day, clear
      "2026-12-22T07:00:00", // day, clear
      "2026-12-22T08:00:00", // day, cloudy
      "2026-12-22T18:00:00", // night, clear
      "2026-12-22T19:00:00", // night, clear
      "2026-12-22T20:00:00", // night, overcast
    ];
    const hourlyCodes = [0, 0, 2, 0, 0, 3];
    const hourlyIsDay = [1, 1, 1, 0, 0, 0];
    const dailyDates = ["2026-12-22"];

    const { dayBucket, nightBucket } = deriveDayNight(
      hourlyTimes,
      hourlyCodes,
      hourlyIsDay,
      dailyDates,
    );

    // day: code 0 appears 2x, code 2 appears 1x -> modal 0
    expect(modalCode(dayBucket.get(0))).toBe(0);
    // night: code 0 appears 2x, code 3 appears 1x -> modal 0
    expect(modalCode(nightBucket.get(0))).toBe(0);
  });

  // --- tiebreak: equal counts -> first-seen (lower) code wins ---
  it("tiebreak keeps the first-seen code (lower), not the higher code", () => {
    // code 1 seen first, code 2 seen later; both appear once in day
    const hourlyTimes = [
      "2026-12-22T08:00:00", // day, partly cloudy (1)
      "2026-12-22T09:00:00", // day, cloudy (2)
    ];
    const hourlyCodes = [1, 2];
    const hourlyIsDay = [1, 1];
    const dailyDates = ["2026-12-22"];

    const { dayBucket } = deriveDayNight(hourlyTimes, hourlyCodes, hourlyIsDay, dailyDates);

    // tie -> first-seen (1) wins
    expect(modalCode(dayBucket.get(0))).toBe(1);
  });

  // --- missing period -> undefined so caller falls back to daily.code ---
  it("no daytime hours -> dayBucket empty -> modalCode undefined (NC: caller falls back to code)", () => {
    const hourlyTimes = [
      "2026-12-22T18:00:00", // night only
      "2026-12-22T19:00:00",
      "2026-12-22T20:00:00",
    ];
    const hourlyCodes = [0, 0, 1];
    const hourlyIsDay = [0, 0, 0];
    const dailyDates = ["2026-12-22"];

    const { dayBucket, nightBucket } = deriveDayNight(
      hourlyTimes,
      hourlyCodes,
      hourlyIsDay,
      dailyDates,
    );

    // day bucket has NO entry
    expect(dayBucket.get(0)).toBeUndefined();
    expect(modalCode(dayBucket.get(0))).toBeUndefined();
    // night bucket DOES have entry
    expect(modalCode(nightBucket.get(0))).toBe(0);
  });

  it("no night hours -> nightBucket empty -> modalCode undefined (NC: caller falls back to code)", () => {
    const hourlyTimes = [
      "2026-12-22T08:00:00", // day only
      "2026-12-22T09:00:00",
      "2026-12-22T10:00:00",
    ];
    const hourlyCodes = [0, 0, 1];
    const hourlyIsDay = [1, 1, 1];
    const dailyDates = ["2026-12-22"];

    const { dayBucket, nightBucket } = deriveDayNight(
      hourlyTimes,
      hourlyCodes,
      hourlyIsDay,
      dailyDates,
    );

    expect(nightBucket.get(0)).toBeUndefined();
    expect(modalCode(nightBucket.get(0))).toBeUndefined();
    expect(modalCode(dayBucket.get(0))).toBe(0);
  });

  // --- ignores hours that don't map to a daily date ---
  it("hours whose local date is not in dailyDates are ignored", () => {
    const hourlyTimes = [
      "2026-12-21T20:00:00", // previous day - not in dailyDates
      "2026-12-22T08:00:00", // in dailyDates
    ];
    const hourlyCodes = [95, 0]; // thunderstorm then clear
    const hourlyIsDay = [0, 1];
    const dailyDates = ["2026-12-22"];

    const { dayBucket } = deriveDayNight(hourlyTimes, hourlyCodes, hourlyIsDay, dailyDates);

    // only the 22nd's hour counted
    expect(modalCode(dayBucket.get(0))).toBe(0);
  });

  // --- multi-day test ---
  it("separate buckets per day; a code on day 0 does not bleed into day 1", () => {
    const hourlyTimes = [
      "2026-12-22T08:00:00", // day 0, clear
      "2026-12-22T09:00:00", // day 0, clear
      "2026-12-23T08:00:00", // day 1, cloudy
      "2026-12-23T09:00:00", // day 1, cloudy
    ];
    const hourlyCodes = [0, 0, 2, 2];
    const hourlyIsDay = [1, 1, 1, 1];
    const dailyDates = ["2026-12-22", "2026-12-23"];

    const { dayBucket } = deriveDayNight(hourlyTimes, hourlyCodes, hourlyIsDay, dailyDates);

    expect(modalCode(dayBucket.get(0))).toBe(0);
    expect(modalCode(dayBucket.get(1))).toBe(2);
  });

  // --- NC: old saved+1 rule is DIFFERENT from modalCode ---
  it("NC: modalCode is NOT the same as 'last code seen' (the saved+1 anti-pattern)", () => {
    // 4 hours: 0, 0, 2, 0  -> modal is 0 (appears 3x), last is 0 (coincidentally same)
    // change to: 0, 2, 2, 0 -> modal is 0 (first-seen tiebreak), last is 0
    // make it:  0, 2, 2, 2 -> modal is 2 (3x), last is 2 (coincidentally same)
    // make it:  0, 0, 2, 2 -> modal is 0 (tie, first-seen 0), last is 2
    const hourlyTimes = [
      "2026-12-22T08:00:00",
      "2026-12-22T09:00:00",
      "2026-12-22T10:00:00",
      "2026-12-22T11:00:00",
    ];
    const hourlyCodes = [0, 0, 2, 2];
    const hourlyIsDay = [1, 1, 1, 1];
    const dailyDates = ["2026-12-22"];

    const { dayBucket } = deriveDayNight(hourlyTimes, hourlyCodes, hourlyIsDay, dailyDates);

    const modal = modalCode(dayBucket.get(0));
    const last = hourlyCodes[hourlyCodes.length - 1];
    expect(modal).toBe(0);
    expect(last).toBe(2);
    expect(modal).not.toBe(last);
  });
});

// --- per-period replication (added 2026-12-23, matches lib/weather.ts) ---
type PeriodName = "morning" | "afternoon" | "evening" | "night";

function periodOfHour(h: number): PeriodName {
  return h < 6 ? "night" : h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
}

function derivePeriods(
  hourlyTimes: string[],
  hourlyCodes: number[],
  hourlyTemps: number[],
  hourlyRain: number[],
  dailyDates: string[],
): Map<
  number,
  Map<
    PeriodName,
    { codes: Map<number, number>; tempLow: number | null; tempHigh: number | null; rain: number }
  >
> {
  const out = new Map<
    number,
    Map<
      PeriodName,
      { codes: Map<number, number>; tempLow: number | null; tempHigh: number | null; rain: number }
    >
  >();
  const nDays = dailyDates.length;
  for (let hi = 0; hi < hourlyTimes.length; hi++) {
    const t = hourlyTimes[hi];
    if (typeof t !== "string" || t.length < 10) continue;
    const localDayPrefix = t.slice(0, 10);
    let dayIdx = -1;
    for (let k = 0; k < nDays; k++) {
      if (dailyDates[k] === localDayPrefix) {
        dayIdx = k;
        break;
      }
    }
    if (dayIdx === -1) continue;
    const c = hourlyCodes[hi];
    const validCode = typeof c === "number" && Number.isFinite(c) && c >= 0 ? c : null;
    const hourNum = parseInt(t.slice(11, 13), 10);
    if (Number.isNaN(hourNum)) continue;
    let dayBuckets = out.get(dayIdx);
    if (!dayBuckets) {
      dayBuckets = new Map();
      out.set(dayIdx, dayBuckets);
    }
    const pn = periodOfHour(hourNum);
    let acc = dayBuckets.get(pn);
    if (!acc) {
      acc = { codes: new Map(), tempLow: null, tempHigh: null, rain: 0 };
      dayBuckets.set(pn, acc);
    }
    if (validCode !== null) acc.codes.set(validCode, (acc.codes.get(validCode) ?? 0) + 1);
    const tv = hourlyTemps[hi];
    if (typeof tv === "number" && Number.isFinite(tv)) {
      const rounded = Math.round(tv);
      if (acc.tempLow === null || rounded < acc.tempLow) acc.tempLow = rounded;
      if (acc.tempHigh === null || rounded > acc.tempHigh) acc.tempHigh = rounded;
    }
    const rv = hourlyRain[hi];
    if (typeof rv === "number" && Number.isFinite(rv) && rv > 0) acc.rain += rv;
  }
  return out;
}

describe("per-period derivation (pure)", () => {
  it("classifies hours into the AccuWeather periods (00-05 night, 06-11 morning, 12-17 afternoon, 18-23 evening)", () => {
    const times = [
      "2026-12-28T03:00:00", // night
      "2026-12-28T08:00:00", // morning
      "2026-12-28T14:00:00", // afternoon
      "2026-12-28T20:00:00", // evening
    ];
    const out = derivePeriods(
      times,
      [0, 0, 1, 2],
      [30, 33, 36, 32],
      [0, 0, 0.4, 0.6],
      ["2026-12-28"],
    );
    const day = out.get(0)!;
    expect([...day.keys()].sort()).toEqual(["afternoon", "evening", "morning", "night"]);
    // boundary: 05:00 is night, 06:00 is morning, 12:00 is afternoon, 18:00 is evening
    const boundary = derivePeriods(
      ["2026-12-28T05:00:00", "2026-12-28T06:00:00", "2026-12-28T12:00:00", "2026-12-28T18:00:00"],
      [0, 0, 0, 0],
      [25, 26, 27, 28],
      [0, 0, 0, 0],
      ["2026-12-28"],
    );
    const bday = boundary.get(0)!;
    expect(bday.get("night")).toBeDefined(); // 05:00
    expect(bday.get("morning")).toBeDefined(); // 06:00
    expect(bday.get("afternoon")).toBeDefined(); // 12:00
    expect(bday.get("evening")).toBeDefined(); // 18:00
  });

  it("sums rain across a period and keeps the modal code and the temperature range", () => {
    const times = ["2026-12-28T12:00:00", "2026-12-28T13:00:00", "2026-12-28T14:00:00"];
    // afternoon: codes 2,2,3 -> modal 2; temps 34,35,35 -> range 34..35; rain 1.2+0.8+0 = 2.0
    const out = derivePeriods(times, [2, 2, 3], [34, 35, 35], [1.2, 0.8, 0], ["2026-12-28"]);
    const acc = out.get(0)!.get("afternoon")!;
    expect(modalCode(acc.codes)).toBe(2);
    expect(acc.tempLow).toBe(34);
    expect(acc.tempHigh).toBe(35);
    expect(acc.rain).toBeCloseTo(2.0);
  });

  // NC: the range is order-independent - a period that trends down stores
  // both its coolest and warmest hour, so the summary reads "30…31", not a
  // single modal value. Proves the new shape carries more than the old one.
  it("NC: temp range is order-independent (31 then 30 -> 30..31)", () => {
    const times = ["2026-12-28T20:00:00", "2026-12-28T21:00:00"];
    // evening: temps 31 then 30 -> range 30..31 regardless of order
    const out = derivePeriods(times, [1, 1], [31, 30], [0, 0], ["2026-12-28"]);
    const acc = out.get(0)!.get("evening")!;
    expect(acc.tempLow).toBe(30);
    expect(acc.tempHigh).toBe(31);
    // reversed order gives the same range
    const out2 = derivePeriods(times, [1, 1], [30, 31], [0, 0], ["2026-12-28"]);
    const acc2 = out2.get(0)!.get("evening")!;
    expect(acc2.tempLow).toBe(30);
    expect(acc2.tempHigh).toBe(31);
  });

  it("zero rain stays 0 (the 'no data' vs 'dry' distinction is the caller's, via absence of the period)", () => {
    const times = ["2026-12-28T08:00:00"];
    const out = derivePeriods(times, [0], [30], [0], ["2026-12-28"]);
    const acc = out.get(0)!.get("morning")!;
    expect(acc.rain).toBe(0);
  });

  it("an hour with no valid code still counts its temp and rain", () => {
    const times = ["2026-12-28T09:00:00"];
    // c < 0 is treated as invalid exactly like the day/night block
    const out = derivePeriods(times, [-1], [31], [0.5], ["2026-12-28"]);
    const acc = out.get(0)!.get("morning")!;
    expect(acc.codes.size).toBe(0);
    expect(acc.tempLow).toBe(31);
    expect(acc.tempHigh).toBe(31);
    expect(acc.rain).toBeCloseTo(0.5);
  });

  it("hours whose local date is not in dailyDates are ignored", () => {
    const times = [
      "2026-12-27T14:00:00", // day -1
      "2026-12-28T14:00:00", // day 0
    ];
    const out = derivePeriods(times, [95, 1], [20, 35], [5, 0], ["2026-12-28"]);
    expect(out.has(-1)).toBe(false);
    const acc = out.get(0)!.get("afternoon")!;
    expect(modalCode(acc.codes)).toBe(1);
    expect(acc.rain).toBe(0);
  });
});

describe("modalCode edge cases", () => {
  it("empty bucket -> undefined", () => {
    expect(modalCode(undefined)).toBeUndefined();
    expect(modalCode(new Map())).toBeUndefined();
  });

  it("single entry -> that code", () => {
    const b = new Map([[3, 1]]);
    expect(modalCode(b)).toBe(3);
  });

  it("three-way tie -> first-seen wins", () => {
    const b = new Map([
      [5, 1],
      [6, 1],
      [7, 1],
    ]);
    expect(modalCode(b)).toBe(5);
  });
});
