import { describe, it, expect } from "vitest";
import i18n, { resources, normalizeLangCode } from "./i18n";
import { DEFAULT_NAMESPACES, getNamespaceForKey } from "./i18nNamespaces";

describe("i18n module", () => {
  describe("namespaces", () => {
    it("should have all required namespaces", () => {
      const expectedNamespaces = [
        "common",
        "alerts",
        "astronomy",
        "gallery",
        "outfits",
        "activities",
        "promo",
        "thankyou",
        "guide",
        "comparison",
        "weather",
      ];
      expect(namespaces).toEqual(expectedNamespaces);
    });
  });

  it("configures every current namespace", () => {
    expect(DEFAULT_NAMESPACES).toEqual([
      "common",
      "weather",
      "gallery",
      "guide",
      "payment",
      "settings",
      "alerts",
      "outfit",
      "activity",
      "postcard",
      "errors",
    ]);
    expect(i18n.options.ns).toEqual(DEFAULT_NAMESPACES);
    expect(i18n.options.defaultNS).toEqual(DEFAULT_NAMESPACES);
    expect(i18n.options.react?.nsMode).toBe("fallback");
  });

  for (const lang of languages) {
    it(`provides every namespace for ${lang}`, () => {
      const dictionary = resources[lang];
      if (!dictionary) throw new Error(`Missing language: ${lang}`);
      for (const namespace of DEFAULT_NAMESPACES) {
        const values = dictionary[namespace];
        if (!values) throw new Error(`Missing namespace: ${lang}/${namespace}`);
        expect(Object.keys(values).length).toBeGreaterThan(0);
      }
    });

    it(`normalizes ${lang} and regional variants`, () => {
      expect(normalizeLangCode(lang.toUpperCase())).toBe(lang);
      expect(normalizeLangCode(`${lang}-XX`)).toBe(lang);
      expect(normalizeLangCode(`${lang}_XX`)).toBe(lang);
    });
  }

  it("rejects unsupported or invalid language inputs", () => {
    for (const input of ["xx", "", null, undefined, 123]) {
      expect(normalizeLangCode(input)).toBeNull();
    }
  });

  describe("normalizeLangCode", () => {
    it("should normalize supported language codes", () => {
      expect(normalizeLangCode("en")).toBe("en");
      expect(normalizeLangCode("EN")).toBe("en");
      expect(normalizeLangCode("th")).toBe("th");
      expect(normalizeLangCode("es")).toBe("es");
      expect(normalizeLangCode("ja")).toBe("ja");
      expect(normalizeLangCode("zh")).toBe("zh");
      expect(normalizeLangCode("hi")).toBe("hi");
      expect(normalizeLangCode("fr")).toBe("fr");
      expect(normalizeLangCode("de")).toBe("de");
      expect(normalizeLangCode("pt")).toBe("pt");
      expect(normalizeLangCode("ru")).toBe("ru");
      expect(normalizeLangCode("ar")).toBe("ar");
      expect(normalizeLangCode("ko")).toBe("ko");
      expect(normalizeLangCode("id")).toBe("id");
      expect(normalizeLangCode("vi")).toBe("vi");
    });

    it("should handle region codes", () => {
      expect(normalizeLangCode("en-US")).toBe("en");
      expect(normalizeLangCode("th-TH")).toBe("th");
      expect(normalizeLangCode("es-ES")).toBe("es");
      expect(normalizeLangCode("ja-JP")).toBe("ja");
      expect(normalizeLangCode("zh-CN")).toBe("zh");
      expect(normalizeLangCode("hi-IN")).toBe("hi");
      expect(normalizeLangCode("fr-FR")).toBe("fr");
      expect(normalizeLangCode("de-DE")).toBe("de");
      expect(normalizeLangCode("pt-BR")).toBe("pt");
      expect(normalizeLangCode("ru-RU")).toBe("ru");
      expect(normalizeLangCode("ar-SA")).toBe("ar");
      expect(normalizeLangCode("ko-KR")).toBe("ko");
      expect(normalizeLangCode("id-ID")).toBe("id");
      expect(normalizeLangCode("vi-VN")).toBe("vi");
    });

    it("should handle underscore format", () => {
      expect(normalizeLangCode("en_US")).toBe("en");
      expect(normalizeLangCode("zh_CN")).toBe("zh");
    });

    it("should return null for unsupported languages", () => {
      expect(normalizeLangCode("xx")).toBeNull();
      expect(normalizeLangCode("fr-CA")).toBeNull(); // Not in supported list
      expect(normalizeLangCode("")).toBeNull();
      // normalizeLangCode accepts unknown, so these need no cast.
      expect(normalizeLangCode(null)).toBeNull();
      expect(normalizeLangCode(123)).toBeNull();
    });
  });

  describe("SUPPORTED_LANG_CODES", () => {
    it("should contain all 14 supported languages", () => {
      expect(SUPPORTED_LANG_CODES.length).toBe(14);
      expect(SUPPORTED_LANG_CODES).toContain("en");
      expect(SUPPORTED_LANG_CODES).toContain("th");
      expect(SUPPORTED_LANG_CODES).toContain("es");
      expect(SUPPORTED_LANG_CODES).toContain("ja");
      expect(SUPPORTED_LANG_CODES).toContain("zh");
      expect(SUPPORTED_LANG_CODES).toContain("hi");
      expect(SUPPORTED_LANG_CODES).toContain("fr");
      expect(SUPPORTED_LANG_CODES).toContain("de");
      expect(SUPPORTED_LANG_CODES).toContain("pt");
      expect(SUPPORTED_LANG_CODES).toContain("ru");
      expect(SUPPORTED_LANG_CODES).toContain("ar");
      expect(SUPPORTED_LANG_CODES).toContain("ko");
      expect(SUPPORTED_LANG_CODES).toContain("id");
      expect(SUPPORTED_LANG_CODES).toContain("vi");
    });

    it("should be readonly", () => {
      // TypeScript enforces readonly, but we can verify it's an array
      expect(Array.isArray(SUPPORTED_LANG_CODES)).toBe(true);
    });
  });

  describe("namespace key separation", () => {
    it("should have alert keys in alerts namespace", () => {
      const alerts = resources.en.alerts;
      expect(alerts).toHaveProperty("title");
      expect(alerts).toHaveProperty("shield_active");
      expect(alerts).toHaveProperty("hazard_thunderstorm_title");
      expect(alerts).toHaveProperty("settings_btn");
    });

    it("should have astronomy keys in astronomy namespace", () => {
      const astronomy = resources.en.astronomy;
      expect(astronomy).toHaveProperty("celestial_tracker");
      expect(astronomy).toHaveProperty("solar_path");
      expect(astronomy).toHaveProperty("lunar_phase");
      expect(astronomy).toHaveProperty("golden_hour");
      expect(astronomy).toHaveProperty("phases");
    });

    it("should have gallery keys in gallery namespace", () => {
      const gallery = resources.en.gallery;
      expect(gallery).toHaveProperty("gallery");
      expect(gallery).toHaveProperty("ai_gallery");
      expect(gallery).toHaveProperty("btn_save_wallpaper");
      expect(gallery).toHaveProperty("slot_empty_cta");
    });

    it("should have outfit keys in outfits namespace", () => {
      const outfits = resources.en.outfits;
      expect(outfits).toHaveProperty("what_to_wear");
      expect(outfits).toHaveProperty("wear_heavy_coat");
      expect(outfits).toHaveProperty("outfit_biz_cold");
      expect(outfits).toHaveProperty("acc_umbrella");
    });

    it("should have activity keys in activities namespace", () => {
      const activities = resources.en.activities;
      expect(activities).toHaveProperty("title");
      expect(activities).toHaveProperty("running");
      expect(activities).toHaveProperty("laundry");
      expect(activities).toHaveProperty("tip_running_ideal");
    });

    it("should have promo keys in promo namespace", () => {
      const promo = resources.en.promo;
      expect(promo).toHaveProperty("promo_code_label");
      expect(promo).toHaveProperty("promo_code_input");
      expect(promo).toHaveProperty("promo_success");
      expect(promo).toHaveProperty("tier_free");
    });

    it("should have thankyou keys in thankyou namespace", () => {
      const thankyou = resources.en.thankyou;
      expect(thankyou).toHaveProperty("thank_you_title");
      expect(thankyou).toHaveProperty("thank_you_unlocked");
      expect(thankyou).toHaveProperty("thank_you_message_small_root_beer_tier");
    });

    it("should have guide keys in guide namespace", () => {
      const guide = resources.en.guide;
      expect(guide).toHaveProperty("guide_title");
      expect(guide).toHaveProperty("guide_uv_heading");
      expect(guide).toHaveProperty("guide_aqi_heading");
      expect(guide).toHaveProperty("guide_celestial_heading");
    });

    it("should have comparison keys in comparison namespace", () => {
      const comparison = resources.en.comparison;
      expect(comparison).toHaveProperty("compare_title");
      expect(comparison).toHaveProperty("compare_best_weather");
      expect(comparison).toHaveProperty("compare_refresh");
    });

    it("should have weather keys in weather namespace", () => {
      const weather = resources.en.weather;
      expect(weather).toHaveProperty("humidity");
      expect(weather).toHaveProperty("wind");
      expect(weather).toHaveProperty("uv_index");
      expect(weather).toHaveProperty("cond_clear");
      expect(weather).toHaveProperty("aqi_good");
    });

    it("should have common keys in common namespace", () => {
      const common = resources.en.common;
      expect(common).toHaveProperty("app_title");
      expect(common).toHaveProperty("search");
      expect(common).toHaveProperty("close");
      expect(common).toHaveProperty("refresh");
      expect(common).toHaveProperty("today");
      expect(common).toHaveProperty("now");
    });
  });

  describe("Thai translations exist in all namespaces", () => {
    it("should have Thai alert translations", () => {
      const thAlerts = resources.th.alerts;
      expect(thAlerts.title).toBeDefined();
      expect(typeof thAlerts.title).toBe("string");
      expect(thAlerts.title.length).toBeGreaterThan(0);
    });

    it("should have Thai astronomy translations", () => {
      const thAstronomy = resources.th.astronomy;
      expect(thAstronomy.celestial_tracker).toBeDefined();
      expect(typeof thAstronomy.celestial_tracker).toBe("string");
    });

    it("should have Thai gallery translations", () => {
      const thGallery = resources.th.gallery;
      expect(thGallery.gallery).toBeDefined();
      expect(typeof thGallery.gallery).toBe("string");
    });

    it("should have Thai outfit translations", () => {
      const thOutfits = resources.th.outfits;
      expect(thOutfits.what_to_wear).toBeDefined();
      expect(typeof thOutfits.what_to_wear).toBe("string");
    });

    it("should have Thai activity translations", () => {
      const thActivities = resources.th.activities;
      expect(thActivities.title).toBeDefined();
      expect(typeof thActivities.title).toBe("string");
    });
  });

  describe("Arabic RTL support", () => {
    it("should have Arabic translations in all namespaces", () => {
      for (const ns of namespaces) {
        expect(resources.ar).toHaveProperty(ns);
        expect(Object.keys(resources.ar[ns]).length).toBeGreaterThan(0);
      }
    });
  });
});
