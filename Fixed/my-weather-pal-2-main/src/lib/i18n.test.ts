/**
 * i18n regression tests.
 *
 * WHY THIS FILE WAS REWRITTEN (2026-12-11)
 *   The copy at root `src/lib/i18n.test.ts` could not run. It referenced three
 *   identifiers that nothing defines or imports: `namespaces`, `languages` and
 *   `SUPPORTED_LANG_CODES`. `SUPPORTED_LANG_CODES` exists only as a module-private
 *   const at i18n.ts:33, so it is not importable. Its `for (const lang of languages)`
 *   loop sits at describe-body level, so vitest threw a ReferenceError while COLLECTING
 *   the file — every test in it failed before one assertion ran. tsconfig.json excludes
 *   test files from tsc, which is the only reason `tsc --noEmit` was green while CI's
 *   `bun run test:run` was not. (Measured: 94 strict-mode errors in that file.)
 *
 *   It also asserted a namespace model this codebase does not have. Six of its eleven
 *   expected namespaces — astronomy, outfits, activities, promo, thankyou, comparison —
 *   appear zero times in the real namespace definitions. And it expected
 *   `normalizeLangCode("fr-CA")` to be null; the real function returns "fr" because it
 *   only compares the primary subtag.
 *
 * WHAT THIS FILE GUARDS
 *   1. The real namespace set, and that i18next is initialised with all of it as
 *      defaultNS + ns, with react nsMode "fallback". Losing either made ~230 labels
 *      render as raw identifiers — see the comment above i18n.ts:1258.
 *   2. That each of the 14 languages gets all 11 namespaces with the same key set as
 *      English, so a locale cannot silently lose keys during the split.
 *   3. That bare t(key) finds a key in any namespace, in every language.
 *   4. normalizeLangCode's real behaviour, including the case the old file got wrong.
 *   5. The helpers themselves, via sabotage (last describe). A guard that cannot fail
 *      is decoration.
 *
 * EVERY NUMBER IS A SNAPSHOT, AND WHERE IT CAME FROM
 *   Measured 2026-12-11 against root's `src/lib/i18n.ts` + `i18nNamespaces.ts`, compiled
 *   with the project's own tsc and executed against the real locale data (i18next 26.7.2).
 *   Exact counts are used rather than "greater than zero" so that drift is visible. If a
 *   locale file legitimately changes a number, update the constant in the same commit and
 *   say why. Counts as of 2026-12-17: 11 namespaces, 14 languages, 1,173 keys per
 *   language (see EXPECTED_KEY_COUNTS), 3 keys whose stored value is the key itself,
 *   14 non-string values (postcard.styles). The 1,033 that stood here was the
 *   2026-12-11 snapshot and had not been raised when 140 more keys were added on
 *   2026-12-13 and 29 on 2026-12-15 — the constants below were current, this
 *   sentence was not.
 */
import { describe, expect, it } from "vitest";
import i18n, {
  baseKeys,
  hasTranslationKey,
  normalizeLangCode,
  resources,
  translateIfKey,
} from "./i18n";
import type { SupportedLang } from "./i18n";
import {
  DEFAULT_NAMESPACES,
  NAMESPACE_DISPLAY_NAMES,
  NAMESPACE_KEY_MAP,
  getNamespaceForKey,
} from "./i18nNamespaces";
import type { NamespaceKey } from "./i18nNamespaces";

// ---------------------------------------------------------------------------
// Snapshot constants.
// ---------------------------------------------------------------------------
const EXPECTED_NAMESPACES: NamespaceKey[] = [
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
];

const EXPECTED_LANG_CODES: string[] = [
  "en",
  "th",
  "es",
  "ja",
  "zh",
  "hi",
  "fr",
  "de",
  "pt",
  "ru",
  "ar",
  "ko",
  "id",
  "vi",
];

/** Keys per namespace. Identical in every language (parity is asserted below). */
const EXPECTED_KEY_COUNTS: Record<NamespaceKey, number> = {
  common: 370,
  weather: 108, // was 78; +30 narrative keys 2026-12-31 (narr_* — measured by walking i18next resources; the narr keys are listed under the weather namespace in i18nNamespaces.ts)
  gallery: 169, // was 160; +tag_atmospheric 2026-12-20; +7 wallpaper-strip keys 2026-12-21 (item 4); +gallery_condition_preview 2026-12-21 (item 5)
  guide: 211,
  payment: 108, // was 79; E2 remainder added 29 tier/redeem keys
  settings: 69,
  alerts: 81,
  outfit: 24,
  activity: 60,
  postcard: 21,
  errors: 13,
};

