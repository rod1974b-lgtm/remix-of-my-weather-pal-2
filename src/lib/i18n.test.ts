import { describe, it, expect } from "vitest";
import i18n, { resources, normalizeLangCode } from "./i18n";
import { DEFAULT_NAMESPACES, getNamespaceForKey } from "./i18nNamespaces";

const languages = ["en", "th", "es", "ja", "zh", "hi", "fr", "de", "pt", "ru", "ar", "ko", "id", "vi"];

describe("i18n configuration", () => {
  it("provides resources for all 14 supported languages", () => {
    expect(Object.keys(resources).sort()).toEqual([...languages].sort());
  });

  it("configures every current namespace", () => {
    expect(DEFAULT_NAMESPACES).toEqual([
      "common", "weather", "gallery", "guide", "payment", "settings",
      "alerts", "outfit", "activity", "postcard", "errors",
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

  it("routes representative keys to the current namespace structure", () => {
    expect(getNamespaceForKey("app_title")).toBe("common");
    expect(getNamespaceForKey("humidity")).toBe("weather");
    expect(getNamespaceForKey("ai_gallery")).toBe("gallery");
    expect(getNamespaceForKey("error_boundary_title")).toBe("errors");
    expect(getNamespaceForKey("not_a_translation_key")).toBeNull();
  });
});
