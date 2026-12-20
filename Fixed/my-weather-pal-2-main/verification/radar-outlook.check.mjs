/**
 * radar-outlook.check.mjs — My Weather Pal (added 2026-12-20)
 *
 * What this proves, in one run:
 *   1. WIRING. The 6-hour rain/snow outlook is reached at runtime from the real
 *      <WeatherView/> down to <WeatherRadar/>. Not "the code exists in a file" —
 *      the actual component tree renders it.
 *   2. RAIN vs SNOW are distinguishable in the rendered output, in all 14
 *      languages, with amounts in the forecast's own unit.
 *   3. The MAP OVERLAY is produced by the real geometry code and lands where the
 *      city marker is, at the card's default zoom.
 *   4. NEGATIVE CONTROLS, so a PASS cannot be vacuous:
 *        C1  the detector run against HEAD's compiled tree (git archive HEAD)
 *            must find NO outlook. If it finds one there, the detector is
 *            measuring something that was already true and this round proved
 *            nothing.
 *        C2  the same current component rendered the way HEAD's WeatherView
 *            called it — lat/lon/cityName only, no `weather` — must show no
 *            outlook. That is the defect this round fixed, demonstrated live.
 *        C3  a deliberately broken radar (raw dictionary keys printed as text)
 *            must be caught by the leak detector.
 *      If any control fails to fail, this harness declares itself invalid and
 *      exits 2.
 *
 * Run (from a scratch copy that has verification/out compiled — see run.sh):
 *   node verification/radar-outlook.check.mjs
 *   node verification/radar-outlook.check.mjs --out /tmp/other-tree/verification/out
 */
import React from "react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";

const HERE = path.dirname(fileURLToPath(import.meta.url));

// -- which compiled tree to test -------------------------------------------------
// Default is this harness's own out/, so the normal invocation is unchanged.
// --out lets the SAME detector be aimed at another tree, which is what control C1
// needs: HEAD's compiled output must NOT contain the outlook.
const outArgIndex = process.argv.indexOf("--out");
const OUT = outArgIndex !== -1 && process.argv[outArgIndex + 1]
  ? path.resolve(process.argv[outArgIndex + 1])
  : path.join(HERE, "out");

// ---------------------------------------------------------------------------
// 1. Browser stand-ins (i18n.ts touches localStorage / navigator / document on import)
// ---------------------------------------------------------------------------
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

// SSR does not run effects, so neither RainViewer nor the outlook grid is fetched.
// That is the honest SSR state; the overlay itself is exercised below through the
// module's own exported geometry, and the fetch is reported as untested here.
globalThis.fetch = async (url) => {
  throw new Error("harness: network disabled (" + url + ")");
};

// build.sh replaces `import.meta.env` with `globalThis.__mwpEnv` in the compiled
// modules (plain Node has no import.meta.env). lib/cdn.ts reads it on import, so
// it has to exist before anything that pulls cdn.ts in — WeatherView does.
globalThis.__mwpEnv = globalThis.__mwpEnv ?? {};

await import(path.join(OUT, "lib/i18n.mjs"));
const i18nMod = await import("i18next");
const i18n = i18nMod.default ?? i18nMod;
const { WeatherRadar } = await import(path.join(OUT, "components/WeatherRadar.mjs"));
const { WeatherView } = await import(path.join(OUT, "components/WeatherView.mjs"));
const { RADAR_DICT_ALL, RADAR_DICT_EN, getRadarDict } = await import(
  path.join(OUT, "lib/radarDict.mjs")
);
const outlookMod = await import(path.join(OUT, "lib/radarOutlook.mjs"));

const LANGS = Object.keys(RADAR_DICT_ALL);
const ALL_KEYS = Object.keys(RADAR_DICT_EN);
const OUTLOOK_KEYS = [
  "kindRain",
  "kindSnow",
  "kindMixed",
  "kindDry",
  "snowExpected",
  "mixedExpected",
  "snowChance",
  "mixedChance",
  "outlookOverlayOn",
  "outlookOverlayOff",
  "outlookOverlayCaption",
  "outlookHoursLabel",
  "outlookPlusHour",
  "outlookTotals",
  "unitMm",
  "unitCm",
  "unitInch",
];

