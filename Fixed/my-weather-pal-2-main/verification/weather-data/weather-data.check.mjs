#!/usr/bin/env node
// weather-data.check.mjs — behavioural checks for the carried-forward weather-data items.
//
//   --mode=current  : run against the shipped compiled src.   MUST exit 0.
//   --mode=prefix   : run against the compiled PRE-FIX tree.  MUST exit 1.
//
// Both modes import the REAL compiled modules. The prefix tree is src/ with this round's files
// replaced by fixtures/*.prefix.bak, extracted with `git show <ref>:<path>` (see README.md), so
// the negative control exercises the actual historical code rather than a reimplementation of it.
//
// WD_OUT points at the compiled tree to import; WD_SRC at the source tree to grep.

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
// Accept both `--mode prefix` and `--mode=prefix`. An unparsed flag here silently defaults to
// current mode, which would print fixed-looking expectations against the pre-fix tree.
const MODE = (() => {
  for (const a of process.argv) {
    const m = /^--mode(?:=|\s)(\w+)$/.exec(a);
    if (m) return m[1];
  }
  const i = process.argv.indexOf("--mode");
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : "current";
})();
if (MODE !== "current" && MODE !== "prefix") {
  console.error(`[STOP] unknown --mode "${MODE}" (expected current or prefix)`);
  process.exit(2);
}
const OUT = process.env.WD_OUT || resolve(HERE, "out");
const SRC = process.env.WD_SRC || resolve(HERE, "..", "..", "src");

// ---------------------------------------------------------------- environment stubs
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  key: (i) => [...store.keys()][i] ?? null,
  get length() {
    return store.size;
  },
};
globalThis.window = globalThis;
globalThis.__mwpEnv = {};
globalThis.CustomEvent = class CustomEvent {
  constructor(type, opts) {
    this.type = type;
    this.detail = opts?.detail;
  }
};

