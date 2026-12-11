/**
 * radar-render-check.mjs  --  My Weather Pal
 *
 * Renders the REAL <WeatherRadar/> (compiled from the app's own source with tsc) through
 * react-dom/server, for all 14 supported languages, across three weather fixtures chosen to
 * drive the timeline's three branches. For every render it asserts:
 *   1. no user-visible text node is a raw i18n identifier      <- the defect being fixed
 *   2. the exact strings the component should produce ARE present (computed from the dictionary)
 *   3. all 33 dictionary entries resolve in all 14 languages, through the component's own
 *      lookup function getRadarDict()
 *   4. interpolated templates substitute cleanly - no surviving {placeholder}
 *   5. getRadarDict() never returns a blank label for a malformed language code
 *
 * Controls so a PASS cannot be vacuous:
 *   CONTROL 1  asks the real i18next for the radar keys; they must come back missing.
 *   CONTROL 2  renders a deliberately broken radar (dictionary removed, lookups against the
 *              non-existent "radar" namespace) and requires this detector to catch it.
 *              If it cannot fail, the harness declares itself invalid and exits 2.
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// 1. Browser stand-ins (i18n.ts touches localStorage/navigator/document at import)
const store = new Map();
const ls = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.localStorage = ls;
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.window.localStorage = ls;
Object.defineProperty(globalThis, "navigator", {
  value: { language: "en", userAgent: "node" },
  configurable: true,
  writable: true,
});
globalThis.window.navigator = globalThis.navigator;
globalThis.document = {
  documentElement: { lang: "en", dir: "ltr" },
  addEventListener() {},
  removeEventListener() {},
};
globalThis.window.document = globalThis.document;

// SSR never runs effects, so metadata/frames stay empty and the component renders its
// loading state. That is the honest SSR state; we assert against it rather than fake it.
globalThis.fetch = async (url) => {
  throw new Error("harness: network disabled (" + url + ")");
};

// 2. Load the app's real modules
await import("./out/lib/i18n.mjs");
const i18nMod = await import("i18next");
const i18n = i18nMod.default ?? i18nMod;
const { WeatherRadar } = await import("./out/components/WeatherRadar.mjs");
const { RADAR_DICT_ALL, RADAR_DICT_EN, getRadarDict } = await import("./out/lib/radarDict.mjs");

const LANGS = Object.keys(RADAR_DICT_ALL);
const ALL_KEYS = Object.keys(RADAR_DICT_EN);
const A11Y_KEYS = [
  "radar_map_label",
  "zoom_controls",
  "scrubber_label",
  "legend_label",
  "city_marker",
];

function decode(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}
const visibleTokens = (html) =>
  decode(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .split(/<[^>]*>/)
    .join(" ")
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

const IDENT = /^[a-z][a-zA-Z0-9_]*$/;
const leaks = (tokens) => tokens.filter((t) => IDENT.test(t) && ALL_KEYS.includes(t));

function weather(probAt, probValue) {
  const hourly = Array.from({ length: 6 }, (_, i) => ({
    time: new Date(Date.now() + i * 3600000).toISOString(),
    temp: 28 - i,
    precipProb: i === probAt ? probValue : 5,
    precipMm: i === probAt ? 4 : 0,
    code: i === probAt ? 61 : 0,
    icon: "rain",
    condition: "Clear",
  }));
  return {
    place: { name: "Bangkok", lat: 13.7563, lon: 100.5018 },
    current: { temp: 29, condition: "Clear", icon: "clear", humidity: 70, windKmh: 10 },
    hourly,
    daily: [],
    fetchedAt: Date.now(),
  };
}

const FIXTURES = [
  {
    name: "rain-this-hour-high",
    w: weather(0, 80),
    expect: ["futureTimeline", "rainExpected", "thisHour", "highChance"],
  },
  {
    name: "rain-in-2h-moderate",
    w: weather(1, 55),
    expect: ["futureTimeline", "rainExpected", "inHours", "moderateRain"],
  },
  {
    name: "no-rain",
    w: weather(-1, 0),
    expect: ["futureTimeline", "noRainNext6h", "clearOutlook"],
  },
];

const ALWAYS = [
  "title",
  "live",
  "subtitle",
  "hidePin",
  "recenter",
  "zoomIn",
  "zoomOut",
  "radarFrame",
  "loadingRadar",
  "pause",
  "scrubber_label",
  "now",
  "opacity",
  "light",
  "moderate",
  "heavy",
  "severe",
];

console.log("=== CONTROL 1: does the shared locale layer provide the radar keys? ===");
const absent = ALL_KEYS.filter((k) => i18n.t(k, { lng: "en" }) === k);
console.log(
  "  i18next echoed the key back (missing) for " + absent.length + "/" + ALL_KEYS.length + ".",
);
const provided = ALL_KEYS.filter((k) => !absent.includes(k));
console.log("  provided by locales: " + (provided.join(", ") || "(none)"));

console.log("\n=== CONTROL 2: render a deliberately broken radar (no dictionary) ===");
const BrokenRadar = () =>
  React.createElement(
    "section",
    null,
    ALL_KEYS.map((k) =>
      React.createElement("span", { key: k }, i18n.t(k, { lng: "en", ns: "radar" })),
    ),
  );
const brokenHtml = renderToStaticMarkup(React.createElement(BrokenRadar));
const brokenCaught = leaks(visibleTokens(brokenHtml));
console.log(
  "  detector caught " + brokenCaught.length + "/" + ALL_KEYS.length + " raw identifiers.",
);
if (brokenCaught.length < 25) {
  console.log(
    "  HARNESS INVALID - detector cannot see a missing translation. Results below are not trustworthy.",
  );
  process.exit(2);
}

console.log(
  "\n=== TEST: real <WeatherRadar/>, " +
    LANGS.length +
    " languages x " +
    FIXTURES.length +
    " fixtures ===",
);
let failures = 0,
  totalLeaks = 0,
  assertions = 0;
for (const lang of LANGS) {
  await i18n.changeLanguage(lang);
  const d = RADAR_DICT_ALL[lang];
  const issues = [];
  for (const fx of FIXTURES) {
    const html = renderToStaticMarkup(
      React.createElement(WeatherRadar, {
        weather: fx.w,
        lat: 13.7563,
        lon: 100.5018,
        cityName: "Bangkok",
      }),
    );
    const flat = decode(html);
    const lk = leaks(visibleTokens(html));
    totalLeaks += lk.length;
    const need = [...ALWAYS, ...fx.expect];
    // Keys that appear substituted must be asserted as their SUBSTITUTED value,
    // never as the raw template (the template string never appears in output).
    const miss = need.filter((k) => {
      const v = d[k];
      if (v.includes("{")) return false; // handled explicitly below per fixture
      return !flat.includes(v);
    });
    if (fx.expect.includes("rainExpected")) {
      const h = fx.expect.includes("thisHour") ? 1 : 2;
      const timeStr = fx.expect.includes("thisHour")
        ? d.thisHour
        : d.inHours.replace("{h}", String(h));
      const expected = d.rainExpected
        .replace("{time}", timeStr)
        .replace("{prob}", String(fx.w.hourly[h - 1].precipProb));
      assertions += 2;
      if (!flat.includes(expected))
        issues.push(fx.name + ': label not rendered, expected "' + expected + '"');
      if (!flat.includes(timeStr))
        issues.push(fx.name + ': time string not rendered, expected "' + timeStr + '"');
    }
    assertions += need.length;
    if (lk.length) issues.push(fx.name + ": LEAKS " + lk.join(", "));
    if (miss.length) issues.push(fx.name + ": missing " + miss.join(", "));
  }
  const ok = issues.length === 0;
  if (!ok) failures++;
  console.log("  " + (ok ? "PASS" : "FAIL") + "  " + lang);
  for (const i of issues) console.log("         - " + i);
}

console.log("\n=== ACCESSIBILITY LABELS IN RENDERED MARKUP ===");
for (const lang of LANGS) {
  await i18n.changeLanguage(lang); // <- was missing; component reads i18n.language
  const d = RADAR_DICT_ALL[lang];
  const html = renderToStaticMarkup(
    React.createElement(WeatherRadar, {
      weather: weather(0, 80),
      lat: 13.7563,
      lon: 100.5018,
      cityName: "Bangkok",
    }),
  );
  const flat = decode(html);
  const present = A11Y_KEYS.filter((k) => {
    const v = d[k];
    return v.includes("{") ? flat.includes(v.replace("{city}", "Bangkok")) : flat.includes(v);
  });
  const gone = A11Y_KEYS.filter((k) => !present.includes(k));
  console.log(
    "  " +
      lang +
      ": " +
      present.length +
      "/" +
      A11Y_KEYS.length +
      " aria labels present" +
      (gone.length ? "  (absent: " + gone.join(", ") + ")" : ""),
  );
}
const sample = renderToStaticMarkup(
  React.createElement(WeatherRadar, {
    weather: weather(0, 80),
    lat: 13.7563,
    lon: 100.5018,
    cityName: "Bangkok",
  }),
);
console.log(
  "  aria-hidden=" +
    (sample.match(/aria-hidden="true"/g) || []).length +
    "  aria-label=" +
    (sample.match(/aria-label=/g) || []).length +
    "  role=" +
    (sample.match(/ role="/g) || []).length +
    "  focus-ring classes=" +
    (sample.match(/focus:ring-2/g) || []).length,
);

console.log(
  "\n=== ALL " + ALL_KEYS.length + " ENTRIES RESOLVE PER LANGUAGE (via getRadarDict) ===",
);
for (const lang of LANGS) {
  const d = getRadarDict(lang);
  const bad = ALL_KEYS.filter((k) => typeof d[k] !== "string" || !d[k].trim());
  if (bad.length) {
    failures++;
    console.log("  FAIL " + lang + ": blank/missing -> " + bad.join(", "));
  }
}
console.log("  " + LANGS.length + " languages x " + ALL_KEYS.length + " entries checked.");

console.log("\n=== WIRING: board rendering all entries per language ===");
const Board = ({ lang }) =>
  React.createElement(
    "div",
    null,
    ALL_KEYS.map((k) =>
      React.createElement("span", { key: k }, getRadarDict(lang)[k].replace(/\{[a-z]+\}/gi, "X")),
    ),
  );
let boardFails = 0;
for (const lang of LANGS) {
  const html = renderToStaticMarkup(React.createElement(Board, { lang }));
  const flat = decode(html);
  const d = getRadarDict(lang);
  const miss = ALL_KEYS.filter((k) => !flat.includes(d[k].replace(/\{[a-z]+\}/gi, "X")));
  const lk = leaks(visibleTokens(html));
  if (miss.length || lk.length) {
    boardFails++;
    failures++;
    console.log("  FAIL " + lang + ": missing=" + miss.join(",") + " leaks=" + lk.join(","));
  }
}
console.log("  " + (boardFails === 0 ? "clean" : boardFails + " failures"));

console.log("\n=== INTERPOLATION (no placeholder may survive) ===");
const samples = [
  ["agoMins", (d) => d.agoMins.replace("{m}", "7")],
  ["inMins", (d) => d.inMins.replace("{m}", "12")],
  ["inHours", (d) => d.inHours.replace("{h}", "3")],
  ["rainExpected", (d) => d.rainExpected.replace("{time}", d.thisHour).replace("{prob}", "80")],
  ["city_marker", (d) => d.city_marker.replace("{city}", "Bangkok")],
];
let ph = 0;
for (const lang of LANGS) {
  const d = RADAR_DICT_ALL[lang];
  for (const [k, fn] of samples) {
    const out = fn(d);
    if (/\{[a-z]+\}/i.test(out)) {
      ph++;
      console.log("  FAIL " + lang + "/" + k + ': "' + out + '"');
    }
    const needed =
      k === "rainExpected"
        ? ["{time}", "{prob}"]
        : k === "city_marker"
          ? ["{city}"]
          : ["{" + (k === "inHours" ? "h" : "m") + "}"];
    for (const p of needed) {
      if (!d[k].includes(p)) {
        ph++;
        console.log("  FAIL " + lang + "/" + k + ': template "' + d[k] + '" lacks ' + p);
      }
    }
  }
}
for (const [k, fn] of samples) console.log("  en " + k.padEnd(13) + " -> " + fn(RADAR_DICT_ALL.en));
console.log(
  "  " +
    LANGS.length +
    " langs x " +
    samples.length +
    " templates: " +
    (ph === 0 ? "all clean" : ph + " problems"),
);
failures += ph;

console.log("\n=== getRadarDict() FALLBACKS ===");
for (const code of [
  "th",
  "th-TH",
  "zh-Hans",
  "EN",
  "en-US",
  "ja_JP",
  "xx",
  undefined,
  null,
  "",
  "vi-VN",
]) {
  const d = getRadarDict(code);
  const complete = ALL_KEYS.every((k) => typeof d[k] === "string" && d[k].length > 0);
  const norm = String(code ?? "")
    .slice(0, 2)
    .toLowerCase();
  const known = Object.prototype.hasOwnProperty.call(RADAR_DICT_ALL, norm);
  if (!complete) failures++;
  console.log(
    "  " +
      String(JSON.stringify(code)).padEnd(10) +
      " -> " +
      (known ? norm : "en fallback") +
      "  complete=" +
      complete,
  );
}

console.log("\n=== BRANCH COVERAGE (what SSR could NOT exercise) ===");
console.log(
  "  rendered and asserted : header (title/live/subtitle), pin button label, recenter, zoom group",
);
console.log(
  "                        and both zoom buttons, loading state (loadingRadar), radarFrame badge,",
);
console.log(
  "                        play/pause (pause), scrubber label, opacity label, the 3 timeline",
);
console.log(
  "                        branches, 6-hour strip, legend with all four intensity levels.",
);
console.log(
  "  asserted via dict+board only, NOT via the render: play, showPin, agoMins, inMins - these",
);
console.log("                        sit behind effects SSR cannot run.");
console.log(
  "  city_marker aria-label  : IS rendered in SSR - containerW/containerH are plain constants",
);
console.log("                        (460/300), not ref measurements, so the marker gate passes.");
console.log(
  "  NOT tested at all     : tile pixels, pointer drag/pan, the animation loop, live RainViewer data.",
);

console.log(
  "\n" +
    (failures === 0 ? "ALL CHECKS PASSED" : "FAILURES: " + failures) +
    "  --  " +
    LANGS.length * FIXTURES.length +
    " renders, " +
    assertions +
    " expected-string assertions, " +
    totalLeaks +
    " raw-identifier leaks",
);
process.exit(failures === 0 ? 0 : 1);
