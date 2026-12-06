// src/lib/weatherSafe.test.ts
// Vitest unit tests for weather safe utility functions
import { describe, it, expect } from "vitest";
import { toNum, pickNum, fmtTemp, fmtHumidity } from "./weatherSafe";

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
  });

  describe("fmtTemp", () => {
    it("should round and format temperature correctly", () => {
      expect(fmtTemp(12.3)).toBe("12");
      expect(fmtTemp(12.6)).toBe("13");
      expect(fmtTemp(null)).toBe("--");
    });
  });

  describe("fmtHumidity", () => {
    it("should format humidity with percentage sign", () => {
      expect(fmtHumidity(50)).toBe("50%");
      expect(fmtHumidity(50.4)).toBe("50%");
      expect(fmtHumidity(50.6)).toBe("51%");
      expect(fmtHumidity(null)).toBe("--%");
    });
  });
});