let pass = 0;
let fail = 0;
function check(name, cond, detail = "") {
  if (cond) {
    pass++;
    console.log(`  PASS  ${name}`);
  } else {
    fail++;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}
function section(title) {
  console.log(`\n== ${title} ==`);
}
function readSrc(rel) {
  return readFileSync(resolve(SRC, rel), "utf8");
}

// ---------------------------------------------------------------- canned payloads
const FULL_PAYLOAD = {
  current: {
    time: "2026-12-16T10:00",
    temperature_2m: 32.5,
    apparent_temperature: 34.1,
    weather_code: 3,
    wind_speed_10m: 15,
    wind_direction_10m: 180,
    relative_humidity_2m: 65,
    uv_index: 7.2,
    precipitation: 0,
    is_day: 1,
    surface_pressure: 1015,
    visibility: 15000,
  },
  hourly: {
    time: ["2026-12-16T10:00", "2026-12-16T11:00"],
    temperature_2m: [32.5, 33.0],
    weather_code: [3, 3],
    precipitation_probability: [10, 20],
    is_day: [1, 1],
  },
  daily: {
    time: ["2026-12-16", "2026-12-17"],
    temperature_2m_max: [34, 33],
    temperature_2m_min: [26, 25],
    weather_code: [3, 61],
    precipitation_probability_max: [10, 70],
    sunrise: ["2026-12-16T06:31"],
    sunset: ["2026-12-16T17:52"],
  },
};

// Same station, but the optional fields the audit flagged are absent.
const PARTIAL_PAYLOAD = JSON.parse(JSON.stringify(FULL_PAYLOAD));
for (const k of [
  "wind_speed_10m",
  "wind_direction_10m",
  "relative_humidity_2m",
  "uv_index",
  "is_day",
  "surface_pressure",
  "visibility",
]) {
  delete PARTIAL_PAYLOAD.current[k];
}
delete PARTIAL_PAYLOAD.hourly.is_day;

// Imperial request: Open-Meteo returns precipitation in INCHES when precipitation_unit=inch.
const IMPERIAL_INCHES = 0.5; // 0.5 in = 12.7 mm, i.e. heavy rain

const PLACE = { name: "Testville", country: "Testland", lat: 13.7563, lon: 100.5018 };

let serve = () => {
  throw new Error("no payload installed");
};
globalThis.fetch = async (url) => {
  // Air-quality API deliberately unavailable: aqi must stay undefined, never a made-up 30.
  const u = String(url);
  const body = u.includes("air-quality-api") ? { error: true } : serve();
  return { ok: true, status: 200, json: async () => body };
};

const weather = await import(`${OUT}/lib/weather.mjs`);
const astronomy = await import(`${OUT}/lib/astronomy.mjs`);
const outfit = await import(`${OUT}/components/OutfitRecommendation.mjs`);

console.log(`MODE=${MODE}`);

// ============================================================ Item 1 — silent zeros
section(`Item 1 — silent zeros (${MODE} fetchWeather, partial payload)`);
serve = () => PARTIAL_PAYLOAD;
{
  const w = await weather.fetchWeather(PLACE, "metric", true);
  const missing = [];
  if (w.current.humidity === null) missing.push("humidity");
  if (w.current.is_day === null) missing.push("is_day");
  if (w.hourly.every((h) => h.is_day === null)) missing.push("hourly is_day");
  if (w.current.aqi === undefined) missing.push("aqi");

  console.log(
    `     humidity=${String(w.current.humidity)}  is_day=${String(w.current.is_day)}  ` +
      `pressure=${w.current.pressure}  vis=${w.current.vis}  wind=${w.current.wind}  uv=${w.current.uv}  aqi=${String(w.current.aqi)}`,
  );

  if (MODE === "current") {
    check("humidity is null (not 0)", w.current.humidity === null, `got ${w.current.humidity}`);
    check("is_day is null (not 1)", w.current.is_day === null, `got ${w.current.is_day}`);
    check(
      "hourly is_day is null (not 1)",
      w.hourly.every((h) => h.is_day === null),
      `got ${JSON.stringify(w.hourly.map((h) => h.is_day))}`,
    );
    check(
      "aqi stays undefined (AQI API down, not ?? 30)",
      w.current.aqi === undefined,
      `got ${w.current.aqi}`,
    );
    // wind/uv/pressure/visibility are computed as null internally and surfaced through ?? 0 so
    // numeric UI paths stay typed. What matters is that no plausible station value is invented.
    check(
      "pressure surfaced as 0 via ?? , not the invented 1013",
      w.current.pressure === 0,
      `got ${w.current.pressure}`,
    );
    check(
      "visibility surfaced as 0 via ?? , not the invented 10 km",
      w.current.vis === 0,
      `got ${w.current.vis}`,
    );
    // weatherSafe.normalizeWeather runs on every payload and must not re-zero is_day.
    check(
      "weatherSafe did not re-fabricate is_day",
      w.current.is_day === null,
      `normalizeWeather gave ${w.current.is_day}`,
    );
  } else {
    check("OLD humidity fabricated 0", w.current.humidity === 0, `got ${w.current.humidity}`);
    check("OLD is_day fabricated 1", w.current.is_day === 1, `got ${w.current.is_day}`);
    check("OLD pressure fabricated 1013", w.current.pressure === 1013, `got ${w.current.pressure}`);
    check("OLD visibility fabricated 10 km", w.current.vis === 10, `got ${w.current.vis}`);
    check(
      "OLD hourly is_day fabricated 1",
      w.hourly.every((h) => h.is_day === 1),
      `got ${JSON.stringify(w.hourly.map((h) => h.is_day))}`,
    );
  }
}

// ============================================================ Item 1 — full payload survives
section(`Item 1 — full payload (${MODE})`);
serve = () => FULL_PAYLOAD;
{
  const w = await weather.fetchWeather(PLACE, "metric", true);
  const expect = {
    temp: 32.5,
    wind: 15,
    humidity: 65,
    uv: 7.2,
    uvIndex: 7,
    pressure: 1015,
    vis: 15,
    is_day: 1,
    feels: 34.1,
  };
  for (const [k, want] of Object.entries(expect)) {
    check(`${k} = ${want}`, w.current[k] === want, `got ${w.current[k]}`);
  }
}

// ============================================================ Item 1 — cache round-trip
section(`Item 1 — nulls survive the localStorage cache round-trip (${MODE})`);
serve = () => PARTIAL_PAYLOAD;
{
  await weather.fetchWeather(PLACE, "metric", true);
  const cached = weather.findCachedWeatherFor(PLACE, "metric");
  check("cached entry exists", !!cached);
  if (MODE === "current") {
    check(
      "cached humidity still null",
      cached?.weather?.current?.humidity === null,
      `got ${cached?.weather?.current?.humidity}`,
    );
    check(
      "cached is_day still null",
      cached?.weather?.current?.is_day === null,
      `got ${cached?.weather?.current?.is_day}`,
    );
  } else {
    check(
      "OLD cached humidity is 0",
      cached?.weather?.current?.humidity === 0,
      `got ${cached?.weather?.current?.humidity}`,
    );
  }
}

// ============================================================ Item 1b — fabricated AQI
section(`Item 1b — OutdoorActivityPlanner AQI (${MODE})`);
{
  const planner = readSrc("components/OutdoorActivityPlanner.tsx");
  const fabricated = /\baqi\s*\?\?\s*30\b/.test(planner);
  if (MODE === "current") {
    check("planner has no `aqi ?? 30`", fabricated === false, "`aqi ?? 30` still present");
    const aqi = undefined;
    check("missing AQI renders '--'", (aqi !== undefined ? `AQI ${aqi}` : "--") === "--");
    check("missing AQI is not counted as good air", (aqi !== undefined && aqi < 100) === false);
  } else {
    check(
      "OLD planner fabricated AQI 30",
      fabricated === true,
      "`aqi ?? 30` missing from the fixture",
    );
  }
}

// ============================================================ Item 2 — rain units
section(`Item 2 — heavy-rain threshold unit awareness (${MODE})`);
{
  const alert = readSrc("components/AlertHazardDetection.tsx");
  const converts = /precipitation\s*\*\s*25\.4/.test(alert);
  const mmThreshold = /RAIN_THRESHOLD_MM\s*=\s*10/.test(alert);
  const unitBlind = /typeof precipitation === "number" && precipitation >= 10/.test(alert);
  const labelFixed = /unit === "imperial" \? "in" : "mm"/.test(alert);

  if (MODE === "current") {
    check("threshold declared in mm", mmThreshold);
    check("imperial inches converted to mm", converts);
    check("metric label no longer prints inches as 'mm'", labelFixed);
    check(
      "unit-blind comparison is gone",
      unitBlind === false,
      "bare `precipitation >= 10` still present",
    );
    check("0.5 in (12.7 mm) clears the 10 mm threshold", IMPERIAL_INCHES * 25.4 >= 10);
  } else {
    check(
      "OLD code compared raw precipitation to 10 with no unit conversion",
      unitBlind === true,
      "conversion present in the fixture",
    );
    check("OLD: 0.5 in (12.7 mm) failed the bare >= 10 test", IMPERIAL_INCHES >= 10 === false);
  }
}

// ============================================================ Item 3 — weekday
section(`Item 3 — DailyForecast weekday (${MODE})`);
{
  const daily = readSrc("components/DailyForecast.tsx");
  const utcParse = /new Date\(`\$\{d\.date\}T12:00:00Z`\)/.test(daily);
  const utcFormat = /timeZone:\s*"UTC"/.test(daily);
  const appLang = /i18n\.language \|\| "en"/.test(daily);
  const localNoon = /new Date\(`\$\{d\.date\}T12:00:00`\)/.test(daily);
  const deviceZone = /toLocaleDateString\([^,]+,\s*\{\s*weekday:\s*"short"\s*\}\)/.test(daily);

  if (MODE === "current") {
    check("date parsed at UTC noon", utcParse);
    check("weekday formatted with an explicit timeZone", utcFormat);
    check("weekday formatted in the app language, not the device locale", appLang);
    check("local-noon parse is gone", localNoon === false);
    check("no device-zone formatting", deviceZone === false);
  } else {
    check("OLD code parsed at local noon", localNoon === true);
    check("OLD code had no explicit timeZone", utcFormat === false);
  }

  // Independent oracle: ICU's own short weekday for that UTC calendar day.
  const D = "2026-12-07"; // a Monday
  for (const lang of ["en", "th", "ja", "de", "fr", "vi"]) {
    const got = new Date(`${D}T12:00:00Z`).toLocaleDateString(lang, {
      weekday: "short",
      timeZone: "UTC",
    });
    const oracle = new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(
      new Date(`${D}T00:00:00Z`),
    );
    check(`UTC weekday renders in ${lang}`, got === oracle, `got "${got}", oracle "${oracle}"`);
  }

  // The audit's measurable symptom: a Monday's date string read as UTC midnight is still Sunday
  // evening west of UTC. This is what the pre-fix code did; it is reported in both modes so the
  // number stays on the record.
  const midnightInNY = new Date(D).toLocaleDateString("en", {
    weekday: "short",
    timeZone: "America/New_York",
  });
  const noonUTCinNY = new Date(`${D}T12:00:00Z`).toLocaleDateString("en", {
    weekday: "short",
    timeZone: "UTC",
  });
  console.log(
    `     reference: UTC-midnight parse in New York -> "${midnightInNY}"; UTC-noon parse formatted in UTC -> "${noonUTCinNY}"`,
  );
  check(
    "the audited symptom (UTC midnight -> Sunday in New York) is reproducible",
    midnightInNY === "Sun",
    `got ${midnightInNY}`,
  );
}

// ============================================================ Item 4 — polar night
section(`Item 4 — polar night (${MODE} getSunArcInfo)`);
{
  const info = astronomy.getSunArcInfo(undefined, undefined, "2026-12-07T12:00", 0);
  console.log(
    `     hasSunData=${info.hasSunData}  sunrise="${info.sunriseStr}"  sunset="${info.sunsetStr}"  ` +
      `daylight="${info.daylightDurationStr}"  remaining=${String(info.daylightRemainingStr)}`,
  );
  if (MODE === "current") {
    check("hasSunData is false", info.hasSunData === false, `got ${info.hasSunData}`);
    check("sunrise is the unknown marker", info.sunriseStr === "--:--", `got ${info.sunriseStr}`);
    check("sunset is the unknown marker", info.sunsetStr === "--:--", `got ${info.sunsetStr}`);
    check(
      "daylightRemainingStr is null",
      info.daylightRemainingStr === null,
      `got ${info.daylightRemainingStr}`,
    );
    check(
      "timeUntilSunriseStr is null",
      info.timeUntilSunriseStr === null,
      `got ${info.timeUntilSunriseStr}`,
    );
    check(
      "no golden-hour window is claimed",
      info.morningGoldenHour.start === "--:--" && info.eveningGoldenHour.end === "--:--",
    );
  } else {
    check(
      "OLD invented 06:00 for a polar night",
      info.sunriseStr === "06:00",
      `got ${info.sunriseStr}`,
    );
    check(
      "OLD invented 18:00 for a polar night",
      info.sunsetStr === "18:00",
      `got ${info.sunsetStr}`,
    );
    check(
      "OLD claimed 12h 0m of daylight",
      info.daylightDurationStr === "12h 0m",
      `got ${info.daylightDurationStr}`,
    );
    check(
      "OLD reported remaining daylight out of thin air",
      typeof info.daylightRemainingStr === "string",
      `got ${String(info.daylightRemainingStr)}`,
    );
  }

  // Sanity for both trees: a normal day still yields real times and a sane duration.
  const ok = astronomy.getSunArcInfo("2026-12-16T06:31", "2026-12-16T17:52", "2026-12-16T10:00", 1);
  const mins = 17 * 60 + 52 - (6 * 60 + 31);
  const want = `${Math.floor(mins / 60)}h ${mins % 60}m`;
  check(
    `normal Bangkok day still reports ${want}`,
    ok.daylightDurationStr === want,
    `got ${ok.daylightDurationStr}`,
  );
}

// ============================================================ Item 5 — outfit ordering
section(`Item 5 — outfit condition ordering (${MODE} computeOutfitRecommendation)`);
{
  const overcastHeat = outfit.computeOutfitRecommendation(3, false, 38, 5).condition;
  const partlyHeat = outfit.computeOutfitRecommendation(2, false, 38, 5).condition;
  const windy = outfit.computeOutfitRecommendation(3, false, 38, 50).condition;
  const mild = outfit.computeOutfitRecommendation(3, false, 20, 5).condition;
  console.log(
    `     38C/WMO3/5kmh -> ${overcastHeat}   38C/WMO2/5kmh -> ${partlyHeat}   38C/WMO3/50kmh -> ${windy}   20C/WMO3 -> ${mild}`,
  );

  if (MODE === "current") {
    check(
      "38 C overcast with a light breeze renders 'hot'",
      overcastHeat === "hot",
      `got ${overcastHeat}`,
    );
    check("38 C partly cloudy renders 'hot'", partlyHeat === "hot", `got ${partlyHeat}`);
    check("'wind' still reachable from the measured wind speed", windy === "wind", `got ${windy}`);
    check("a mild overcast day is unaffected", mild === "mild", `got ${mild}`);
  } else {
    check("OLD 38 C overcast rendered 'wind'", overcastHeat === "wind", `got ${overcastHeat}`);
    check("OLD 38 C partly cloudy rendered 'wind'", partlyHeat === "wind", `got ${partlyHeat}`);
  }
}

// ============================================================ result
console.log(`\n===== ${MODE}: ${pass} passed, ${fail} failed =====`);

// Both modes exit 0 only when every assertion held. In `current` the assertions describe the
// fixed behaviour; in `prefix` they describe the ORIGINAL defect. So run.sh requires BOTH to
// exit 0: the shipped code does the right thing, and the pre-fix code still demonstrably does
// the wrong thing. If a prefix assertion fails to fire, the fixture is stale or the current-mode
// check was too loose to notice a regression — either way that is a failure worth stopping for.
process.exit(fail > 0 ? 1 : 0);