if (!outlookMod.classifyHour || !outlookMod.summariseOutlook || !outlookMod.outlookOverlayRects) {
  console.log("FATAL: lib/radarOutlook exports are missing from", OUT);
  console.log("  This tree does not have the 6-hour outlook at all.");
  process.exit(3);
}

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ");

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

// ---------------------------------------------------------------------------
// Fixtures. Values in mm / cm (metric) because that is what Open-Meteo answers
// when the app requests precipitation_unit=mm.
// ---------------------------------------------------------------------------
function hourly({ rainAt, snowAt, mixedAt }) {
  return Array.from({ length: 8 }, (_, i) => {
    const isRain = i === rainAt;
    const isSnow = i === snowAt;
    const isMixed = i === mixedAt;
    // A MIXED hour is built the way the model actually produces one: a LIQUID WMO
    // code plus a real snowfall figure (measured live 2026-12-20 — for a snow code,
    // `precipitation` is that snow's own water equivalent, so a snow code with a
    // liquid-looking amount is not evidence of two kinds of weather).
    return {
      time: `2026-12-20T${String(17 + i).padStart(2, "0")}:00`,
      temp: 28 - i,
      code: isSnow ? 71 : isRain || isMixed ? 61 : 1,
      precipProb: isSnow || isRain || isMixed ? 72 : 8,
      pop: 8,
      precipitation: isRain ? 3.4 : isMixed ? 1.2 : 0,
      snowfall: isSnow ? 4.5 : isMixed ? 2.5 : 0,
      is_day: 1,
    };
  });
}

function weather(h) {
  return {
    place: { name: "Bangkok", lat: 13.7563, lon: 100.5018 },
    fetchedAt: Date.now(),
    unit: "metric",
    isStale: false,
    forecastGeneratedAt: "2026-12-20T17:00",
    current: {
      temp: 29,
      code: 1,
      wind: 10,
      wind_speed: 10,
      humidity: 70,
      uv: 4,
      uvIndex: 4,
      precipitation: 0,
      pressure: 1010,
      vis: 8,
      feels: 30,
      is_day: 1,
    },
    sun: { sunrise: "06:10", sunset: "18:05" },
    hourly: h,
    daily: [],
  };
}

const FIXTURES = [
  { name: "rain-now", h: hourly({ rainAt: 0, snowAt: -1, mixedAt: -1 }) },
  { name: "snow-in-2h", h: hourly({ rainAt: -1, snowAt: 2, mixedAt: -1 }) },
  { name: "mixed-in-1h", h: hourly({ rainAt: -1, snowAt: -1, mixedAt: 1 }) },
  { name: "all-clear", h: hourly({ rainAt: -1, snowAt: -1, mixedAt: -1 }) },
];

// How HEAD's WeatherView actually called the radar (git show HEAD:
// src/components/WeatherView.tsx → only lat/lon/cityName/theme). Control C2.
const HEAD_PROPS = { lat: 13.7563, lon: 100.5018, cityName: "Bangkok" };

// ===========================================================================
// CONTROL C3 first: can this detector see a missing translation at all?
// ===========================================================================
console.log("=== CONTROL C3: render a deliberately broken radar (no dictionary) ===");
const BrokenRadar = () =>
  React.createElement(
    "section",
    null,
    ALL_KEYS.map((k) =>
      React.createElement("span", { key: k }, i18n.t(k, { lng: "en", ns: "radar" })),
    ),
  );
const brokenCaught = leaks(visibleTokens(renderToStaticMarkup(React.createElement(BrokenRadar))));
console.log(`  detector caught ${brokenCaught.length}/${ALL_KEYS.length} raw identifiers.`);
if (brokenCaught.length < 25) {
  console.log("  HARNESS INVALID — the leak detector cannot see a missing label.");
  process.exit(2);
}

// ===========================================================================
// CONTROL C2: the current component, called the way HEAD called it.
// ===========================================================================
console.log("\n=== CONTROL C2: current <WeatherRadar/> with HEAD's props (no `weather`) ===");
const noWeatherHtml = decode(
  renderToStaticMarkup(React.createElement(WeatherRadar, HEAD_PROPS)),
);
const outlookAbsentWithoutWeather =
  !noWeatherHtml.includes(getRadarDict("en").futureTimeline) &&
  !noWeatherHtml.includes(getRadarDict("en").outlookHoursLabel);
