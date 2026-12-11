import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
// The test setup (vitest.config.ts setupFiles) provides a Mock-typed localStorage,
// but TypeScript can't see the augmentation. Use a local type to avoid `any`.
interface MockLocalStorage {
  getItem: {
    mockImplementation: (fn: (key: string) => string | null) => void;
    mockImplementationOnce: (fn: (key: string) => string | null) => void;
  };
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

  describe("isValidPlace", () => {
    it("should return true for valid place", () => {
      expect(isValidPlace(validPlace)).toBe(true);
    });

    it("should return false for empty name", () => {
      expect(isValidPlace({ ...validPlace, name: "" })).toBe(false);
      expect(isValidPlace({ ...validPlace, name: "   " })).toBe(false);
    });

    it("should return false for invalid lat/lon", () => {
      expect(isValidPlace({ ...validPlace, lat: 91, lon: 0 })).toBe(false);
      expect(isValidPlace({ ...validPlace, lat: -91, lon: 0 })).toBe(false);
      expect(isValidPlace({ ...validPlace, lat: 0, lon: 181 })).toBe(false);
      expect(isValidPlace({ ...validPlace, lat: 0, lon: -181 })).toBe(false);
    });

    it("should return false for non-finite lat/lon", () => {
      expect(isValidPlace({ ...validPlace, lat: NaN, lon: 0 })).toBe(false);
      expect(isValidPlace({ ...validPlace, lat: 0, lon: Infinity })).toBe(false);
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

      testLocalStorage.getItem.mockImplementationOnce((key) => {
        if (key === "weather:last-place") return JSON.stringify(normalizePlace(validPlace));
        return null;
      });
      expect(loadLastPlace()).toEqual(normalizePlace(validPlace));
    });

    it("should return null for invalid saved data", () => {
      testLocalStorage.getItem.mockImplementationOnce((key) => {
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
      const b = { ...validPlace, lat: 35.6762, lon: 139.6503 };
      expect(isSamePlace(a, b)).toBe(false);
    });

    it("should return false for null/undefined", () => {
      expect(isSamePlace(validPlace, null)).toBe(false);
      expect(isSamePlace(null, validPlace)).toBe(false);
      expect(isSamePlace(null, null)).toBe(false);
    });
  });

  describe("isFavorite", () => {
    it("should return true when place is in favorites", () => {
      const favorites = [validPlace];
      expect(isFavorite(validPlace, favorites)).toBe(true);
    });

    it("should return false when place not in favorites", () => {
      const favorites = [{ ...validPlace, lat: 0, lon: 0 }];
      expect(isFavorite(validPlace, favorites)).toBe(false);
    });

    it("should handle empty arrays", () => {
      expect(isFavorite(validPlace, [])).toBe(false);
    });
  });

  describe("formatSunTime", () => {
    it("should format ISO time string to HH:mm", () => {
      const iso = "2024-01-01T06:30:00.000Z";
      const result = formatSunTime(iso);
      expect(result).toMatch(/^\d{2}:\d{2}$/);
    });

    it("should return --:-- for invalid input", () => {
      expect(formatSunTime("invalid")).toBe("--:--");
      expect(formatSunTime("")).toBe("--:--");
    });
  });

  describe("buildCacheKey", () => {
    it("should generate consistent cache keys", () => {
      const key1 = buildCacheKey(13.7563, 100.5018, "metric");
      const key2 = buildCacheKey(13.7563, 100.5018, "metric");
      expect(key1).toBe(key2);
    });

    it("should differ by unit", () => {
      const keyMetric = buildCacheKey(13.7563, 100.5018, "metric");
      const keyImperial = buildCacheKey(13.7563, 100.5018, "imperial");
      expect(keyMetric).not.toBe(keyImperial);
    });

    it("should round coordinates to 2 decimal places", () => {
      const key1 = buildCacheKey(13.7563, 100.5018, "metric");
      const key2 = buildCacheKey(13.7599, 100.5099, "metric");
      expect(key1).toBe("weather:cache:v3:13.76_100.50_metric");
      expect(key2).toBe("weather:cache:v3:13.76_100.51_metric");
    });

    it("should handle -0", () => {
      const key = buildCacheKey(-0, -0, "metric");
      expect(key).toBe("weather:cache:v3:0.00_0.00_metric");
    });
  });

  describe("getCachedWeather / setCachedWeather", () => {
    const mockWeather: Weather = {
      place: validPlace,
      current: {
        temp: 30,
        feels: 32,
        humidity: 60,
        wind: 10,
        code: 0,
      },
      hourly: [],
      daily: [],
      fetchedAt: Date.now(),
    };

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
      setCachedWeather("test-key", invalidWeather as unknown as Weather);
      expect(getCachedWeather("test-key")).toBeNull();
    });
  });

  describe("describe", () => {
    it("should return correct label and icon for each weather code", () => {
      const clear = describeWeatherFn(0);
      expect(clear.label).toBe("Clear Sky");
      expect(clear.icon).toBe("Sun");

      const rain = describeWeatherFn(61);
      expect(rain.label).toBe("Slight Rain");
      expect(rain.icon).toBe("CloudRain");
    });

    it("should return unknown for invalid code", () => {
      const result = describeWeatherFn(9999);
      expect(result.label).toBe("Unknown");
      expect(result.icon).toBe("HelpCircle");
    });

    it("should use translation function when provided", () => {
      const t = vi.fn().mockReturnValue("Translated Label");
      const result = describeWeatherFn(0, t);
      expect(t).toHaveBeenCalled();
      expect(result.label).toBe("Translated Label");
    });
  });

  describe("uvCategory", () => {
    it("should categorize UV index correctly", () => {
      expect(uvCategory(1)).toBe("Low");
      expect(uvCategory(4)).toBe("Moderate");
      expect(uvCategory(6)).toBe("High");
      expect(uvCategory(9)).toBe("Very High");
      expect(uvCategory(12)).toBe("Extreme");
    });
  });

  describe("aqiCategory", () => {
    it("should categorize AQI correctly", () => {
      expect(aqiCategory(30)).toBe("Good");
      expect(aqiCategory(75)).toBe("Moderate");
      expect(aqiCategory(120)).toBe("Unhealthy for Sensitive Groups");
      expect(aqiCategory(170)).toBe("Unhealthy");
      expect(aqiCategory(250)).toBe("Very Unhealthy");
      expect(aqiCategory(350)).toBe("Hazardous");
    });
  });

  describe("skyKey", () => {
    it("should return correct sky key for day", () => {
      expect(skyKey(0, true)).toBe("clear-day");
      expect(skyKey(61, true)).toBe("rain");
      expect(skyKey(95, true)).toBe("thunderstorm");
    });

    it("should return correct sky key for night", () => {
      expect(skyKey(0, false)).toBe("clear-night");
      expect(skyKey(61, false)).toBe("rain");
    });
  });

  describe("getWeatherAlert", () => {
    it("should return thunderstorm warning", () => {
      const alert = getWeatherAlert(95);
      expect(alert).not.toBeNull();
      expect(alert?.severity).toBe("warning");
    });

    it("should return rain info", () => {
      const alert = getWeatherAlert(61);
      expect(alert).not.toBeNull();
      expect(alert?.severity).toBe("info");
    });

    it("should return snow info", () => {
      const alert = getWeatherAlert(71);
      expect(alert).not.toBeNull();
      expect(alert?.severity).toBe("info");
    });

    it("should return null for clear weather", () => {
      expect(getWeatherAlert(0)).toBeNull();
    });
  });
});