// 1,033 as snapshotted 2026-12-11, plus the 13 Landmarks-tab style keys added
// 2026-12-13 (lib/i18nExtraPart5.ts) and the 90 Group-E2 keys added 2026-12-13
// (lib/i18nExtraPart6.ts), each in all 14 languages.
// E2 remainder (2026-12-15): 29 tier/redeem keys × 14 languages added to i18nExtraPart6.
// 2026-12-17 (commit 8337a5f): +9 in `common` — no_results, search_failed,
// slots_tier_hint, radar_minus_2h, privacy_s5_payments, privacy_s5_item1/2/3 and
// activity_level_ideal. Total 1,174.
// 2026-12-17 (same day, after translation): activity_level_ideal REMOVED. It had no
// consumer — the only reference anywhere is commented out in ActivityBadge.tsx:48,
// and that comment explains why the aria-label was withdrawn (an aria-label replaces
// the visible text for a screen reader, so the English label would have overwritten a
// correct Thai reading). A key nobody renders still counts here and still needs 13
// translations, so it is deleted rather than translated. common 349, total 1,173.
// 2026-12-18 (Settings round, uncommitted at the time): +10 in `common`, all ten
// from Fixed/tools-additions-2026-12-18/i18n_additions_2026_12_18.json -
// adfree_active_until, adfree_forever, adfree_not_active, adfree_status_title,
// adfree_time_left, companion_hint, companion_hide, companion_settings_title,
// companion_show, pay_gpay_not_configured. None added to any other namespace.
// Re-measured 2026-12-19 by bundling src/lib/i18n.ts with esbuild and walking
// resources[]: 1,183 keys in all 14 languages, `common` 359, every other namespace
// unchanged, and the English-valued-key counts back to their pre-8337a5f baseline
// (de 116, pt 106, fr 105, es 104, vi 95, ja 94, ru 93, id 100, hi 92, ar 92,
// ko 90, zh 89, th 14) — all still under MAX_UNTRANSLATED_KEYS = 130. The ten new
// keys are translated in all 14 languages, which is why none of them shows up there.
// 2026-12-20 (translation round): 957 dictionary values that held the English text
// were replaced with real translations, and 14 keys (7 atmosphere_* names,
// 5 style_wash_* names, size_label, wallpaper_size_aria) were added to all 13
// non-English locales. Re-measured the same way: 1,184 keys in all 14 languages
// (`gallery` 161 after tag_atmospheric, everything else unchanged), 0 keys absent
// in any language, and English-valued counts down to de 38, pt 27, fr 26, es 24,
// id 21, vi 15, ru 13, ja 12, hi 12, ar 12, th 14, ko 10, zh 9. What remains is
// deliberately English: the product name, payment/brand names (PayPal, Buy Me a
// Coffee, Google AdMob, Median.co, AQI), the S/M/L size glyphs, and words that are
// the same word in the target language (de "Wind", fr "Guide", id "Landmark").
// 2026-12-21 (item 4, full-screen wallpaper): +7 keys in `gallery`, all seven written
// in all 14 languages (wallpaper_preview_label, btn_remove_wallpaper, wallpaper_full_screen,
// wallpaper_preview_compact, wallpaper_preview_tall, wallpaper_preview_full,
// wallpaper_hidden_by_sky). Re-measured the same way: 1,191 keys in all 14 languages,
// `gallery` 168, every other namespace unchanged, 0 keys absent in any language, and the
// English-valued counts unchanged at de 38 / pt 27 / fr 26 / es 24 / id 21 / vi 15 /
// ru 13 / ja 12 / hi 12 / ar 12 / th 14 / ko 10 / zh 9 — i.e. none of the seven landed as
// English in any locale.
// 2026-12-21 (item 5, one gallery surface): +1 key in `gallery`, written in all 14
// languages (gallery_condition_preview — the /gallery page's "no forecast cached for
// this city yet" line). Re-measured the same way (src copied to a Linux dir, compiled
// with this repo's tsc to ESM, resources[] walked): 1,192 keys in all 14 languages,
// `gallery` 169, every other namespace unchanged, 0 keys absent in any language. The
// English-valued counts measured de 38 / pt 27 / fr 27 / es 24 / id 21 / vi 15 / ru 13 /
// ja 12 / hi 12 / ar 12 / th 14 / ko 10 / zh 9. fr is 27, not 26: `wallpaper_preview_compact`
// (item 4, added 2026-12-21) stored the literal "Compact" in French, so it counts as
// English-valued. That is a pre-existing item-4 value, not a new key of this round —
// flagged in Fixed/GALLERY_UNIFICATION_2026-12-21.md rather than silently absorbed.
// 2026-12-22 (item 8, day/night summary): +5 keys in `common`, written in all 14
// languages (dnd_day, dnd_night, dnd_up_to, dnd_down_to, dnd_rain). dnd_up_to /
// dnd_down_to interpolate {{temp}}, dnd_rain interpolates {{amount}} + {{unit}}.
// Re-measured the same way (src compiled to ESM, resources[] walked): 1,197 keys
// in all 14 languages, `common` 364, every other namespace unchanged, 0 keys absent
// in any language. The English-valued counts measured de 38 / pt 27 / fr 26 / es 24 /
// id 21 / vi 15 / ru 13 / ja 12 / hi 12 / ar 12 / th 14 / ko 10 / zh 9 — i.e. none
// of the five landed as English in any locale.
// Every figure here is still under MAX_UNTRANSLATED_KEYS = 130.
// 2026-12-24: the audit's "+3 searching, no_results, search_failed" was a no-op double-count —
// those 3 keys were already in the locale data (routed to common by default) before they were
// re-listed in NAMESPACE_KEY_MAP, so the total is unchanged from the 1,204 snapshot.
// 2026-12-31: +25 narrative keys in `common` (narr_opener, 4 narr_muggy_*, 4 narr_rain_*,
// 5 narr_band_*, 6 narr_move_*, 3 narr_wet_*). All 25 written in all 14 languages in
// this round; every key is translated, so English-valued counts are unchanged.
const EXPECTED_TOTAL_KEYS = 1_234;