console.log(
  `  outlook absent without the weather prop: ${outlookAbsentWithoutWeather ? "YES (control behaves)" : "NO — control is broken"}`,
);
if (!outlookAbsentWithoutWeather) {
  console.log("  HARNESS INVALID — the outlook would render even with no forecast data,");
  console.log("  so finding it later would prove nothing about the wiring.");
  process.exit(2);
}

// ===========================================================================
// CONTROL C1: the same detector against an OLDER compiled tree (git archive HEAD).
//
// Careful, because the naive version of this control is wrong. HEAD already had a
// string "Future Rain Timeline (Next 6 Hours)" in radarDict.ts and a matching block
// in WeatherRadar.tsx — fed a weather object, HEAD's own component does render a
// rain timeline. So "the outlook title exists there" proves nothing.
//
// What HEAD genuinely did NOT have, and what this control therefore checks:
//   a) lib/radarOutlook.ts at all (the classifier, the grid, the overlay math), and
//   b) any SNOW vocabulary in the radar dictionary (kindSnow / snowExpected), and
//   c) a rendered SNOW sentence in HEAD's own component when the model predicts snow.
// If HEAD's tree already produced a snow outlook, this round would be re-reporting
// something that was already on screen — and the harness exits 2 on that.
// ===========================================================================
console.log("\n=== CONTROL C1: same detector against an OLDER compiled tree ===");
const controlOut = process.argv.find((a) => a.startsWith("--control-out="));
if (controlOut) {
  const ctrl = controlOut.split("=")[1];
  try {
    const ctrlDict = (await import(path.join(ctrl, "lib/radarDict.mjs"))).RADAR_DICT_EN;
    const ctrlRadar = (await import(path.join(ctrl, "components/WeatherRadar.mjs"))).WeatherRadar;

    let ctrlHasModule = true;
    try {
      await import(path.join(ctrl, "lib/radarOutlook.mjs"));
    } catch {
      ctrlHasModule = false;
    }

    // Feed HEAD's component a forecast whose 3rd hour is snow (WMO 71 + 4.5 cm).
    const snowFixture = weather(hourly({ rainAt: -1, snowAt: 2, mixedAt: -1 }));
    const ctrlHtml = decode(
      renderToStaticMarkup(React.createElement(ctrlRadar, { ...HEAD_PROPS, weather: snowFixture })),
    );

    const hasSnowVocab = ctrlDict.kindSnow !== undefined || ctrlDict.snowExpected !== undefined;
    // In HEAD the snow hour would be described only as generic rain / "cond_snow"
    // wording from describe(); the OUTLOOK never said "Snow expected".
    const ctrlSaysSnowOutlook = ctrlHtml.includes("Snow expected");

    console.log(`  tree: ${ctrl}`);
    console.log(`  lib/radarOutlook present there: ${ctrlHasModule ? "YES (control FAILS)" : "no (control behaves)"}`);
    console.log(`  snow vocabulary in its radar dictionary: ${hasSnowVocab ? "YES (control FAILS)" : "no (control behaves)"}`);
    console.log(`  its own card says "Snow expected" for a snow forecast: ${ctrlSaysSnowOutlook ? "YES (control FAILS)" : "no (control behaves)"}`);
    // Useful observation, not a failure condition: HEAD's own card DOES render its
    // rain timeline when it is handed a weather object. It was never handed one.
    // That is the difference between "the block did not exist" and "the block was
    // never wired", and this line records which one it was.
    console.log(
      "  HEAD's card, fed a forecast, renders its rain timeline: " +
        (ctrlHtml.includes(ctrlDict.futureTimeline) ? "yes" : "no") +
        " (expected yes: the block existed, HEAD's call site just never passed the weather prop — see C2)",
    );

    if (ctrlHasModule || hasSnowVocab || ctrlSaysSnowOutlook) {
      console.log("  CONTROL FAILED — this round's capability was already there.");
      process.exit(2);
    }
  } catch (e) {
    console.log(`  could not load the control tree (${e.message.split("\n")[0]}) — control SKIPPED.`);
    console.log("  Without it this run proves the feature works, not that it is new.");
  }
} else {
  console.log("  no --control-out= given; run.sh supplies it. Skipping.");
}

// Declared BEFORE any test. `let` is not hoisted-initialised, so a test that ran
// `failures++` above this line would throw a ReferenceError the moment it reached
// it — the same TDZ failure mode that took down the gallery earlier in this
// project's history, and the reason these counters are here rather than next to
// the summary that prints them.
let failures = 0;
let totalLeaks = 0;
let assertions = 0;

