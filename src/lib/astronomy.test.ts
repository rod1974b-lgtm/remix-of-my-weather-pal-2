import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getMoonPhaseInfo,
  getSunArcInfo,
  getAstronomyTexts,
  MoonPhaseInfo,
  SunArcInfo,
  MoonPhaseKey,
  ASTRONOMY_I18N,
} from "./astronomy";

describe("astronomy module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getMoonPhaseInfo", () => {
    it("should return correct structure", () => {
      const result = getMoonPhaseInfo(new Date("2024-01-15"));
      expect(result).toHaveProperty("phase");
      expect(result).toHaveProperty("ageDays");
      expect(result).toHaveProperty("illumination");
      expect(result).toHaveProperty("key");
      expect(result).toHaveProperty("icon");
      expect(result).toHaveProperty("daysToFullMoon");
    });

    it("should return phase between 0 and 1", () => {
      const result = getMoonPhaseInfo(new Date("2024-01-15"));
      expect(result.phase).toBeGreaterThanOrEqual(0);
      expect(result.phase).toBeLessThanOrEqual(1);
    });

    it("should return illumination between 0 and 100", () => {
      const result = getMoonPhaseInfo(new Date("2024-01-15"));
      expect(result.illumination).toBeGreaterThanOrEqual(0);
      expect(result.illumination).toBeLessThanOrEqual(100);
    });

    it("should return valid moon phase key", () => {
      const validKeys: MoonPhaseKey[] = [
        "new_moon",
        "waxing_crescent",
        "first_quarter",
        "waxing_gibbous",
        "full_moon",
        "waning_gibbous",
        "last_quarter",
        "waning_crescent",
      ];
      const result = getMoonPhaseInfo(new Date("2024-01-15"));
      expect(validKeys).toContain(result.key);
    });

    it("should return valid icon", () => {
      const validIcons = ["🌑", "🌒", "🌓", "🌔", "🌕", "🌖", "🌗", "🌘"];
      const result = getMoonPhaseInfo(new Date("2024-01-15"));
      expect(validIcons).toContain(result.icon);
    });

    it("should return non-negative days to full moon", () => {
      const result = getMoonPhaseInfo(new Date("2024-01-15"));
      expect(result.daysToFullMoon).toBeGreaterThanOrEqual(0);
    });

    it("should be consistent for same date", () => {
      const date = new Date("2024-06-15T12:00:00Z");
      const result1 = getMoonPhaseInfo(date);
      const result2 = getMoonPhaseInfo(date);
      expect(result1).toEqual(result2);
    });

    it("should differ for different dates", () => {
      const result1 = getMoonPhaseInfo(new Date("2024-01-01"));
      const result2 = getMoonPhaseInfo(new Date("2024-01-15"));
      expect(result1.phase).not.toBe(result2.phase);
    });

    it("should handle new moon correctly", () => {
      // Base new moon is 2000-01-06, so around that date should be new moon
      const result = getMoonPhaseInfo(new Date("2000-01-06T18:14:00Z"));
      expect(result.key).toBe("new_moon");
      expect(result.icon).toBe("🌑");
      expect(result.illumination).toBeLessThan(5);
    });

    it("should handle full moon correctly", () => {
      // Full moon is ~14.77 days after new moon
      const fullMoonDate = new Date("2000-01-06T18:14:00Z");
      fullMoonDate.setDate(fullMoonDate.getDate() + 15);
      const result = getMoonPhaseInfo(fullMoonDate);
      expect(result.key).toBe("full_moon");
      expect(result.icon).toBe("🌕");
      expect(result.illumination).toBeGreaterThan(95);
    });
  });

  describe("getSunArcInfo", () => {
    it("should return correct structure", () => {
      const result = getSunArcInfo("06:30", "18:30", "2024-01-15T12:00:00");
      expect(result).toHaveProperty("sunriseStr");
      expect(result).toHaveProperty("sunsetStr");
      expect(result).toHaveProperty("isDay");
      expect(result).toHaveProperty("sunProgressPercent");
      expect(result).toHaveProperty("daylightDurationStr");
      expect(result).toHaveProperty("daylightRemainingStr");
      expect(result).toHaveProperty("timeUntilSunriseStr");
      expect(result).toHaveProperty("morningGoldenHour");
      expect(result).toHaveProperty("eveningGoldenHour");
      expect(result).toHaveProperty("morningBlueHour");
      expect(result).toHaveProperty("eveningBlueHour");
      expect(result).toHaveProperty("currentLightState");
    });

    it("should calculate daylight correctly", () => {
      const result = getSunArcInfo("06:00", "18:00", "2024-01-15T12:00:00");
      expect(result.sunriseStr).toBe("06:00");
      expect(result.sunsetStr).toBe("18:00");
      expect(result.daylightDurationStr).toBe("12h 0m");
    });

    it("should identify day time correctly", () => {
      const dayResult = getSunArcInfo("06:00", "18:00", "2024-01-15T12:00:00");
      expect(dayResult.isDay).toBe(true);

      const nightResult = getSunArcInfo("06:00", "18:00", "2024-01-15T20:00:00");
      expect(nightResult.isDay).toBe(false);
    });

    it("should calculate sun progress correctly", () => {
      // Midday = 50% progress
      const midday = getSunArcInfo("06:00", "18:00", "2024-01-15T12:00:00");
      expect(midday.sunProgressPercent).toBe(50);

      // Sunrise = 0%
      const sunrise = getSunArcInfo("06:00", "18:00", "2024-01-15T06:00:00");
      expect(sunrise.sunProgressPercent).toBe(0);

      // Sunset = 100%
      const sunset = getSunArcInfo("06:00", "18:00", "2024-01-15T18:00:00");
      expect(sunset.sunProgressPercent).toBe(100);
    });

    it("should calculate daylight remaining", () => {
      const result = getSunArcInfo("06:00", "18:00", "2024-01-15T12:00:00");
      expect(result.daylightRemainingStr).toBe("6h 0m");
    });

    it("should calculate time until sunrise at night", () => {
      const result = getSunArcInfo("06:00", "18:00", "2024-01-15T20:00:00");
      expect(result.timeUntilSunriseStr).toBe("10h 0m");
    });

    it("should handle 12-hour format times", () => {
      const result = getSunArcInfo("06:30 AM", "06:30 PM", "2024-01-15T12:00:00");
      expect(result.sunriseStr).toBe("06:30");
      expect(result.sunsetStr).toBe("18:30");
    });

    // CHANGED 2026-12-08. This test previously asserted the fabricated 06:00/18:00
    // fallback, i.e. it was locking the defect in. A missing sunrise/sunset means
    // "we do not know" (in practice: polar day or polar night, where Open-Meteo
    // genuinely returns no usable value), and the old fallback answered that with a
    // 12-hour day plus golden and blue hour windows.
    it("should report unknown, not invented times, when sunrise/sunset are missing", () => {
      const result = getSunArcInfo(undefined, undefined, "2024-01-15T12:00:00");
      expect(result.hasSunData).toBe(false);
      expect(result.sunriseStr).toBe("--:--");
      expect(result.sunsetStr).toBe("--:--");
      expect(result.daylightDurationStr).not.toBe("12h 0m");
      expect(result.morningGoldenHour.start).toBe("--:--");
      expect(result.eveningGoldenHour.start).toBe("--:--");
      expect(result.morningBlueHour.start).toBe("--:--");
      expect(result.eveningBlueHour.start).toBe("--:--");
    });

    it("should not claim daylight during polar night", () => {
      // Longyearbyen, 2026-12-07: the sun does not rise. is_day arrives as 0 with
      // no parsable sunrise/sunset.
      const result = getSunArcInfo("--:--", "--:--", "2026-12-07T12:00", 0);
      expect(result.hasSunData).toBe(false);
      expect(result.isDay).toBe(false);
      expect(result.currentLightState).toBe("night");
      expect(result.daylightDurationStr).toBe("--");
      expect(result.daylightRemainingStr).toBeNull();
      expect(result.sunProgressPercent).toBe(0);
    });

    it("should calculate golden hours correctly", () => {
      const result = getSunArcInfo("06:00", "18:00", "2024-01-15T12:00:00");
      expect(result.morningGoldenHour.start).toBe("06:00");
      expect(result.morningGoldenHour.end).toBe("06:50");
      expect(result.eveningGoldenHour.start).toBe("17:00");
      expect(result.eveningGoldenHour.end).toBe("18:00");
    });

    it("should calculate blue hours correctly", () => {
      const result = getSunArcInfo("06:00", "18:00", "2024-01-15T12:00:00");
      expect(result.morningBlueHour.start).toBe("05:25");
      expect(result.morningBlueHour.end).toBe("05:50");
      expect(result.eveningBlueHour.start).toBe("18:10");
      expect(result.eveningBlueHour.end).toBe("18:35");
    });

    it("should identify golden hour state", () => {
      const morningGolden = getSunArcInfo("06:00", "18:00", "2024-01-15T06:30:00");
      expect(morningGolden.currentLightState).toBe("golden_hour");

      const eveningGolden = getSunArcInfo("06:00", "18:00", "2024-01-15T17:30:00");
      expect(eveningGolden.currentLightState).toBe("golden_hour");
    });

    it("should identify blue hour state", () => {
      const morningBlue = getSunArcInfo("06:00", "18:00", "2024-01-15T05:30:00");
      expect(morningBlue.currentLightState).toBe("blue_hour");

      const eveningBlue = getSunArcInfo("06:00", "18:00", "2024-01-15T18:20:00");
      expect(eveningBlue.currentLightState).toBe("blue_hour");
    });

    it("should identify daylight state", () => {
      const daylight = getSunArcInfo("06:00", "18:00", "2024-01-15T12:00:00");
      expect(daylight.currentLightState).toBe("daylight");
    });

    it("should identify night state", () => {
      const night = getSunArcInfo("06:00", "18:00", "2024-01-15T20:00:00");
      expect(night.currentLightState).toBe("night");
    });

    it("should use isDayFlag when provided", () => {
      const result = getSunArcInfo("06:00", "18:00", "2024-01-15T12:00:00", 0);
      expect(result.isDay).toBe(false);
    });
  });

  describe("getAstronomyTexts", () => {
    it("should return English texts for en", () => {
      const texts = getAstronomyTexts("en");
      expect(texts.celestial_tracker).toBe("Sun & Moon Tracker");
      expect(texts.solar_path).toBe("Sun Trajectory");
      expect(texts.lunar_phase).toBe("Moon Phase");
    });

    it("should return Thai texts for th", () => {
      const texts = getAstronomyTexts("th");
      expect(texts.celestial_tracker).toBe("วิถีดวงอาทิตย์และดวงจันทร์");
      expect(texts.lunar_phase).toBe("ข้างขึ้น-ข้างแรม");
    });

    it("should return Spanish texts for es", () => {
      const texts = getAstronomyTexts("es");
      expect(texts.celestial_tracker).toBe("Seguidor de Sol y Luna");
    });

    it("should return Japanese texts for ja", () => {
      const texts = getAstronomyTexts("ja");
      expect(texts.celestial_tracker).toBe("太陽と月の軌道");
    });

    it("should return Chinese texts for zh", () => {
      const texts = getAstronomyTexts("zh");
      expect(texts.celestial_tracker).toBe("日月中天与月相");
    });

    it("should return Hindi texts for hi", () => {
      const texts = getAstronomyTexts("hi");
      expect(texts.celestial_tracker).toBe("सूर्य एवं चंद्र चक्र");
    });

    it("should return French texts for fr", () => {
      const texts = getAstronomyTexts("fr");
      expect(texts.celestial_tracker).toBe("Trajectoire Solaire & Lune");
    });

    it("should return German texts for de", () => {
      const texts = getAstronomyTexts("de");
      expect(texts.celestial_tracker).toBe("Sonnen- & Mondbahn");
    });

    it("should return Portuguese texts for pt", () => {
      const texts = getAstronomyTexts("pt");
      expect(texts.celestial_tracker).toBe("Trajetória do Sol e Lua");
    });

    it("should return Russian texts for ru", () => {
      const texts = getAstronomyTexts("ru");
      expect(texts.celestial_tracker).toBe("Движение Солнца и Луны");
    });

    it("should return Arabic texts for ar", () => {
      const texts = getAstronomyTexts("ar");
      expect(texts.celestial_tracker).toBe("مسار الشمس والقمر");
    });

    it("should return Korean texts for ko", () => {
      const texts = getAstronomyTexts("ko");
      expect(texts.celestial_tracker).toBe("태양 궤적 및 달의 위상");
    });

    it("should return Indonesian texts for id", () => {
      const texts = getAstronomyTexts("id");
      expect(texts.celestial_tracker).toBe("Pelacak Matahari & Bulan");
    });

    it("should return Vietnamese texts for vi", () => {
      const texts = getAstronomyTexts("vi");
      expect(texts.celestial_tracker).toBe("Quỹ Đạo Mặt Trời & Mặt Trăng");
    });

    it("should fallback to English for unknown language", () => {
      const texts = getAstronomyTexts("unknown");
      expect(texts.celestial_tracker).toBe("Sun & Moon Tracker");
    });

    it("should handle language with region code", () => {
      const texts = getAstronomyTexts("en-US");
      expect(texts.celestial_tracker).toBe("Sun & Moon Tracker");

      const textsTh = getAstronomyTexts("th-TH");
      expect(textsTh.celestial_tracker).toBe("วิถีดวงอาทิตย์และดวงจันทร์");
    });

    it("should have all required keys for each language", () => {
      const requiredKeys = [
        "celestial_tracker",
        "solar_path",
        "lunar_phase",
        "daylight",
        "daylight_remaining",
        "time_to_sunrise",
        "golden_hour",
        "blue_hour",
        "magic_hours",
        "morning",
        "evening",
        "illuminated",
        "next_full_moon",
        "moon_age",
        "in_days",
        "active_now",
        "phases",
      ];

      for (const lang of Object.keys(ASTRONOMY_I18N)) {
        const texts = ASTRONOMY_I18N[lang];
        if (!texts) throw new Error(`ASTRONOMY_I18N is missing the "${lang}" dictionary`);
        for (const key of requiredKeys) {
          expect(texts).toHaveProperty(key);
        }
        // Check all moon phases exist
        const phases: MoonPhaseKey[] = [
          "new_moon",
          "waxing_crescent",
          "first_quarter",
          "waxing_gibbous",
          "full_moon",
          "waning_gibbous",
          "last_quarter",
          "waning_crescent",
        ];
        for (const phase of phases) {
          expect(texts.phases).toHaveProperty(phase);
        }
      }
    });
  });

  describe("ASTRONOMY_I18N dictionary completeness", () => {
    it("should have 14 languages", () => {
      const langs = Object.keys(ASTRONOMY_I18N);
      expect(langs.length).toBe(14);
      expect(langs).toContain("en");
      expect(langs).toContain("th");
      expect(langs).toContain("es");
      expect(langs).toContain("ja");
      expect(langs).toContain("zh");
      expect(langs).toContain("hi");
      expect(langs).toContain("fr");
      expect(langs).toContain("de");
      expect(langs).toContain("pt");
      expect(langs).toContain("ru");
      expect(langs).toContain("ar");
      expect(langs).toContain("ko");
      expect(langs).toContain("id");
      expect(langs).toContain("vi");
    });

    it("should have consistent structure across languages", () => {
      const enKeys = Object.keys(ASTRONOMY_I18N["en"] as object);
      for (const lang of Object.keys(ASTRONOMY_I18N)) {
        const dict = ASTRONOMY_I18N[lang];
        if (!dict) throw new Error(`ASTRONOMY_I18N is missing the "${lang}" dictionary`);
        // TS doesn't narrow `dict` after throw; cast to non-null for Object.keys.
        const keys = Object.keys(dict as object);
        expect(keys.sort()).toEqual(enKeys.sort());
      }
    });
  });
});