/**
 * The only English keys whose stored value equals the key name, i.e. keys added
 * without a translation. i18next echoes such a key back, so bare-lookup tests have
 * to allow exactly these.
 */
const EXPECTED_RAW_PLACEHOLDERS: string[] = ["weather.recently", "alerts.away", "postcard.says"];

/** `postcard.styles` is a nested object (vintage/polaroid/minimal) — one per language. */
const EXPECTED_NON_STRING_VALUES = EXPECTED_LANG_CODES.length;

/**
 * Highest number of keys whose value is still byte-identical to English. Snapshot on
 * 2026-12-11: th 14, zh 89, ar 92, hi 92, ru 93, ja 94, ko 90, vi 95, id 99, es 104,
 * fr 104, pt 106, de 116 — brand names and a few shared terms stay English. This is a
 * one-way alarm: above 130 something is going untranslated. Improving translation drops
 * the count and this still passes.
 */
const MAX_UNTRANSLATED_KEYS = 130;

/**
 * One key per namespace that is a genuinely translated string in all 14 languages.
 * Used by the cross-namespace lookup guard: if defaultNS or ns regresses, a bare t()
 * stops finding the non-default namespaces and this fails. (The namespace labels here are
 * documentation — lookup searches all of defaultNS, so a key moving between namespaces
 * would not be caught by this particular test; the routing test covers that.)
 */
const SAMPLE_KEY_PER_NAMESPACE: Record<NamespaceKey, string> = {
  common: "app_tagline",
  weather: "humidity",
  gallery: "next_artwork",
  guide: "what_to_wear",
  payment: "bmc_sub",
  settings: "menu_title",
  alerts: "alerts",
  outfit: "wear_active_heavy",
  activity: "title",
  postcard: "styleLabel",
  errors: "error_404_title",
};

// ---------------------------------------------------------------------------
// Helpers. Read-only — the only mutation anywhere is on a clone, in the last describe.
// ---------------------------------------------------------------------------
type Dict = Record<string, Record<string, unknown>>;

/** Narrowed copy of `resources[lang]` as plain objects, or a thrown error. */
function dictFor(lang: string): Dict {
  const raw = resources[lang];
  if (!raw) throw new Error(`Missing language resources: ${lang}`);
  const dict: Dict = {};
  for (const [ns, values] of Object.entries(raw)) {
    dict[ns] = { ...(values as Record<string, unknown>) };
  }
  return dict;
}