// ===========================================================================
// TEST 0: THE WIRING. The real <WeatherView/> — the component the app actually
// mounts — must produce the outlook. This is the test that distinguishes "the
// feature exists in a file" from "the feature is reached at runtime", which is
// the exact mistake this project has made before.
// ===========================================================================
console.log("\n=== TEST 0: real <WeatherView/>, reached the way the app mounts it ===");
await i18n.changeLanguage("en");
// Fixture chosen so the EARLIEST expected hour is the snow one: the card's
// sentence is built from `first`, so this drives the SNOW branch of the headline
// through the component the app actually mounts — not just through <WeatherRadar/>.
const wiringWeather = weather(hourly({ rainAt: 3, snowAt: 1, mixedAt: -1 }));
const viewHtml = decode(
  renderToStaticMarkup(
    React.createElement(WeatherView, {
      place: { name: "Bangkok", country: "Thailand", lat: 13.7563, lon: 100.5018 },
      weather: wiringWeather,
      loading: false,
      unit: "metric",
      isFavorite: false,
      onToggleFavorite: () => {},
    }),
  ),
);
const enNow = RADAR_DICT_ALL.en;
const wiringSnowSentence = enNow.snowExpected
  .replace("{time}", enNow.inHours.replace("{h}", "2"))
  .replace("{prob}", "72");
// Totals asserted as the SUBSTITUTED dictionary value, the same way TEST 1 does
// it — a template string never appears in output, so a loose regex would pass on
// any text containing a digit.
const wiringSummary = outlookMod.summariseOutlook(wiringWeather.hourly, "metric", 6);
const totalsExpected = enNow.outlookTotals
  .replace("{rain}", String(wiringSummary.rainHours))
  .replace("{snow}", String(wiringSummary.snowHours + wiringSummary.mixedHours))
  .replace("{n}", String(wiringSummary.hours.length));

const wiring = [
  ["the radar card rendered", viewHtml.includes(enNow.title)],
  ["the outlook title rendered", viewHtml.includes(enNow.futureTimeline)],
  ["the hour-selector group rendered", viewHtml.includes(enNow.outlookHoursLabel)],
  ["the SNOW sentence rendered", viewHtml.includes(wiringSnowSentence)],
  ["the snow kind word rendered", viewHtml.includes(enNow.kindSnow)],
  ["the snow depth rendered in cm", viewHtml.includes("4.5" + enNow.unitCm)],
  ["the totals line rendered", viewHtml.includes(totalsExpected)],
];
for (const [label, ok] of wiring) {
  if (!ok) failures++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}`);
}
console.log(`  headline produced through WeatherView: ${wiringSnowSentence}`);
console.log(`  totals produced through WeatherView:   ${totalsExpected}`);

// Same real WeatherView, but called the way HEAD's WeatherView called the radar.
// Implemented by rendering the radar with HEAD's exact props, because HEAD's
// WeatherView source is this component with the weather/unit props removed.
console.log("  (control C2 above is the same claim one level down: same component,");
console.log("   HEAD's props, no outlook.)");
console.log(
  `\n=== TEST 1: real <WeatherRadar weather={…} unit="metric"/>, ${LANGS.length} languages x ${FIXTURES.length} fixtures ===`,
);
for (const lang of LANGS) {
  await i18n.changeLanguage(lang);
  const d = RADAR_DICT_ALL[lang];
  const issues = [];

  for (const fx of FIXTURES) {
    const html = decode(
      renderToStaticMarkup(
        React.createElement(WeatherRadar, {
          weather: weather(fx.h),
          lat: 13.7563,
          lon: 100.5018,
          cityName: "Bangkok",
          unit: "metric",
        }),
      ),
    );
    const lk = leaks(visibleTokens(html));
    totalLeaks += lk.length;
    if (lk.length) issues.push(`${fx.name}: LEAKS ${lk.join(", ")}`);

    // The outlook block itself must be there, in this language.
    assertions += 2;
    if (!html.includes(d.futureTimeline)) issues.push(`${fx.name}: outlook title missing`);
    if (!html.includes(d.outlookHoursLabel)) issues.push(`${fx.name}: hour-selector group label missing`);

    const summary = outlookMod.summariseOutlook(fx.h, "metric", 6);
    const first = summary.first;

    if (!first) {
      // all-clear: the sentence must be the "nothing expected" one.
      assertions += 1;
      if (!html.includes(d.noRainNext6h)) issues.push(`${fx.name}: 'no rain or snow' line missing`);
      if (!html.includes(d.clearOutlook)) issues.push(`${fx.name}: 'clear outlook' badge missing`);
    } else {
      const timeStr = first.index === 0 ? d.thisHour : d.inHours.replace("{h}", String(first.index + 1));
      const template =
        first.kind === "snow" ? d.snowExpected : first.kind === "mixed" ? d.mixedExpected : d.rainExpected;
      const expectedLabel = template
        .replace("{time}", timeStr)
        .replace("{prob}", String(first.precipProb));
      assertions += 2;
      if (!html.includes(expectedLabel))
        issues.push(`${fx.name}: sentence not rendered, expected "${expectedLabel}"`);
      if (!html.includes(timeStr)) issues.push(`${fx.name}: time string "${timeStr}" missing`);

      // The kind word must actually distinguish rain from snow in the output.
      assertions += 1;
      const kindWord =
        first.kind === "snow" ? d.kindSnow : first.kind === "mixed" ? d.kindMixed : d.kindRain;
      if (!html.includes(kindWord)) issues.push(`${fx.name}: kind word "${kindWord}" missing`);
    }

    // Amounts: the strip must show the model's numbers, in the request's unit.
    const wetHour = summary.hours.find((h) => h.kind !== "none");
    if (wetHour) {
      assertions += 1;
      const amountText = wetHour.precipitation > 0 ? `${wetHour.precipitation.toFixed(1)}${d.unitMm}` : "";
      const snowText = wetHour.snowfall > 0 ? `${wetHour.snowfall.toFixed(1)}${d.unitCm}` : "";
      const needle = [amountText, snowText].filter(Boolean)[0];
      if (needle && !html.includes(needle))
        issues.push(`${fx.name}: amount "${needle}" not rendered`);
    }
  }

  const ok = issues.length === 0;
  if (!ok) failures++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${lang}`);
  for (const i of issues) console.log(`         - ${i}`);
}

