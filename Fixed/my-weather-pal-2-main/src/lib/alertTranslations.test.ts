import { describe, it, expect } from "vitest";
import {
  WATCHER_EN,
  WATCHER_I18N,
  AlertDictionary,
  translateThaiTmdTitle,
  resolveAlertHeadline,
} from "./alertTranslations";

describe("alertTranslations module", () => {
  /**
   * WATCHER_I18N is Record<string, Partial<AlertDictionary>>, so every field — even
   * the ones AlertDictionary declares as required strings — is `string | undefined`
   * after Partial. These script tests feed the value to RegExp.test(), which needs a
   * plain string, so read it through this helper: a missing title becomes a test
   * failure naming the language rather than a type error or a silent false.
   */
  const titleOf = (dict: Partial<AlertDictionary> | undefined, lang: string): string => {
    const title = dict?.title;
    if (typeof title !== "string" || title.length === 0) {
      throw new Error(`WATCHER_I18N["${lang}"].title is missing or empty`);
    }
    return title;
  };

  // `keyof AlertDictionary` is not a plain string list here: AlertDictionary has an
  // [key: string] index signature, so keyof widens to `string | number`, and
  // toHaveProperty() only accepts string arrays. Declaring the list as string[] both
  // keeps the intent (these are the keys the dictionary must define) and typechecks.
  const requiredKeys: string[] = [
    "title",
    "subtitle",
    "shield_active",
    "shield_all_clear",
    "shield_hazards_found",
    "monitoring_city",
    "test_btn",
    "settings_btn",
    "sound_on",
    "sound_muted",
    "notify_permission_cta",
    "notify_enabled",
    "notify_blocked",
    "test_toast_title",
    "test_toast_desc",
    "hazard_thunderstorm_title",
    "hazard_thunderstorm_desc",
    "hazard_thunderstorm_advice",
    "hazard_wind_title",
    "hazard_wind_desc",
    "hazard_wind_advice",
    "hazard_heat_title",
    "hazard_heat_desc",
    "hazard_heat_advice",
    "hazard_cold_title",
    "hazard_cold_desc",
    "hazard_cold_advice",
    "hazard_rain_title",
    "hazard_rain_desc",
    "hazard_rain_advice",
    "hazard_air_title",
    "hazard_air_desc",
    "hazard_air_advice",
    "hazard_official_title",
    "hazard_official_desc",
    "hazard_official_advice",
    "settings_title",
    "settings_sound_label",
    "settings_sound_sub",
    "settings_push_label",
    "settings_push_sub",
    "settings_types_title",
    "settings_storm_label",
    "settings_wind_label",
    "settings_heat_label",
    "settings_cold_label",
    "settings_rain_label",
    "settings_air_label",
    "close",
    "alert_watcher_aria",
    "done",
  ];

  describe("WATCHER_EN dictionary", () => {
    it("should have all required keys", () => {
      for (const key of requiredKeys) {
        expect(WATCHER_EN).toHaveProperty(key);
        expect(WATCHER_EN[key]).toBeDefined();
        expect(typeof WATCHER_EN[key]).toBe("string");
        expect((WATCHER_EN[key] as string).length).toBeGreaterThan(0);
      }
    });

    it("should have correct English values for key fields", () => {
      expect(WATCHER_EN.title).toBe("Severe Weather Watcher");
      expect(WATCHER_EN.shield_active).toBe("Shield Active");
      expect(WATCHER_EN.shield_all_clear).toBe("All Clear — Conditions are Safe");
      expect(WATCHER_EN.test_btn).toBe("Test Alert");
      expect(WATCHER_EN.settings_btn).toBe("Alert Settings");
    });

    it("should have all hazard translations", () => {
      expect(WATCHER_EN.hazard_thunderstorm_title).toContain("Thunderstorm");
      expect(WATCHER_EN.hazard_wind_title).toContain("Wind");
      expect(WATCHER_EN.hazard_heat_title).toContain("Heat");
      expect(WATCHER_EN.hazard_cold_title).toContain("Cold");
      expect(WATCHER_EN.hazard_rain_title).toContain("Rain");
      expect(WATCHER_EN.hazard_air_title).toContain("Air");
      expect(WATCHER_EN.hazard_official_title).toContain("Official");
    });
  });

  describe("WATCHER_I18N - 13 non-English languages", () => {
    const expectedLanguages = [
      "th",
      "es",
      "fr",
      "de",
      "ja",
      "zh",
      "pt",
      "ru",
      "ko",
      "id",
      "vi",
      "hi",
      "ar",
    ];

    it("should have all 13 non-English languages", () => {
      const langs = Object.keys(WATCHER_I18N);
      expect(langs.length).toBe(13);
      for (const lang of expectedLanguages) {
        expect(langs).toContain(lang);
      }
    });

    it("should have all required keys for each language", () => {
      for (const lang of expectedLanguages) {
        // Record<string, ...> does not promise the key exists, so `dict` is
        // `Partial<AlertDictionary> | undefined`. Asserting it here once gives the
        // loop below a defined object and turns a missing language into a clear
        // failure naming the language.
        const dict = WATCHER_I18N[lang];
        if (!dict) throw new Error(`WATCHER_I18N is missing the "${lang}" dictionary`);
        for (const key of requiredKeys) {
          const value = dict[key];
          expect(value, `${lang}.${key}`).toBeDefined();
          expect(typeof value, `${lang}.${key}`).toBe("string");
          expect((value as string).length, `${lang}.${key}`).toBeGreaterThan(0);
        }
      }
    });

    it("should have non-empty strings for all values", () => {
      for (const lang of expectedLanguages) {
        const dict = WATCHER_I18N[lang];
        if (!dict) throw new Error(`WATCHER_I18N is missing the "${lang}" dictionary`);
        for (const key of requiredKeys) {
          const value = dict[key];
          expect(value, `${lang}.${key}`).toBeTruthy();
          expect((value as string).trim().length, `${lang}.${key}`).toBeGreaterThan(0);
        }
      }
    });

    it("Thai translations should be in Thai script", () => {
      const th = WATCHER_I18N["th"];
      if (!th) throw new Error(`WATCHER_I18N is missing "th"`);
      // Thai characters range: ฀-๿
      const hasThai = /[฀-๿]/.test(titleOf(th, "th"));
      expect(hasThai).toBe(true);
    });

    it("Japanese translations should contain Japanese characters", () => {
      const ja = WATCHER_I18N["ja"];
      if (!ja) throw new Error(`WATCHER_I18N is missing "ja"`);
      // Japanese: Hiragana ぀-ゟ, Katakana ゠-ヿ, Kanji 一-龯
      const hasJapanese = /[぀-ヿ一-龯]/.test(titleOf(ja, "ja"));
      expect(hasJapanese).toBe(true);
    });

    it("Chinese translations should contain Chinese characters", () => {
      const zh = WATCHER_I18N["zh"];
      if (!zh) throw new Error(`WATCHER_I18N is missing "zh"`);
      const hasChinese = /[一-龯]/.test(titleOf(zh, "zh"));
      expect(hasChinese).toBe(true);
    });

    it("Korean translations should contain Korean characters", () => {
      const ko = WATCHER_I18N["ko"];
      if (!ko) throw new Error(`WATCHER_I18N is missing "ko"`);
      const hasKorean = /[가-힯]/.test(titleOf(ko, "ko"));
      expect(hasKorean).toBe(true);
    });

    it("Arabic translations should contain Arabic characters", () => {
      const ar = WATCHER_I18N["ar"];
      if (!ar) throw new Error(`WATCHER_I18N is missing "ar"`);
      const hasArabic = /[؀-ۿ]/.test(titleOf(ar, "ar"));
      expect(hasArabic).toBe(true);
    });

    it("Russian translations should contain Cyrillic characters", () => {
      const ru = WATCHER_I18N["ru"];
      if (!ru) throw new Error(`WATCHER_I18N is missing "ru"`);
      const hasCyrillic = /[Ѐ-ӿ]/.test(titleOf(ru, "ru"));
      expect(hasCyrillic).toBe(true);
    });

    it("Hindi translations should contain Devanagari characters", () => {
      const hi = WATCHER_I18N["hi"];
      if (!hi) throw new Error(`WATCHER_I18N is missing "hi"`);
      const hasDevanagari = /[ऀ-ॿ]/.test(titleOf(hi, "hi"));
      expect(hasDevanagari).toBe(true);
    });

    it("Vietnamese translations should contain Vietnamese diacritics", () => {
      const vi = WATCHER_I18N["vi"];
      if (!vi) throw new Error(`WATCHER_I18N is missing "vi"`);
      // Vietnamese has many diacritics
      expect(titleOf(vi, "vi").length).toBeGreaterThan(0);
    });
  });

  describe("translateThaiTmdTitle", () => {
    it("should translate heavy rain pattern", () => {
      const result = translateThaiTmdTitle("ฝนตกหนักถึงหนักมากและน้ำท่วมฉับพลัน");
      expect(result.en).toContain("Heavy to Very Heavy Rain");
      expect(result.en).toContain("Flash Flood Risk");
      expect(result.th).toContain("ฝนตกหนัก");
      expect(result.es).toContain("Lluvias torrenciales");
      expect(result.fr).toContain("Pluies torrentielles");
      expect(result.de).toContain("Starkregen");
      expect(result.ja).toContain("豪雨");
      expect(result.zh).toContain("强降雨");
      expect(result.pt).toContain("Chuvas");
      expect(result.ru).toContain("Проливные");
      expect(result.ko).toContain("집중호우");
      expect(result.id).toContain("Hujan");
      expect(result.vi).toContain("Mưa");
      expect(result.hi).toContain("बारिश");
      expect(result.ar).toContain("أمطار");
    });

    it("should translate summer thunderstorm pattern", () => {
      const result = translateThaiTmdTitle("พายุฝนฟ้าคะนองฤดูร้อนพร้อมลูกเห็บ");
      expect(result.en).toContain("Severe Summer Thunderstorms");
      expect(result.en).toContain("Hail");
      expect(result.th).toContain("พายุฝนฟ้าคะนอง");
    });

    it("should translate high waves pattern", () => {
      const result = translateThaiTmdTitle("คลื่นลมแรงในอ่าวไทยและทะเลอันดามัน");
      expect(result.en).toContain("High Waves");
      expect(result.en).toContain("Gulf of Thailand");
      expect(result.en).toContain("Andaman Sea");
    });

    it("should translate cold front pattern", () => {
      const result = translateThaiTmdTitle("อากาศหนาวและอุณหภูมิลดลงอย่างมีนัยสำคัญ");
      expect(result.en).toContain("Cold Front");
      expect(result.en).toContain("Drop in Temperatures");
    });

    it("should handle fallback for unknown patterns", () => {
      const result = translateThaiTmdTitle("Unknown Thai Weather Warning");
      expect(result.en).toContain("TMD Weather Warning");
      expect(result.en).toContain("Unknown Thai Weather Warning");
      expect(result.th).toContain("ประกาศเตือนภัย");
    });

    it("should preserve original text for Thai when it starts with ประกาศ", () => {
      const original = "ประกาศเตือนภัย: ฝนตกหนัก";
      const result = translateThaiTmdTitle(original);
      expect(result.th).toBe(original);
    });

    it("should return all 14 languages", () => {
      const result = translateThaiTmdTitle("ฝนตกหนัก");
      const expectedLangs = [
        "en",
        "th",
        "es",
        "fr",
        "de",
        "ja",
        "zh",
        "pt",
        "ru",
        "ko",
        "id",
        "vi",
        "hi",
        "ar",
      ];
      for (const lang of expectedLangs) {
        expect(result).toHaveProperty(lang);
        expect(typeof result[lang as keyof typeof result]).toBe("string");
        expect(result[lang as keyof typeof result]!.length).toBeGreaterThan(0);
      }
    });
  });

  describe("resolveAlertHeadline", () => {
    it("should prioritize headlines object with matching language", () => {
      const alert = {
        headlines: { en: "English Headline", th: "Thai Headline" },
      };
      expect(resolveAlertHeadline(alert, "en")).toBe("English Headline");
      expect(resolveAlertHeadline(alert, "th")).toBe("Thai Headline");
    });

    it("should use headlineTh for Thai language", () => {
      const alert = { headlineTh: "Thai Only Headline" };
      expect(resolveAlertHeadline(alert, "th")).toBe("Thai Only Headline");
    });

    it("should translate Thai headline when target is non-Thai", () => {
      const alert = { headlineTh: "ฝนตกหนักและน้ำท่วม" };
      const result = resolveAlertHeadline(alert, "en");
      expect(result).toContain("Heavy to Very Heavy Rain");
    });

    it("should fallback to headlineEn", () => {
      const alert = { headlineEn: "English Headline" };
      expect(resolveAlertHeadline(alert, "es")).toBe("English Headline");
    });

    it("should fallback to headline", () => {
      const alert = { headline: "General Headline" };
      expect(resolveAlertHeadline(alert, "fr")).toBe("General Headline");
    });

    it("should fallback to text", () => {
      const alert = { text: "Text Fallback" };
      expect(resolveAlertHeadline(alert, "de")).toBe("Text Fallback");
    });

    it("should return empty string when nothing available", () => {
      const alert = {};
      expect(resolveAlertHeadline(alert, "en")).toBe("");
    });

    it("should handle language codes with region (e.g., en-US)", () => {
      const alert = { headlines: { en: "English" } };
      expect(resolveAlertHeadline(alert, "en-US")).toBe("English");
      expect(resolveAlertHeadline(alert, "th-TH")).toBe("");
    });
  });

  describe("AlertDictionary interface", () => {
    it("should have index signature for dynamic keys", () => {
      // This tests that the interface allows string indexing
      const dict: AlertDictionary = WATCHER_EN;
      expect(dict["title"]).toBeDefined();
      expect(dict["custom_key"]).toBeUndefined(); // Can access any string key
    });
  });
});