function cloneDict(dict: Dict): Dict {
  const copy: Dict = {};
  for (const [ns, values] of Object.entries(dict)) {
    copy[ns] = { ...values };
  }
  return copy;
}

function keyCountByNamespace(dict: Dict): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const ns of Object.keys(dict)) {
    const values = dict[ns];
    counts[ns] = values ? Object.keys(values).length : 0;
  }
  return counts;
}

function keysOf(dict: Dict, ns: string): string[] {
  return Object.keys(dict[ns] ?? {});
}

/** Keys present in English but missing from `other`, and vice versa. */
function keySetDiff(en: Dict, other: Dict): { missing: string[]; extra: string[] } {
  const missing: string[] = [];
  const extra: string[] = [];
  for (const ns of Object.keys(en)) {
    const otherNs = other[ns] ?? {};
    for (const key of Object.keys(en[ns] ?? {})) {
      if (!(key in otherNs)) missing.push(`${ns}.${key}`);
    }
    for (const key of Object.keys(otherNs)) {
      if (!(key in (en[ns] ?? {}))) extra.push(`${ns}.${key}`);
    }
  }
  return { missing, extra };
}

/** Keys whose value in `other` is byte-identical to English. */
function untranslatedKeys(en: Dict, other: Dict): string[] {
  const same: string[] = [];
  for (const [ns, values] of Object.entries(en)) {
    const otherNs = other[ns];
    if (!otherNs) continue;
    for (const [key, value] of Object.entries(values)) {
      if (key in otherNs && otherNs[key] === value) same.push(`${ns}.${key}`);
    }
  }
  return same;
}

/**
 * Keys that `t()` cannot resolve — i18next returns the key itself when nothing matches,
 * so value === key means "not found".
 */
function unresolvableKeys(dict: Dict, lng: string): string[] {
  const translate = i18n.getFixedT(lng);
  const misses: string[] = [];
  for (const ns of Object.keys(dict)) {
    for (const key of keysOf(dict, ns)) {
      if (translate(key) === key) misses.push(`${ns}.${key}`);
    }
  }
  return misses;
}

// ---------------------------------------------------------------------------
describe("i18n namespaces (the ones this app really has)", () => {
  it("defines exactly the 11 shipped namespaces, in order", () => {
    expect(DEFAULT_NAMESPACES).toEqual(EXPECTED_NAMESPACES);
  });

  it("does not define the six namespaces the previous test claimed", () => {
    // astronomy / outfits / activities / promo / thankyou / comparison were asserted by
    // the file this replaced. None of them exists in any namespace definition, and
    // buildNamespaceResources() has nowhere to put a key under them.
    for (const ghost of ["astronomy", "outfits", "activities", "promo", "thankyou", "comparison"]) {
      expect(DEFAULT_NAMESPACES).not.toContain(ghost);
      expect(NAMESPACE_KEY_MAP[ghost as NamespaceKey]).toBeUndefined();
      expect(NAMESPACE_DISPLAY_NAMES[ghost as NamespaceKey]).toBeUndefined();
    }
  });

  it("map, display names and defaults cover the same namespace set", () => {
    expect(Object.keys(NAMESPACE_KEY_MAP).sort()).toEqual([...EXPECTED_NAMESPACES].sort());
    expect(Object.keys(NAMESPACE_DISPLAY_NAMES).sort()).toEqual([...EXPECTED_NAMESPACES].sort());
  });

  it("gives every namespace a non-empty display name", () => {
    for (const ns of EXPECTED_NAMESPACES) {
      const name = NAMESPACE_DISPLAY_NAMES[ns];
      expect(typeof name).toBe("string");
      expect(name.length).toBeGreaterThan(0);
    }
  });
});