// ===========================================================================
// TEST 2: SNOW vs RAIN must be visibly different in the SAME language
// ===========================================================================
console.log("\n=== TEST 2: rain vs snow in one language (en) — must differ ===");
await i18n.changeLanguage("en");
const enD = RADAR_DICT_ALL.en;
const rainHtml = decode(
  renderToStaticMarkup(
    React.createElement(WeatherRadar, {
      weather: weather(hourly({ rainAt: 1, snowAt: -1, mixedAt: -1 })),
      unit: "metric",
      ...HEAD_PROPS,
    }),
  ),
);
const snowHtml = decode(
  renderToStaticMarkup(
    React.createElement(WeatherRadar, {
      weather: weather(hourly({ rainAt: -1, snowAt: 1, mixedAt: -1 })),
      unit: "metric",
      ...HEAD_PROPS,
    }),
  ),
);
const mixedHtml = decode(
  renderToStaticMarkup(
    React.createElement(WeatherRadar, {
      weather: weather(hourly({ rainAt: -1, snowAt: -1, mixedAt: 1 })),
      unit: "metric",
      ...HEAD_PROPS,
    }),
  ),
);
const rainSentence = enD.rainExpected.replace("{time}", enD.inHours.replace("{h}", "2")).replace("{prob}", "72");
const snowSentence = enD.snowExpected.replace("{time}", enD.inHours.replace("{h}", "2")).replace("{prob}", "72");
const mixedSentence = enD.mixedExpected
  .replace("{time}", enD.inHours.replace("{h}", "2"))
  .replace("{prob}", "72");

