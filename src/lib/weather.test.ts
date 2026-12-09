import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
// The test setup (vitest.config.ts setupFiles) provides a Mock-typed localStorage,
// but TypeScript can't see the augmentation. Use a local type to avoid `any`.
interface MockLocalStorage {
  getItem: { mockImplementation: (fn: (key: string) => string | null) => void };
  setItem: { mockImplementation: (fn: (key: string, value: string) => void) => void };
  removeItem: { mockImplementation: (fn: (key: string) => void) => void };
  clear: { mockImplementation: (fn: () => void) => void };
}
const testLocalStorage = globalThis.localStorage as unknown as MockLocalStorage;
import {
  isValidPlace,
  normalizePlace,
  loadUnitPref,
  saveUnitPref,
  loadLastPlace,
  saveLastPlace,
  loadFavorites,
  saveFavorites,
  isSamePlace,
  isFavorite,
  formatSunTime,
  buildCacheKey,
  getCachedWeather,
  setCachedWeather,
  describe as describeWeatherFn,
  uvCategory,
  aqiCategory,
  skyKey,
  getWeatherAlert,
  Weather,
  Place,
  WeatherUnit,
  FRESH_TTL_MS,
  MAX_OFFLINE_AGE_MS,
} from "./weather";

describe("weather module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  const validPlace: Place = {
    name: "Bangkok",
    country: "Thailand",
    lat: 13.7563,
    lon: 100.5018,
  };

  const invalidPlace = {
    name: "",
    lat: "invalid" as unknown as number,
    lon: "invalid" as unknown as number,
  };

  const mockWeather: Weather = {
    place: validPlace,
    fetchedAt: Date.now(),
    unit: "metric",
    current: {
      temp: 30,
      code: 0,
      wind: 5,
      wind_speed: 5,
      feels: 32,
      humidity: 70,
      uv: 8,
      uvIndex: 8,
      precipitation: 0,
      pressure: 1013,
      vis: 10,
      is_day: 1,
    },
    sun: { sunrise: "06:30", sunset: "18:30" },
    hourly: [],
    daily: [],
  };

    const mockWeather: Weather = {
      place: validPlace,
      fetchedAt: Date.now(),
      unit: "metric",
      current: {
        temp: 30,
        code: 0,
        wind: 5,
        wind_speed: 5,
        feels: 32,
        humidity: 70,
        uv: 8,
        uvIndex: 8,
        precipitation: 0,
        pressure: 1013,
        vis: 10,
        is_day: 1,
      },
      sun: { sunrise: "06:30", sunset: "18:30" },
      hourly: [],
      daily: [],
    };

  describe("isValidPlace", () => {
    it("should return true for valid place", () => {
      expect(isValidPlace(validPlace)).toBe(true);
    });

    it("should return false for empty name", () => {
      expect(isValidPlace({ ...validPlace, name: "" })).toBe(false);
    });

    it("should return false for invalid lat/lon", () => {
      expect(isValidPlace({ ...validPlace, lat: 91, lon: 100 })).toBe(false);
      expect(isValidPlace({ ...validPlace, lat: -91, lon: 100 })).toBe(false);
      expect(isValidPlace({ ...validPlace, lat: 0, lon: 181 })).toBe(false);
      expect(isValidPlace({ ...validPlace, lat: 0, lon: -181 })).toBe(false);
    });

    it("should return false for non-finite lat/lon", () => {
      expect(isValidPlace({ ...validPlace, lat: NaN, lon: 100 })).toBe(false);
      expect(isValidPlace({ ...validPlace, lat: Infinity, lon: 100 })).toBe(false);
    });

    it("should return false for non-object", () => {
      expect(isValidPlace(null)).toBe(false);
      expect(isValidPlace(undefined)).toBe(false);
      expect(isValidPlace("string")).toBe(false);
      expect(isValidPlace(123)).toBe(false);
    });
  });

  describe("normalizePlace", () => {
    it("should trim name and keep valid fields", () => {
      const result = normalizePlace({ ...validPlace, name: "  Bangkok  " });
      expect(result.name).toBe("Bangkok");
      expect(result.lat).toBe(validPlace.lat);
      expect(result.lon).toBe(validPlace.lon);
    });

    it("should include country and admin1 when present", () => {
      const result = normalizePlace({ ...validPlace, country: "Thailand", admin1: "Bangkok" });
      expect(result.country).toBe("Thailand");
      expect(result.admin1).toBe("Bangkok");
    });

    it("should not include empty country/admin1", () => {
      const result = normalizePlace({ ...validPlace, country: "", admin1: "" });
      expect(result.country).toBeUndefined();
      expect(result.admin1).toBeUndefined();
    });
  });

  describe("loadUnitPref / saveUnitPref", () => {
    it("should default to metric", () => {
      expect(loadUnitPref()).toBe("metric");
    });

    it("should save and load imperial", () => {
      saveUnitPref("imperial");
      expect(localStorage.setItem).toHaveBeenCalledWith("weather:unit-pref", "imperial");
      expect(loadUnitPref()).toBe("imperial");
    });

    it("should ignore invalid units", () => {
      saveUnitPref("invalid" as WeatherUnit);
      expect(localStorage.setItem).not.toHaveBeenCalled();
    });
  });

  describe("loadLastPlace / saveLastPlace", () => {
    it("should return null when no saved place", () => {
      expect(loadLastPlace()).toBeNull();
    });

    it("should save and load valid place", () => {
      saveLastPlace(validPlace);
      expect(localStorage.setItem).toHaveBeenCalledWith(
        "weather:last-place",
        JSON.stringify(normalizePlace(validPlace)),
      );

      testLocalStorage.getItem.mockImplementation((key) => {
        if (key === "weather:last-place") return JSON.stringify(normalizePlace(validPlace));
        return null;
      });
      expect(loadLastPlace()).toEqual(normalizePlace(validPlace));
    });

    it("should return null for invalid saved data", () => {
      testLocalStorage.getItem.mockImplementation((key) => {
        if (key === "weather:last-place") return JSON.stringify(invalidPlace);
        return null;
      });
      expect(loadLastPlace()).toBeNull();
    });
  });

  describe("loadFavorites / saveFavorites", () => {
    it("should return empty array when no favorites", () => {
      expect(loadFavorites()).toEqual([]);
    });

    it("should save and load valid favorites", () => {
      const favorites = [validPlace, { ...validPlace, name: "Tokyo", lat: 35.6762, lon: 139.6503 }];
      saveFavorites(favorites);
      const expected = favorites.map(normalizePlace);
      expect(localStorage.setItem).toHaveBeenCalledWith(
        "weather:favorites:v1",
        JSON.stringify(expected),
      );
    });

    it("should filter out invalid places", () => {
      const mixed = [
        validPlace,
        invalidPlace,
        { ...validPlace, name: "Paris", lat: 48.8566, lon: 2.3522 },
      ];
      saveFavorites(mixed);
      const saved = JSON.parse(localStorage.getItem("weather:favorites:v1") || "[]");
      expect(saved.length).toBe(2);
    });

    it("should handle non-array input", () => {
      saveFavorites("not an array" as unknown);
      expect(localStorage.setItem).toHaveBeenCalledWith("weather:favorites:v1", JSON.stringify([]));
    });
  });

  describe("isSamePlace", () => {
    it("should return true for same coordinates within threshold", () => {
      const a = { ...validPlace, lat: 13.7563, lon: 100.5018 };
      const b = { ...validPlace, lat: 13.7562, lon: 100.5019 };
      expect(isSamePlace(a, b)).toBe(true);
    });

    it("should return false for different coordinates", () => {
      const a = { ...validPlace, lat: 13.7563, lon: 100.5018 };
      const b = { ...validPlace, lat: 13.7663, lon: 100.5118 };
      expect(isSamePlace(a, b)).toBe(false);
    });

    it("should return false for null/undefined", () => {
      expect(isSamePlace(null, validPlace)).toBe(false);
      expect(isSamePlace(validPlace, null)).toBe(false);
      expect(isSamePlace(undefined, undefined)).toBe(false);
    });
  });

  describe("isFavorite", () => {
    it("should return true when place is in favorites", () => {
      const favorites = [validPlace];
      expect(isFavorite(favorites, validPlace)).toBe(true);
    });

    it("should return false when place not in favorites", () => {
      const favorites = [{ ...validPlace, name: "Tokyo", lat: 35.6762, lon: 139.6503 }];
      expect(isFavorite(favorites, validPlace)).toBe(false);
    });

    it("should handle empty arrays", () => {
      expect(isFavorite([], validPlace)).toBe(false);
      // isFavorite accepts null/undefined because the favorites list comes out
      // of localStorage; the Array.isArray guard is what makes that safe.
      expect(isFavorite(null, validPlace)).toBe(false);
    });
  });

  describe("formatSunTime", () => {
    it("should format ISO time string to HH:mm", () => {
      expect(formatSunTime("2024-01-15T06:30:00Z")).toMatch(/^\d{2}:\d{2}$/);
    });

    it("should return --:-- for invalid input", () => {
      expect(formatSunTime("invalid")).toBe("--:--");
      expect(formatSunTime(undefined)).toBe("--:--");
      expect(formatSunTime("")).toBe("--:--");
    });
  });

  describe("buildCacheKey", () => {
    it("should generate consistent cache keys", () => {
      const key1 = buildCacheKey(13.7563, 100.5018, "metric");
      const key2 = buildCacheKey(13.7563, 100.5018, "metric");
      expect(key1).toBe(key2);
      expect(key1).toContain("weather:cache:v2:");
    });

    it("should differ by unit", () => {
      const metricKey = buildCacheKey(13.7563, 100.5018, "metric");
      const imperialKey = buildCacheKey(13.7563, 100.5018, "imperial");
      expect(metricKey).not.toBe(imperialKey);
    });

    it("should round coordinates to 2 decimal places", () => {
      const key1 = buildCacheKey(13.7563, 100.5018, "metric");
      const key2 = buildCacheKey(13.75634, 100.50184, "metric");
      expect(key1).toBe(key2);
    });

    it("should handle -0", () => {
      const key = buildCacheKey(-0, -0, "metric");
      expect(key).toContain("0.00_0.00");
    });
  });

  describe("getCachedWeather / setCachedWeather", () => {
    it("should return null for empty cache", () => {
      expect(getCachedWeather("nonexistent")).toBeNull();
    });

    it("should store and retrieve weather", () => {
      setCachedWeather("test-key", mockWeather);
      const result = getCachedWeather("test-key");
      expect(result).not.toBeNull();
      expect(result?.weather.place.name).toBe("Bangkok");
    });

    it("should mark as fresh when within TTL", () => {
      setCachedWeather("test-key", mockWeather);
      const result = getCachedWeather("test-key");
      expect(result?.isFresh).toBe(true);
    });

    it("should mark as stale when past TTL but within max age", () => {
      const oldWeather = { ...mockWeather, fetchedAt: Date.now() - FRESH_TTL_MS - 1000 };
      setCachedWeather("test-key", oldWeather);
      const result = getCachedWeather("test-key");
      expect(result?.isFresh).toBe(false);
    });

    it("should return null when past max offline age", () => {
      const oldWeather = { ...mockWeather, fetchedAt: Date.now() - MAX_OFFLINE_AGE_MS - 1000 };
      setCachedWeather("test-key", oldWeather);
      const result = getCachedWeather("test-key");
      expect(result).toBeNull();
    });

    it("should validate weather structure", () => {
      const invalidWeather = { ...mockWeather, current: null };
      setCachedWeather("test-key", invalidWeather as { current: null });
      expect(getCachedWeather("test-key")).toBeNull();
    });
  });

  describe("describe", () => {
    it("should return correct label and icon for each weather code", () => {
      expect(describeWeatherFn(0)).toEqual({
        label: "Clear Sky",
        icon: "☀",
        labelKey: "cond_clear",
      });
      expect(describeWeatherFn(1)).toEqual({
        label: "Mostly Clear",
        icon: "🌤",
        labelKey: "cond_mostly_clear",
      });
      expect(describeWeatherFn(2)).toEqual({
        label: "Partly Cloudy",
        icon: "⛅",
        labelKey: "cond_partly_cloudy",
      });
      expect(describeWeatherFn(3)).toEqual({
        label: "Overcast",
        icon: "☁",
        labelKey: "cond_overcast",
      });
      expect(describeWeatherFn(45)).toEqual({ label: "Foggy", icon: "🌫", labelKey: "cond_foggy" });
      expect(describeWeatherFn(61)).toEqual({ label: "Rain", icon: "🌧", labelKey: "cond_rain" });
      expect(describeWeatherFn(71)).toEqual({ label: "Snow", icon: "🌨", labelKey: "cond_snow" });
      expect(describeWeatherFn(80)).toEqual({
        label: "Rain Showers",
        icon: "🌧",
        labelKey: "cond_showers",
      });
      expect(describeWeatherFn(95)).toEqual({
        label: "Thunderstorm",
        icon: "⛈",
        labelKey: "cond_thunderstorm",
      });
    });

    it("should return unknown for invalid code", () => {
      expect(describeWeatherFn(999)).toEqual({
        label: "Unknown",
        icon: "🌡",
        labelKey: "cond_unknown",
      });
    });

    it("should use translation function when provided", () => {
      const t = vi.fn((key, fallback) => `translated_${key}`);
      const result = describeWeatherFn(0, t);
      expect(result.label).toBe("translated_cond_clear");
    });
  });

  describe("uvCategory", () => {
    it("should categorize UV index correctly", () => {
      expect(uvCategory(-1)).toBe("Low");
      expect(uvCategory(0)).toBe("Low");
      expect(uvCategory(2)).toBe("Low");
      expect(uvCategory(3)).toBe("Moderate");
      expect(uvCategory(5)).toBe("Moderate");
      expect(uvCategory(6)).toBe("High");
      expect(uvCategory(7)).toBe("High");
      expect(uvCategory(8)).toBe("Very High");
      expect(uvCategory(10)).toBe("Very High");
      expect(uvCategory(11)).toBe("Extreme");
    });
  });

  describe("aqiCategory", () => {
    it("should categorize AQI correctly", () => {
      const good = aqiCategory(0);
      expect(good.level).toBe("good");
      expect(good.color).toBe("text-emerald-500");

      const moderate = aqiCategory(51);
      expect(moderate.level).toBe("moderate");
      expect(moderate.color).toBe("text-amber-500");

      const sensitive = aqiCategory(101);
      expect(sensitive.level).toBe("sensitive");
      expect(sensitive.color).toBe("text-orange-500");

      const unhealthy = aqiCategory(151);
      expect(unhealthy.level).toBe("unhealthy");
      expect(unhealthy.color).toBe("text-rose-500");

      const veryUnhealthy = aqiCategory(201);
      expect(veryUnhealthy.level).toBe("very_unhealthy");
      expect(veryUnhealthy.color).toBe("text-purple-500");

      const hazardous = aqiCategory(301);
      expect(hazardous.level).toBe("hazardous");
      expect(hazardous.color).toBe("text-rose-900 dark:text-rose-400");
    });
  });

  describe("skyKey", () => {
    it("should return correct sky key for day", () => {
      expect(skyKey(0, 1)).toBe("clear-day");
      expect(skyKey(1, 1)).toBe("clear-day");
      expect(skyKey(2, 1)).toBe("cloudy-day");
      expect(skyKey(3, 1)).toBe("cloudy-day");
      expect(skyKey(45, 1)).toBe("fog");
      expect(skyKey(61, 1)).toBe("rain");
      expect(skyKey(71, 1)).toBe("snow");
      expect(skyKey(95, 1)).toBe("storm");
    });

    it("should return correct sky key for night", () => {
      expect(skyKey(0, 0)).toBe("clear-night");
      expect(skyKey(1, 0)).toBe("clear-night");
      expect(skyKey(2, 0)).toBe("cloudy-night");
      expect(skyKey(3, 0)).toBe("cloudy-night");
    });
  });

  describe("getWeatherAlert", () => {
    it("should return thunderstorm warning", () => {
      const weather: Weather = {
        place: validPlace,
        fetchedAt: Date.now(),
        unit: "metric",
        current: { ...mockWeather.current, code: 95 },
        sun: mockWeather.sun,
        hourly: [],
        daily: [],
      };
      const alert = getWeatherAlert(weather);
      expect(alert).not.toBeNull();
      expect(alert?.severity).toBe("warning");
      expect(alert?.icon).toBe("⛈");
    });

    it("should return rain info", () => {
      const weather: Weather = {
        place: validPlace,
        fetchedAt: Date.now(),
        unit: "metric",
        current: { ...mockWeather.current, code: 61 },
        sun: mockWeather.sun,
        hourly: [],
        daily: [],
      };
      const alert = getWeatherAlert(weather);
      expect(alert).not.toBeNull();
      expect(alert?.severity).toBe("info");
      expect(alert?.icon).toBe("🌧");
    });

    it("should return snow info", () => {
      const weather: Weather = {
        place: validPlace,
        fetchedAt: Date.now(),
        unit: "metric",
        current: { ...mockWeather.current, code: 71 },
        sun: mockWeather.sun,
        hourly: [],
        daily: [],
      };
      const alert = getWeatherAlert(weather);
      expect(alert).not.toBeNull();
      expect(alert?.severity).toBe("info");
      expect(alert?.icon).toBe("🌨");
    });

    it("should return null for clear weather", () => {
      const weather: Weather = {
        place: validPlace,
        fetchedAt: Date.now(),
        unit: "metric",
        current: { ...mockWeather.current, code: 0 },
        sun: mockWeather.sun,
        hourly: [],
        daily: [],
      };
      const alert = getWeatherAlert(weather);
      expect(alert).toBeNull();
    });
  });
});