describe("i18next initialisation", () => {
  it("registers every namespace as ns and defaultNS", () => {
    expect(i18n.options.ns).toEqual(EXPECTED_NAMESPACES);
    expect(i18n.options.defaultNS).toEqual(EXPECTED_NAMESPACES);
  });

  it("keeps react nsMode 'fallback' and useSuspense off", () => {
    // Configuration guard only. nsMode is a react-i18next option: it decides which
    // namespaces useTranslation() builds t() from, and this file never mounts a component,
    // so no behavioural test here can prove it. The behaviour it protects — 58 bare
    // useTranslation() calls finding keys in any namespace — is guarded by defaultNS/ns
    // below and by the lookup tests. Regression if either is dropped: ~230 labels rendered
    // as their own identifiers (see the comment above i18n.ts:1258).
    expect(i18n.options.react?.nsMode).toBe("fallback");
    expect(i18n.options.react?.useSuspense).toBe(false);
  });

  it("falls back to English and leaves interpolation escaping off", () => {
    expect(i18n.options.fallbackLng).toEqual(["en"]);
    expect(i18n.options.interpolation?.escapeValue).toBe(false);
  });
});

describe("built resources", () => {
  it("has all 14 languages and nothing extra", () => {
    expect(Object.keys(resources)).toEqual(EXPECTED_LANG_CODES);
  });

  it("gives every language all 11 namespaces", () => {
    for (const lang of EXPECTED_LANG_CODES) {
      const dict = dictFor(lang);
      const present = Object.keys(dict).sort();
      expect(present, `${lang} namespaces`).toEqual([...EXPECTED_NAMESPACES].sort());
      for (const ns of EXPECTED_NAMESPACES) {
        expect(keysOf(dict, ns).length).toBeGreaterThan(0);
      }
    }
  });

  it("matches the snapshot key counts, per namespace", () => {
    const counts = keyCountByNamespace(dictFor("en"));
    const actual: Record<string, number> = {};
    for (const ns of EXPECTED_NAMESPACES) {
      actual[ns] = counts[ns] ?? 0;
    }
    expect(actual).toEqual(EXPECTED_KEY_COUNTS);
    const total = EXPECTED_NAMESPACES.reduce((sum, ns) => sum + (actual[ns] ?? 0), 0);
    expect(total).toBe(EXPECTED_TOTAL_KEYS);
  });

  it("every language has the same key set as English, per namespace", () => {
    const en = dictFor("en");
    for (const lang of EXPECTED_LANG_CODES) {
      if (lang === "en") continue;
      // expect the pair as one object so vitest prints which keys drifted.
      expect(keySetDiff(en, dictFor(lang)), `${lang} key parity`).toEqual({
        missing: [],
        extra: [],
      });
    }
  });

  it("files each key in the namespace NAMESPACE_KEY_MAP assigns it to", () => {
    // buildNamespaceResources() routes every key through getNamespaceForKey(). A key
    // that landed elsewhere would be invisible to lookups. "common" is the deliberate
    // catch-all for keys the map does not list.
    const violations: string[] = [];
    for (const lang of EXPECTED_LANG_CODES) {
      const dict = dictFor(lang);
      for (const ns of EXPECTED_NAMESPACES) {
        for (const key of keysOf(dict, ns)) {
          const mapped = getNamespaceForKey(key);
          if (ns === "common") {
            if (mapped !== null && mapped !== "common") violations.push(`${lang}.${ns}.${key}`);
          } else if (mapped !== ns) {
            violations.push(`${lang}.${ns}.${key}`);
          }
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("holds exactly the 3 known placeholder keys (value === key name)", () => {
    const raw: string[] = [];
    for (const [ns, values] of Object.entries(dictFor("en"))) {
      for (const [key, value] of Object.entries(values)) {
        if (value === key) raw.push(`${ns}.${key}`);
      }
    }
    // A new entry here means a key was added without a translation.
    expect(raw.sort()).toEqual([...EXPECTED_RAW_PLACEHOLDERS].sort());
  });

  it("has exactly the known non-string values: postcard.styles, one per language", () => {
    const found: string[] = [];
    for (const lang of EXPECTED_LANG_CODES) {
      const dict = dictFor(lang);
      for (const [ns, values] of Object.entries(dict)) {
        for (const [key, value] of Object.entries(values)) {
          if (typeof value !== "string") found.push(`${lang}.${ns}.${key}`);
        }
      }
    }
    expect(found).toEqual(EXPECTED_LANG_CODES.map((lang) => `${lang}.postcard.styles`));
    expect(found.length).toBe(EXPECTED_NON_STRING_VALUES);
  });

  it("no translation is a placeholder left in from authoring", () => {
    // WHY: on 2026-12-13 the Group E2 batch shipped `uv_advice_low` in English as the
    // literal "ORIGINAL ENGLISH STRING". Every other guard in this file missed it:
    // key parity passed (all 14 had the key), the raw-placeholder check passed (that
    // only finds values equal to the KEY name), and the untranslated-count check only
    // compares NON-English languages against English. A placeholder only shows up in
    // English, which no other test here inspects for sense.
    // This is a pattern scan, not an allowlist, so a differently-worded placeholder fails too.
    //
    // TWO TRAPS THIS PATTERN HAD TO SURVIVE, both found by running it against the live data:
    //
    // 1. Case-insensitivity. With /i the first version flagged 10 real strings, all Spanish:
    //    "Borrar todo" and "Elegir Otro Método" — Spanish "todo" means "all" and "método"
    //    contains "todo". A guard that cries on correct Spanish gets deleted, so the markers
    //    are case-sensitive; lowercase "placeholder" is listed explicitly because it cannot be
    //    Spanish or Portuguese content.
    //
    // 2. Backreference numbering. `(.)\1{4,}` looks like "any character 5 times". Inside a
    //    larger alternation it is not: \1 refers to the FIRST capture group in the whole
    //    pattern, which is the word alternation. When that group did not participate in the
    //    match, \1 matched the empty string, so `\1{4,}` matched everywhere and the pattern
    //    reported 15,890 of 15,904 translations as defects while looking perfectly normal.
    //    Group 1 in the final pattern is the repeated-character group only — `(?:...)` is
    //    non-capturing for exactly this reason. If you add a capturing group here, this test
    //    stops testing anything.
    //
    // Measured 2026-12-13 against the compiled dictionaries: 0 offenders across all 14
    // languages, and 8 of 8 injected defects caught ("ORIGINAL ENGLISH STRING", "placeholder",
    // "TODO: add", "FIXME later", "TBD", "lorem ipsum", "DUMMY value", "", and "aaaaa").
    const MARKER =
      /\b(?:ORIGINAL|PLACEHOLDER|placeholder|DUMMY)\b|\bTODO:|FIXME|\bTBD\b|lorem ipsum|^\s*$|(.)\1{4,}/;
    const offenders: string[] = [];
    for (const lang of EXPECTED_LANG_CODES) {
      const dict = dictFor(lang);
      for (const [ns, values] of Object.entries(dict)) {
        for (const [key, value] of Object.entries(values)) {
          if (typeof value !== "string") continue;
          if (MARKER.test(value)) {
            offenders.push(`${lang}.${ns}.${key} = ${value.slice(0, 60)}`);
          }
        }
      }
    }
    expect(offenders, `placeholder-looking translations: ${offenders.join(" | ")}`).toEqual([]);
  });
});

describe("cross-namespace lookup (what the user actually sees)", () => {
  it("bare t(key) resolves one key from every namespace, in every language", () => {
    for (const lang of EXPECTED_LANG_CODES) {
      const translate = i18n.getFixedT(lang);
      for (const ns of EXPECTED_NAMESPACES) {
        const key = SAMPLE_KEY_PER_NAMESPACE[ns];
        const value = translate(key);
        // Value === key means the namespace was not searched.
        expect(value, `${lang} ${ns}.${key}`).not.toBe(key);
        expect(typeof value).toBe("string");
        expect((value as string).length).toBeGreaterThan(0);
      }
    }
  });

  it("fails to resolve only the 3 placeholders, and only in English", () => {
    // Length is asserted before the array so a regression prints a short message. When
    // defaultNS regressed, every non-default key became unresolvable and a plain array
    // comparison dumped all 1,033 of them into the log.
    const en = dictFor("en");
    const expectedCount = EXPECTED_RAW_PLACEHOLDERS.length;
    for (const lang of EXPECTED_LANG_CODES) {
      const misses = unresolvableKeys(en, lang).sort();
      if (lang === "en") {
        expect(misses.length, `English unresolved count: ${misses.slice(0, 8).join(", ")}`).toBe(
          expectedCount,
        );
        expect(misses.join(",")).toEqual([...EXPECTED_RAW_PLACEHOLDERS].sort().join(","));
      } else {
        expect(
          misses.length,
          `${lang} could not resolve ${misses.length} keys, e.g. ${misses.slice(0, 8).join(", ")}`,
        ).toBe(0);
      }
    }
  });

  it("translations differ per language (no hardcoded English fallback)", () => {
    const en = dictFor("en");
    const counts: Record<string, number> = {};
    for (const lang of EXPECTED_LANG_CODES) {
      if (lang === "en") continue;
      counts[lang] = untranslatedKeys(en, dictFor(lang)).length;
    }
    for (const lang of EXPECTED_LANG_CODES) {
      if (lang === "en") continue;
      const count = counts[lang] ?? -1;
      expect(count, `${lang} untranslated keys: ${count}`).toBeLessThanOrEqual(
        MAX_UNTRANSLATED_KEYS,
      );
    }
  });

  it("Thai and Arabic have full key coverage (the RTL script included)", () => {
    for (const lang of ["th", "ar"]) {
      const dict = dictFor(lang);
      const counts = keyCountByNamespace(dict);
      for (const ns of EXPECTED_NAMESPACES) {
        expect(counts[ns], `${lang}.${ns}`).toBe(EXPECTED_KEY_COUNTS[ns]);
      }
    }
  });
});

describe("normalizeLangCode", () => {
  it("accepts all 14 codes", () => {
    for (const code of EXPECTED_LANG_CODES) {
      expect(normalizeLangCode(code)).toBe(code);
    }
  });

  it("accepts upper and mixed case", () => {
    expect(normalizeLangCode("EN")).toBe("en");
    expect(normalizeLangCode("Th")).toBe("th");
    expect(normalizeLangCode("eN")).toBe("en");
  });

  it("strips regional suffixes — primary-subtag matching, not a regional whitelist", () => {
    expect(normalizeLangCode("en-US")).toBe("en");
    expect(normalizeLangCode("th-TH")).toBe("th");
    expect(normalizeLangCode("ja-JP")).toBe("ja");
    expect(normalizeLangCode("pt-BR")).toBe("pt");
    expect(normalizeLangCode("ar-EG")).toBe("ar");
    expect(normalizeLangCode("vi-VN")).toBe("vi");
    expect(normalizeLangCode("en-US-POSIX")).toBe("en");
    expect(normalizeLangCode("zh-Hant-TW")).toBe("zh");
  });

  it("accepts underscore separators", () => {
    expect(normalizeLangCode("en_US")).toBe("en");
    expect(normalizeLangCode("zh_CN")).toBe("zh");
    expect(normalizeLangCode("th_TH")).toBe("th");
  });

  it("trims surrounding whitespace", () => {
    expect(normalizeLangCode(" fr ")).toBe("fr");
  });

  it("maps fr-CA to 'fr' — the previous test expected null and was wrong", () => {
    // normalizeLangCode compares only the primary subtag, so every fr-* variant
    // resolves to "fr". Root's file asserted null here, i.e. behaviour the code never
    // had, and it would have failed even if the file could have run.
    expect(normalizeLangCode("fr-CA")).toBe("fr");
  });

  it("returns null for unsupported input", () => {
    for (const input of ["xx", "xx-YY", "", "   ", "english", "fra"]) {
      expect(normalizeLangCode(input)).toBeNull();
    }
  });

  it("returns null for non-strings instead of throwing", () => {
    for (const input of [null, undefined, 123, {}, [], true]) {
      expect(normalizeLangCode(input)).toBeNull();
    }
  });

  it("accepted codes are SupportedLang", () => {
    const accepted: SupportedLang[] = [...EXPECTED_LANG_CODES] as SupportedLang[];
    for (const code of EXPECTED_LANG_CODES) {
      const result = normalizeLangCode(`${code}-XX`);
      expect(result !== null && accepted.includes(result)).toBe(true);
    }
  });
});

describe("key lookup helpers", () => {
  it("hasTranslationKey finds keys in any namespace", () => {
    expect(hasTranslationKey("humidity")).toBe(true); // weather
    expect(hasTranslationKey("app_title")).toBe(true); // common
    expect(hasTranslationKey("hazard_thunderstorm_title")).toBe(true); // alerts
    expect(hasTranslationKey("shield_active")).toBe(true); // alerts
  });

  it("hasTranslationKey is false for unknown keys and non-identifiers", () => {
    expect(hasTranslationKey("zzz_not_a_key")).toBe(false);
    for (const input of [null, undefined, 123, "", "   "]) {
      expect(hasTranslationKey(input)).toBe(false);
    }
  });

  it("translateIfKey returns the translation, or the fallback", () => {
    expect(translateIfKey("humidity", "FALLBACK")).toBe("Humidity");
    expect(translateIfKey("zzz_not_a_key", "FALLBACK")).toBe("FALLBACK");
    expect(translateIfKey("", "FALLBACK")).toBe("FALLBACK");
    expect(translateIfKey(null, "FALLBACK")).toBe("FALLBACK");
  });

  it("no key from the English locale module was lost in the namespace split", () => {
    const en = dictFor("en");
    const lost = Object.keys(baseKeys).filter(
      (key) => !EXPECTED_NAMESPACES.some((ns) => key in (en[ns] ?? {})),
    );
    expect(lost).toEqual([]);
    expect(Object.keys(baseKeys).length).toBeGreaterThan(0);
  });
});

describe("these guards can fail (sabotage checks on the helpers)", () => {
  // The assertions above are only meaningful if the helpers they rely on actually
  // detect damage. Each test here sabotages a CLONE — never resources, never a locale
  // module — and requires the helper to report that exact damage.

  it("keySetDiff catches a language that lost a whole namespace", () => {
    const en = dictFor("en");
    const broken = cloneDict(en);
    delete broken["errors"];
    const diff = keySetDiff(en, broken);
    expect(diff.missing.length).toBe(EXPECTED_KEY_COUNTS["errors"]);
    expect(diff.missing.every((entry) => entry.startsWith("errors."))).toBe(true);
    expect(diff.extra).toEqual([]);
  });

  it("keySetDiff catches a single missing key", () => {
    const en = dictFor("en");
    const broken = cloneDict(en);
    if (broken["weather"]) delete broken["weather"]["humidity"];
    const diff = keySetDiff(en, broken);
    expect(diff.missing).toEqual(["weather.humidity"]);
  });

  it("untranslatedKeys catches a language reverted to English", () => {
    const en = dictFor("en");
    expect(untranslatedKeys(en, cloneDict(en)).length).toBe(EXPECTED_TOTAL_KEYS);
  });

  it("keyCountByNamespace catches drift in a namespace, not just an empty one", () => {
    const en = dictFor("en");
    const broken = cloneDict(en);
    if (broken["gallery"]) delete broken["gallery"][SAMPLE_KEY_PER_NAMESPACE.gallery];
    const counts = keyCountByNamespace(broken);
    // The snapshot comparison the real test uses must be the thing that breaks.
    expect(counts["gallery"]).toBe(EXPECTED_KEY_COUNTS["gallery"] - 1);
    const snapshot: Record<string, number> = {};
    for (const ns of EXPECTED_NAMESPACES) snapshot[ns] = counts[ns] ?? 0;
    expect(snapshot).not.toEqual(EXPECTED_KEY_COUNTS);
  });

  it("unresolvableKeys reports a key that i18next cannot resolve", () => {
    // Damage is injected, not read from the helper's implementation: a key that exists
    // in the data clone but in no i18next bundle must come back as unresolvable. If this
    // helper ever stopped comparing value against key, it would report nothing here and
    // every unresolvableKeys assertion elsewhere would be meaningless.
    const en = dictFor("en");
    const withCanary = cloneDict(en);
    const canary = "audit_canary_unresolved";
    if (withCanary["weather"]) withCanary["weather"][canary] = canary;
    const misses = unresolvableKeys(withCanary, "en");
    expect(misses).toContain("weather.audit_canary_unresolved");
    expect(misses.length).toBe(EXPECTED_RAW_PLACEHOLDERS.length + 1);
  });

  it("defaultNS (not nsMode) is what makes non-common keys resolvable", () => {
    // Correcting an earlier claim in this file's history: react nsMode only shapes
    // useTranslation() in components, which this file cannot exercise — it is guarded as
    // configuration in the "i18next initialisation" block above. Lookup from here is
    // driven by defaultNS + ns, so that is what this proves: getFixedT() with no ns
    // argument reaches every namespace. Setting defaultNS to "common" alone made 693 of
    // the 1,033 keys unresolvable in a sabotage run (2026-12-11).
    const translate = i18n.getFixedT("th");
    const unresolved = EXPECTED_NAMESPACES.filter(
      (ns) => translate(SAMPLE_KEY_PER_NAMESPACE[ns]) === SAMPLE_KEY_PER_NAMESPACE[ns],
    );
    expect(unresolved).toEqual([]);
    expect(i18n.options.defaultNS).toEqual(EXPECTED_NAMESPACES);
  });
});
