/**
 * weatherSafe.behavioural.test.ts
 *
 * WHY THIS FILE EXISTS SEPARATELY FROM weatherSafe.test.ts
 *   weatherSafe.test.ts checks each function's inputs and outputs. This file
 *   checks the two things that actually broke in production and that a
 *   per-function test cannot see:
 *
 *   1. THE NaN CONTRACT END TO END. The original V6 bug was `NaN°F`,
 *      `Feels like NaN°F` and `Humidity %` over Bangkok. Cause: the UI formats
 *      whatever normalizeWeather left in the object, and Math.round(undefined)
 *      is NaN. So the test that matters is not "toNum(undefined) === null" but
 *      "a payload with a missing or string-valued field, run through
 *      normalizeWeather and THEN through the formatters, can never print NaN".
 *      Every case below goes through both steps.
 *
 *   2. is_day STAYS UNKNOWN. The weather-data round (2026-12-16) removed the
 *      `?? 1` that used to stand in for a missing is_day. That regression was
 *      caught only after the first pass: with `?? 1`, night rendered as day and
 *      the UV advice was wrong while every per-function test stayed green. The
 *      rule is asserted here directly, in the shape the payload has.
 *
 * Written 2026-12-19. Before that this file was 0 bytes, which is itself a
 * failure mode: vitest 3.2.7 reports "No test suite found in file" for a test
 * file with no suite in it and the whole run exits 1. An empty placeholder
 * therefore breaks CI's Tests job - and deploy.yml is gated on CI.
 */

import { describe, expect, it } from "vitest";
import { fmtHumidity, fmtInt, fmtTemp, normalizeWeather, pickNum, toNum } from "./weatherSafe";

/**
 * What Open-Meteo actually sends for one city, in the shape the app receives:
 * `current` plus arrays. Field names vary by endpoint, which is the whole reason
 * weatherSafe exists. Values are deliberately a mix of numbers and strings.
 */
function payload(current: Record<string, unknown>) {
  return {
    latitude: 13.75,
    longitude: 100.5,
    current,
    hourly: [
      { time: "2026-12-19T12:00", temperature_2m: "31.4", weather_code: 3 },
      { time: "2026-12-19T18:00" },
    ],
    daily: [{ time: "2026-12-19", temp_max: 33.2, temp_min: "24.1", weather_code: 61 }],
  };
}

type Normalized = ReturnType<typeof payload> & { current: Record<string, unknown> };

function normalize(current: Record<string, unknown>, unit = "metric"): Normalized {
  return normalizeWeather(payload(current), unit) as Normalized;
}

