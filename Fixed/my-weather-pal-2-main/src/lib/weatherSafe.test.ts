import { describe, it, expect } from "vitest";
import { toNum, pickNum, fmtTemp, fmtInt, fmtHumidity, normalizeWeather } from "./weatherSafe";

/**
 * normalizeWeather works on loose payloads, and these tests deliberately feed it
 * partial ones. Read the result through this narrow shape instead of `any`, so a
 * missing field shows up as `undefined` rather than being silently swallowed.
 */
type LooseWeather = {
  current?: Record<string, unknown>;
  hourly?: unknown[];
  daily?: unknown[];
};
const asWeather = (value: unknown): LooseWeather => value as LooseWeather;
/** Read one numeric-ish field off a normalized payload. */
const field = (obj: Record<string, unknown> | undefined, key: string): unknown =>
  obj ? obj[key] : undefined;

describe("weatherSafe", () => {
  describe("toNum", () => {
    it("should convert valid numbers and numeric strings", () => {
      expect(toNum(123)).toBe(123);
      expect(toNum("123")).toBe(123);
      expect(toNum("12.3")).toBe(12.3);
      expect(toNum("-12.3")).toBe(-12.3);
      expect(toNum("12°C")).toBe(12);
    });

    it("should return null for invalid inputs", () => {
      expect(toNum(null)).toBe(null);
      expect(toNum(undefined)).toBe(null);
      expect(toNum("")).toBe(null);
      expect(toNum("abc")).toBe(null);
      expect(toNum(NaN)).toBe(null);
    });

    it("should handle edge cases", () => {
      expect(toNum(0)).toBe(0);
      expect(toNum("0")).toBe(0);
      expect(toNum(-0)).toBe(0);
      expect(toNum("  42  ")).toBe(42);
      expect(toNum(true)).toBe(null);
      expect(toNum(false)).toBe(null);
      expect(toNum({})).toBe(null);
      expect(toNum([])).toBe(null);
      expect(toNum(Infinity)).toBe(null);
      expect(toNum(-Infinity)).toBe(null);
    });

    it("should handle string numbers with units", () => {
      expect(toNum("25.5 km/h")).toBe(25.5);
      expect(toNum("+10")).toBe(10);
      expect(toNum("!!!30!!!")).toBe(30);
    });
  });

  describe("pickNum", () => {
    it("should return the first valid number", () => {
      expect(pickNum(null, "12", 34)).toBe(12);
      expect(pickNum(undefined, undefined, 56)).toBe(56);
      expect(pickNum("abc", null, 78)).toBe(78);
    });

    it("should return null if no valid number found", () => {
      expect(pickNum(null, undefined, "abc")).toBe(null);
    });

    it("should handle mixed types", () => {
      expect(pickNum(true, null, 42)).toBe(42);
      expect(pickNum(NaN, "not a number", 0)).toBe(0);
      expect(pickNum(undefined, null, "", "  ")).toBe(null);
    });

    it("should return first item if valid", () => {
      expect(pickNum(1)).toBe(1);
      expect(pickNum("100")).toBe(100);
    });
  });

  describe("fmtTemp", () => {
    it("should round and format temperature correctly", () => {
      expect(fmtTemp(12.3)).toBe("12");
      expect(fmtTemp(12.6)).toBe("13");
      expect(fmtTemp(null)).toBe("--");
    });

    it("should handle edge cases", () => {
      expect(fmtTemp(undefined)).toBe("--");
      expect(fmtTemp(0)).toBe("0");
      expect(fmtTemp(-5.5)).toBe("-6");
      expect(fmtTemp(100)).toBe("100");
      expect(fmtTemp(-0.4)).toBe("0");
    });
  });

  describe("fmtInt", () => {
    it("should format integers the same as fmtTemp", () => {
      expect(fmtInt(50.4)).toBe("50");
      expect(fmtInt(50.6)).toBe("51");
      expect(fmtInt(null)).toBe("--");
    });

    it("should handle edge cases", () => {
      expect(fmtInt(undefined)).toBe("--");
      expect(fmtInt(0)).toBe("0");
      expect(fmtInt(-10)).toBe("-10");
    });
  });

  describe("fmtHumidity", () => {
    it("should format humidity with percentage sign", () => {
      expect(fmtHumidity(50)).toBe("50%");
      expect(fmtHumidity(50.4)).toBe("50%");
      expect(fmtHumidity(50.6)).toBe("51%");
      expect(fmtHumidity(null)).toBe("--%");
    });

    it("should handle edge cases", () => {
      expect(fmtHumidity(undefined)).toBe("--%");
      expect(fmtHumidity(0)).toBe("0%");
      expect(fmtHumidity(100)).toBe("100%");
      expect(fmtHumidity(99.9)).toBe("100%");
    });
  });

  describe("normalizeWeather", () => {
    it("should return original data if no current object", () => {
      const data = { foo: "bar" };
      expect(normalizeWeather(data, "metric")).toBe(data);
    });

    it("should return original data on error", () => {
      const data = null;
      expect(normalizeWeather(data, "metric")).toBe(null);
    });

    it("should normalize current values from aliases", () => {
      const data = {
        current: {
          temperature_2m: 25,
          apparent_temperature: 28,
          relative_humidity_2m: 65,
          wind_speed_10m: 15,
          uv_index: 7,
          pressure_msl: 1013,
          weather_code: 800,
        },
      };
      const cur = asWeather(normalizeWeather(data, "metric")).current;
      expect(field(cur, "temp")).toBe(25);
      expect(field(cur, "feels")).toBe(28);
      expect(field(cur, "humidity")).toBe(65);
      expect(field(cur, "wind_speed")).toBe(15);
      expect(field(cur, "uv")).toBe(7);
      expect(field(cur, "pressure")).toBe(1013);
      expect(field(cur, "code")).toBe(800);
    });

    it("should convert temp_c to imperial when unit is imperial", () => {
      const data = {
        current: {
          temp_c: 20,
        },
      };
      const result = asWeather(normalizeWeather(data, "imperial"));
      expect(field(result.current, "temp")).toBeCloseTo(68, 1); // 20 * 9/5 + 32
    });

    it("should convert temp_f to metric when unit is metric", () => {
      const data = {
        current: {
          temp_f: 68,
        },
      };
      const result = asWeather(normalizeWeather(data, "metric"));
      expect(field(result.current, "temp")).toBeCloseTo(20, 1); // (68 - 32) * 5/9
    });

    it("should fallback feels to temp when no alias found", () => {
      const data = {
        current: {
          temp: 30,
        },
      };
      const result = asWeather(normalizeWeather(data, "metric"));
      expect(field(result.current, "feels")).toBe(30);
    });

    it("should normalize hourly array", () => {
      const data = {
        current: { temp: 20 },
        hourly: [
          { temperature: 22, weather_code: 800 },
          { temperature: 18, weather_code: 801 },
          null,
        ],
      };
      const result = asWeather(normalizeWeather(data, "metric"));
      const hourly = result.hourly as Record<string, unknown>[];
      expect(field(hourly[0], "temp")).toBe(22);
      expect(field(hourly[0], "code")).toBe(800);
      expect(field(hourly[1], "temp")).toBe(18);
      expect(hourly[2]).toBe(null);
    });

    it("should normalize daily array", () => {
      const data = {
        current: { temp: 20 },
        daily: [
          { temperature_2m_max: 30, temperature_2m_min: 20, weather_code: 800 },
          { max: 28, min: 18, code: 801 },
        ],
      };
      const result = asWeather(normalizeWeather(data, "metric"));
      const daily = result.daily as Record<string, unknown>[];
      expect(field(daily[0], "max")).toBe(30);
      expect(field(daily[0], "min")).toBe(20);
      expect(field(daily[0], "code")).toBe(800);
      expect(field(daily[1], "max")).toBe(28);
      expect(field(daily[1], "min")).toBe(18);
      expect(field(daily[1], "code")).toBe(801);
    });

    it("should handle is_day flag from aliases", () => {
      const data = {
        current: { temp: 25, isDay: 1 },
      };
      const result = asWeather(normalizeWeather(data, "metric"));
      expect(field(result.current, "is_day")).toBe(1);

      const data2 = {
        current: { temp: 25, daytime: 0 },
      };
      const result2 = asWeather(normalizeWeather(data2, "metric"));
      expect(field(result2.current, "is_day")).toBe(0);

      // No `?? 1` fallback: missing is_day is UNKNOWN (null), not fabricated day.
      const data3 = {
        current: { temp: 25 },
      };
      const result3 = asWeather(normalizeWeather(data3, "metric"));
      expect(field(result3.current, "is_day")).toBeNull();
    });

    it("should handle empty or missing arrays", () => {
      const data = {
        current: { temp: 25 },
        hourly: undefined,
        daily: undefined,
      };
      const result = asWeather(normalizeWeather(data, "metric"));
      expect(result.hourly).toBe(undefined);
      expect(result.daily).toBe(undefined);
    });

    it("should handle AQI from aliases", () => {
      const data = {
        current: { temp: 25, air_quality: 85 },
      };
      const result = asWeather(normalizeWeather(data, "metric"));
      expect(field(result.current, "aqi")).toBe(85);

      const data2 = {
        current: { temp: 25, airQuality: 120 },
      };
      const result2 = asWeather(normalizeWeather(data2, "metric"));
      expect(field(result2.current, "aqi")).toBe(120);
    });

    it("should handle wind from multiple aliases", () => {
      const data = {
        current: { temp: 25, wind: 20 },
      };
      const result = asWeather(normalizeWeather(data, "metric"));
      expect(field(result.current, "wind_speed")).toBe(20);
      expect(field(result.current, "wind")).toBe(20);
    });
  });
});
