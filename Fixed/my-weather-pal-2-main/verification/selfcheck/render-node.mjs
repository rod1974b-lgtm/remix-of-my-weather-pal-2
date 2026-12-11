/**
 * render-node.mjs — plain-Node run of the render.test.ts assertions (no vitest).
 * Mirrors the vitest suite: 14 languages x 3 timeline branches, leak check + must-render.
 * Usage: node render-node.mjs <compiled-out-dir>
 *
 * Compiled modules are imported through pathToFileURL(). Hand-building a specifier from a
 * Windows path ("C:/Users/.../i18n.mjs") makes Node read "C:" as a URL scheme and throw
 * ERR_UNSUPPORTED_ESM_URL_SCHEME, so the path form has to be converted, not rewritten.
 */
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

if (!process.argv[2]) {
  console.error("usage: node render-node.mjs <compiled-out-dir>");
  process.exit(2);
}
const OUT = resolve(process.argv[2]);
const fromOut = (...parts) => {
  const p = join(OUT, ...parts);
  if (!existsSync(p)) {
    console.error(`[render-node] missing compiled module: ${p}`);
    console.error("[render-node] run selfcheck/build.mjs first.");
    process.exit(1);
  }
  return pathToFileURL(p).href;
};

const store = new Map();
const ls = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.localStorage = ls;
globalThis.window = { addEventListener() {}, removeEventListener() {}, localStorage: ls };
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
globalThis.fetch = async () => {
  throw new Error("offline");
};

await import(fromOut("lib", "i18n.mjs"));
const i18nMod = await import("i18next");
const i18n = i18nMod.default ?? i18nMod;
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const { WeatherRadar } = await import(fromOut("components", "WeatherRadar.mjs"));
const { getRadarDict, RADAR_DICT_ALL } = await import(fromOut("lib", "radarDict.mjs"));

const LANGS = Object.keys(RADAR_DICT_ALL);
const ALL = Object.keys(RADAR_DICT_ALL.en);

function makeWeather(rainHourIndex, prob) {
  const hourly = Array.from({ length: 6 }, (_, i) => ({
    time: new Date(Date.now() + i * 3600000).toISOString(),
    temp: 28 - i,
    code: i === rainHourIndex ? 61 : 0,
    precipProb: i === rainHourIndex ? prob : 5,
    pop: i === rainHourIndex ? prob : 5,
    is_day: 1,
  }));
  return {
    place: { name: "Bangkok", lat: 13.7563, lon: 100.5018 },
    fetchedAt: Date.now(),
    unit: "metric",
    current: {
      temp: 29,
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
    hourly,
    daily: [],
  };
}

const BRANCHES = [
  { rainHour: 0, prob: 80, expect: ["thisHour", "rainExpected", "highChance"] },
  { rainHour: 1, prob: 55, expect: ["inHours", "rainExpected", "moderateRain"] },
  { rainHour: -1, prob: 0, expect: ["noRainNext6h", "clearOutlook"] },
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
  "now",
  "opacity",
  "light",
  "moderate",
  "heavy",
  "severe",
  "futureTimeline",
  "radar_map_label",
  "zoom_controls",
  "scrubber_label",
  "legend_label",
  "city_marker",
];

// The component substitutes {time}/{prob}/{h}/{city} before rendering. To assert these
// labels we must check the substituted form, exactly as the component produces it.
function substitutedLabel(lang, key, rainHourIndex, prob) {
  const d = getRadarDict(lang);
  const v = d[key];
  if (key === "rainExpected") {
    const timeStr =
      rainHourIndex === 0 ? d.thisHour : d.inHours.replace("{h}", String(rainHourIndex + 1));
    return v.replace("{time}", timeStr).replace("{prob}", String(prob));
  }
  if (key === "inHours") return v.replace("{h}", String(rainHourIndex + 1));
  if (key === "city_marker") return v.replace("{city}", "Bangkok");
  return v;
}

const toks = (h) =>
  h
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .split(/<[^>]*>/)
    .join(" ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

const leaks = (ts) => ts.filter((t) => /^[a-z][A-Za-z0-9_]*$/.test(t) && ALL.includes(t));

await i18n.init();
let fails = 0;
let checks = 0;

for (const lang of LANGS) {
  await i18n.changeLanguage(lang);
  const d = getRadarDict(lang);
  for (const br of BRANCHES) {
    const html = renderToStaticMarkup(
      React.createElement(WeatherRadar, {
        weather: makeWeather(br.rainHour, br.prob),
        lat: 13.7563,
        lon: 100.5018,
        cityName: "Bangkok",
      }),
    );
    const l = leaks(toks(html));
    checks++;
    if (l.length) {
      fails++;
      console.log(`  FAIL ${lang} (rain@${br.rainHour}) leaks: ${l.join(", ")}`);
    }

    const flat = html
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#x27;|&#39;/g, "'"); // French "l'heure", "l'intensité" etc.
    const must = [...ALWAYS, ...br.expect];
    for (const k of must) {
      // interpolated keys (rainExpected, inHours, thisHour, city_marker) render only in
      // substituted form — compute exactly what the component produces.
      const probe = substitutedLabel(lang, k, br.rainHour, br.prob);
      const prefix = probe.split("{")[0].trim();
      const present =
        prefix.length >= 3 ? flat.includes(probe) || flat.includes(prefix) : flat.includes(probe);
      checks++;
      if (!present) {
        fails++;
        console.log(`  FAIL ${lang} (rain@${br.rainHour}) missing label: ${k}`);
      }
    }
  }
}

console.log(
  `render-node: ${checks} assertions, ${fails} failures (${LANGS.length} langs x ${BRANCHES.length} branches)`,
);
process.exit(fails ? 1 : 0);