describe("weatherSafe behavioural contract", () => {
  describe("1. no NaN reaches a formatted string", () => {
    // The production symptom: Bangkok showed NaN°F / Feels like NaN°F /
    // Humidity % because the field was undefined and the UI rounded it.
    it("a payload with no numeric weather fields at all still formats as dashes", () => {
      const n = normalize({ time: "2026-12-19T12:00" });
      expect(fmtTemp(n.current.temp as number | undefined)).toBe("--");
      expect(fmtTemp(n.current.feels as number | undefined)).toBe("--");
      expect(fmtHumidity(n.current.humidity as number | undefined)).toBe("--%");
      expect(fmtInt(n.current.uvIndex as number | undefined)).toBe("--");
    });

    it("numeric strings are coerced, so '31' renders as 31 and not NaN", () => {
      const n = normalize({
        temperature_2m: "31",
        relative_humidity_2m: "78.4",
        apparent_temperature: "33.6",
      });
      expect(fmtTemp(n.current.temp as number)).toBe("31");
      expect(fmtHumidity(n.current.humidity as number)).toBe("78%");
      expect(fmtTemp(n.current.feels as number)).toBe("34");
    });

    it("strings carrying units are parsed rather than rejected", () => {
      expect(fmtTemp(toNum("1013 hPa") as number)).toBe("1013");
      expect(fmtTemp(toNum("31°C") as number)).toBe("31");
      expect(toNum("not a number")).toBe(null);
    });

    it("a value that is present but not a number is not silently turned into 0", () => {
      // The trap Math.round walks straight into: Math.round(null) === 0, so a
      // missing reading would render as a real 0 degrees.
      const n = normalize({ temperature_2m: null, humidity: undefined });
      expect(fmtTemp(n.current.temp as number | null)).toBe("--");
      expect(fmtTemp(n.current.temp as number | null)).not.toBe("0");
      expect(fmtHumidity(n.current.humidity as number | undefined)).toBe("--%");
      expect(fmtHumidity(n.current.humidity as number | undefined)).not.toBe("0%");
    });
  });

  describe("2. is_day stays unknown when the source omits it", () => {
    // The 2026-12-16 regression. A `?? 1` here is what made night render as day.
    it("is_day is null, not 1, when no alias is present", () => {
      const n = normalize({ temperature_2m: 28 });
      expect(n.current.is_day).toBe(null);
    });

    it("is_day survives as 0 (night) instead of being defaulted to day", () => {
      const n = normalize({ temperature_2m: 28, is_day: 0 });
      expect(n.current.is_day).toBe(0);
    });

    it("the aliases isDay and daytime are accepted", () => {
      expect(normalize({ isDay: 1 }).current.is_day).toBe(1);
      expect(normalize({ daytime: 0 }).current.is_day).toBe(0);
    });

    it("a 0 read through a later alias is kept - 0 is a real answer, not a missing one", () => {
      // Guards against "fixing" the fallback back to `?? 1`.
      const n = normalize({ daytime: 0, is_day: null });
      expect(n.current.is_day).toBe(0);
    });
  });

  describe("3. alias resolution picks a reading, and never invents one", () => {
    it("the first alias holding a real number wins", () => {
      const n = normalize({ temp: undefined, temperature: "29.5", temperature_2m: 40 });
      expect(fmtTemp(n.current.temp as number)).toBe("30");
    });

    it("a blank string is not a reading, so the next alias is used", () => {
      const n = normalize({ temp: "", temperature: 27 });
      expect(fmtTemp(n.current.temp as number)).toBe("27");
    });

    it("feels-like falls back to temperature, which is what 'Feels like' shows", () => {
      const n = normalize({ temperature_2m: 30 });
      expect(fmtTemp(n.current.feels as number)).toBe("30");
    });

    it("humidity has no temperature fallback - a missing humidity stays missing", () => {
      const n = normalize({ temperature_2m: 30 });
      expect(n.current.humidity).toBeUndefined();
      expect(fmtHumidity(n.current.humidity as number | undefined)).toBe("--%");
    });

    it("wind is written to both wind_speed and wind, so either name the UI uses is populated", () => {
      const n = normalize({ wind_speed_10m: 12.4 });
      expect(n.current.wind_speed).toBe(12.4);
      expect(n.current.wind).toBe(12.4);
    });

    it("uv is written to both uv and uvIndex", () => {
      const n = normalize({ uv_index: 9 });
      expect(n.current.uv).toBe(9);
      expect(n.current.uvIndex).toBe(9);
    });
  });

  describe("4. unit conversion happens once, in the right direction", () => {
    it("temp_c is converted when the app is in imperial", () => {
      const n = normalize({ temp_c: 30 }, "imperial");
      expect(fmtTemp(n.current.temp as number)).toBe("86");
    });

    it("temp_f is converted when the app is in metric", () => {
      const n = normalize({ temp_f: 86 }, "metric");
      expect(fmtTemp(n.current.temp as number)).toBe("30");
    });

    it("a unit-less temperature_2m is taken as already matching the app's unit", () => {
      const n = normalize({ temperature_2m: 31 }, "imperial");
      expect(fmtTemp(n.current.temp as number)).toBe("31");
    });
  });

  describe("5. arrays are normalised, and a malformed entry is not fatal", () => {
    it("hourly entries get temp from temperature_2m", () => {
      const n = normalize({ temperature_2m: 30 });
      const hourly = n.hourly as Record<string, unknown>[];
      expect(fmtTemp(hourly[0].temp as number)).toBe("31");
    });

    it("an hourly entry with no temperature keeps whatever it had, and does not throw", () => {
      const n = normalize({ temperature_2m: 30 });
      const hourly = n.hourly as Record<string, unknown>[];
      expect(hourly[1].temp).toBeUndefined();
    });

    it("daily max and min come from their aliases, strings included", () => {
      const n = normalize({ temperature_2m: 30 });
      const daily = n.daily as Record<string, unknown>[];
      expect(fmtInt(daily[0].max as number)).toBe("33");
      expect(fmtInt(daily[0].min as number)).toBe("24");
    });
  });

  describe("6. a payload that is not a weather object is returned untouched", () => {
    // normalizeWeather runs on whatever the fetch returned. A crash here takes
    // the whole weather view down.
    it.each([
      ["null", null],
      ["undefined", undefined],
      ["a string", "not weather"],
      ["a number", 42],
    ])("normalizeWeather(%s) does not throw and returns it unchanged", (_label, value) => {
      expect(() => normalizeWeather(value, "metric")).not.toThrow();
      expect(normalizeWeather(value, "metric")).toBe(value);
    });

    it("an object with no current is returned unchanged", () => {
      const obj = { hourly: [{ temperature_2m: 1 }] };
      expect(normalizeWeather(obj, "metric")).toBe(obj);
    });

    it("extra fields the app does not know about are preserved", () => {
      const n = normalize({ temperature_2m: 30, some_new_api_field: "keep me" });
      expect(n.current.some_new_api_field).toBe("keep me");
    });
  });

  describe("7. rounding does not lean on Math.round", () => {
    // Math.round is inconsistent at the halves; weatherSafe rounds halves away
    // from zero so a displayed value is stable whichever side it sits on.
    it("halves round away from zero in both directions", () => {
      expect(fmtTemp(2.5)).toBe("3");
      expect(fmtTemp(-2.5)).toBe("-3");
      expect(fmtInt(0.5)).toBe("1");
      expect(fmtInt(-0.5)).toBe("-1");
    });

    it("negative zero is reported as 0, not -0", () => {
      expect(toNum(-0)).toBe(0);
      expect(fmtTemp(-0)).toBe("0");
      expect(fmtTemp("0")).toBe("0");
    });

    it("non-finite numbers are null, so they format as dashes rather than NaN or Infinity", () => {
      expect(toNum(Number.NaN)).toBe(null);
      expect(toNum(Number.POSITIVE_INFINITY)).toBe(null);
      expect(fmtTemp(Number.NaN)).toBe("--");
      expect(fmtInt(Number.POSITIVE_INFINITY)).toBe("--");
    });

    it("pickNum returns the first real number and null when there is none", () => {
      expect(pickNum(undefined, "", null, 7, 9)).toBe(7);
      expect(pickNum(undefined, "", null)).toBe(null);
    });
  });
});