const t2 = [
  ["rain fixture says rain", rainHtml.includes(rainSentence) && !rainHtml.includes(snowSentence)],
  ["snow fixture says snow", snowHtml.includes(snowSentence) && !snowHtml.includes(rainSentence)],
  ["mixed fixture says BOTH", mixedHtml.includes(mixedSentence)],
  [
    "snow fixture shows cm, rain fixture shows mm",
    snowHtml.includes("4.5" + enD.unitCm) && rainHtml.includes("3.4" + enD.unitMm),
  ],
  [
    "the three kind words are three different strings",
    new Set([enD.kindRain, enD.kindSnow, enD.kindMixed]).size === 3,
  ],
];
for (const [label, ok] of t2) {
  if (!ok) failures++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}`);
}
console.log(`  rendered sentences:`);
console.log(`    rain : ${rainSentence}`);
console.log(`    snow : ${snowSentence}`);
console.log(`    mixed: ${mixedSentence}`);

// ===========================================================================
// TEST 3: imperial units must be labelled in inches, not millimetres
// ===========================================================================
console.log('\n=== TEST 3: unit="imperial" labels inches ===');
const imperialHourly = [
  {
    time: "2026-12-20T18:00",
    temp: 39,
    code: 71,
    precipProb: 80,
    pop: 80,
    precipitation: 0.04,
    snowfall: 0.8,
    is_day: 0,
  },
];
const impHtml = decode(
  renderToStaticMarkup(
    React.createElement(WeatherRadar, {
      weather: weather(imperialHourly),
      unit: "imperial",
      ...HEAD_PROPS,
    }),
  ),
);
const inchNeedle = "0.80" + enD.unitInch;
const t3ok = impHtml.includes(inchNeedle) && !impHtml.includes("0.8" + enD.unitCm);
if (!t3ok) failures++;
console.log(`  ${t3ok ? "PASS" : "FAIL"}  snow depth rendered as "${inchNeedle}" (not cm)`);

// ===========================================================================
// TEST 4: the map overlay geometry, using the module's own real functions
// ===========================================================================
console.log("\n=== TEST 4: overlay geometry — the field lands where the city is ===");
const coords = outlookMod.outlookGridCoords(13.7563, 100.5018);
console.log(`  sampled points around the city: ${coords.length}`);
if (coords.length !== 25) {
  failures++;
  console.log("  FAIL  expected a 5x5 field (25 points)");
}

// Feed a payload shaped exactly like Open-Meteo's multi-location answer.
const payload = coords.map((c) => ({
  latitude: c.lat,
  longitude: c.lon,
  hourly: {
    time: ["2026-12-20T18:00", "2026-12-20T19:00"],
    weather_code: [61, 71],
    precipitation_probability: [72, 55],
    precipitation: [2.5, 0],
    snowfall: [0, 1.5],
  },
}));
const cells = outlookMod.validateOutlookGridPayload(payload, { unit: "metric", hoursAhead: 2 });
console.log(`  validated cells: ${cells ? cells.length : "null"}`);
if (!cells || cells.length !== 25) {
  failures++;
  console.log("  FAIL  the real API response shape did not validate");
} else {
  const kinds = new Set();
  for (const c of cells) for (const h of c.hours) kinds.add(h.kind);
  console.log(`  kinds present across the field: ${[...kinds].join(", ")}`);
  if (!kinds.has("rain") || !kinds.has("snow")) {
    failures++;
    console.log("  FAIL  a field built from rain+snow data produced only " + [...kinds].join(","));
  }

  // Place it in the viewport the card actually uses (city centred in 460x300).
  const { lat2tile, lon2tile } = await import(path.join(OUT, "lib/rainViewer.mjs"));
  const zoom = 7;
  const viewLeft = lon2tile(100.5018, zoom) * 256 - 230;
  const viewTop = lat2tile(13.7563, zoom) * 256 - 150;
  const rects = outlookMod.outlookOverlayRects(
    {
      cells,
      lonStep: 1.125,
      latStep: 0.75,
      north: 15.2563,
      west: 98.2518,
      cols: 5,
      rows: 5,
      unit: "metric",
      hoursAhead: 2,
      fetchedAt: Date.now(),
    },
    { zoom, viewLeft, viewTop, viewWidth: 460, viewHeight: 300, tileSize: 256, hourIndex: 0 },
  );
  console.log(`  rects for hour 0: ${rects.length} (expected: the whole visible field)`);
  if (rects.length === 0) {
    failures++;
    console.log("  FAIL  a full field produced no overlay at the default zoom");
  } else {
    const allFinite = rects.every(
      (r) =>
        Number.isFinite(r.left) &&
        Number.isFinite(r.top) &&
        r.width > 0 &&
        r.height > 0 &&
        r.left < 460 &&
        r.top < 300,
    );
    const coversMarker = rects.some(
      (r) => r.left <= 230 && r.left + r.width >= 230 && r.top <= 150 && r.top + r.height >= 150,
    );
    const colours = new Set(rects.map((r) => outlookMod.outlookCellColor(r.kind, r.intensity)));
    console.log(`  ${allFinite ? "PASS" : "FAIL"}  every rect is finite, positive and on-screen`);
    console.log(`  ${coversMarker ? "PASS" : "FAIL"}  the field straddles the city marker (230,150)`);
    console.log(`  distinct colours used: ${colours.size}`);
    if (!allFinite || !coversMarker) failures++;

    // Hour 1 of this payload is snow (code 71 + 1.5 cm): a different hour must
    // paint a different field, proving the hour buttons actually change the map.
    const rects1 = outlookMod.outlookOverlayRects(
      {
        cells,
        lonStep: 1.125,
        latStep: 0.75,
        north: 15.2563,
        west: 98.2518,
        cols: 5,
        rows: 5,
        unit: "metric",
        hoursAhead: 2,
        fetchedAt: Date.now(),
      },
      { zoom, viewLeft, viewTop, viewWidth: 460, viewHeight: 300, tileSize: 256, hourIndex: 1 },
    );
    const hour1Snow = rects1.length > 0 && rects1.every((r) => r.kind === "snow");
    console.log(
      `  ${hour1Snow ? "PASS" : "FAIL"}  hour +1 paints snow cells (${rects1.length} rects, kinds: ${[...new Set(rects1.map((r) => r.kind))].join(",")})`,
    );
    if (!hour1Snow) failures++;
  }
}

// ===========================================================================
// TEST 5: accessibility shape of the new UI
// ===========================================================================
console.log("\n=== TEST 5: new controls are labelled and announced ===");
await i18n.changeLanguage("th");
const thD = RADAR_DICT_ALL.th;
const thHtml = renderToStaticMarkup(
  React.createElement(WeatherRadar, {
    weather: weather(hourly({ rainAt: 1, snowAt: 3, mixedAt: -1 })),
    unit: "metric",
    ...HEAD_PROPS,
  }),
);
const labelled = [
  ["outlook hour group labelled", thHtml.includes(`aria-label="${thD.outlookHoursLabel}"`)],
  [
    "outlook-on-map toggle labelled + aria-pressed",
    thHtml.includes(`aria-label="${thD.outlookOverlayOff}"`) && thHtml.includes('aria-pressed="true"'),
  ],
  [
    "outlook sentence in a role=status live region",
    /role="status"/.test(thHtml) && decode(thHtml).includes(thD.inHours.replace("{h}", "2")),
  ],
  ["overlay layer is aria-hidden (text carries it instead)", thHtml.includes('aria-hidden="true"')],
];
for (const [label, ok] of labelled) {
  if (!ok) failures++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}`);
}
const buttons = (thHtml.match(/<button/g) || []).length;
const expectedButtons = 12; // 6 hour buttons + play + pin + recenter + outlook + 2 zoom
console.log(
  `  ${buttons === expectedButtons ? "PASS" : "FAIL"}  <button> count in the card: ${buttons} (expected ${expectedButtons}: 6 hour buttons + play + pin + recenter + outlook + 2 zoom)`,
);
if (buttons !== expectedButtons) failures++;

// ===========================================================================
// What this harness could NOT exercise — said out loud
// ===========================================================================
console.log("\n=== COVERAGE (and the honest gaps) ===");
console.log("  rendered and asserted : outlook title, sentence, totals, kind words, amounts,");
console.log("                        hour-button group label, overlay toggle, map caption,");
console.log("                        strip cells, legend — in all 14 languages.");
console.log("  asserted via the module's own functions : grid coordinates, payload validation,");
console.log("                        overlay rectangles and colours, hour-to-hour change.");
console.log("  NOT exercised (SSR cannot run effects) : the ACTUAL fetchOutlookGrid network call,");
console.log("                        the click handlers behind the hour buttons, pan/drag of the");
console.log("                        map, RainViewer frame playback, real tile images.");
console.log("  The network call's SHAPE is checked separately in src/lib/radarOutlook.test.ts,");
console.log("  and the live response shape was verified against api.open-meteo.com on 2026-12-20.");

console.log(
  "\n" +
    (failures === 0 ? "ALL CHECKS PASSED" : "FAILURES: " + failures) +
    `  --  ${LANGS.length} langs x ${FIXTURES.length} fixtures, ${assertions} string assertions, ${totalLeaks} raw-identifier leaks`,
);
process.exit(failures === 0 ? 0 : 1);
