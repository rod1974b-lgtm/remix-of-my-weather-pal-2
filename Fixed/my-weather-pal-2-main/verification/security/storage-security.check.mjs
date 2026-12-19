#!/usr/bin/env node
/**
 * verification/security/storage-security.check.mjs
 *
 * Executes the REAL compiled modules from src/ and asserts the S1-S4 security fixes
 * behave as claimed. Run after `node verification/selfcheck/build.mjs` (which compiles
 * src/ -> verification/out with @/ imports rewritten) — this file imports that output.
 *
 * WHY A HARNESS AT ALL
 * The Linux sandbox cannot run vitest or vite: node_modules was installed on Windows,
 * so rollup/esbuild have no Linux binary, and there is no npm registry egress. tsc is
 * pure JavaScript, so `tsc --noEmit` works everywhere and verification/selfcheck/build.mjs
 * turns src/ into importable .mjs. That is how "it works in Lovable" gets any behavioural
 * evidence from here instead of a green typecheck being mistaken for a green test.
 *
 * THE NEGATIVE CONTROLS (the part that matters)
 * A check that passes whether or not the fix exists proves nothing. Two controls run here:
 *   N1  The OLD alert-config logic is re-implemented from the pre-fix source and asserted
 *       to be BROKEN. If N1 ever passes, the "fixed" assertion for alert config is vacuous.
 *   N2  storageSchema.readString is replaced with a pass-through copy of the compiled
 *       module (in /tmp, never in src/) and the same assertions are re-run; they MUST fail.
 *       If they pass, the assertions have no teeth and the whole suite is worthless.
 * The script exits non-zero if a control fails to fail.
 *
 * WHAT THIS CANNOT PROVE (stated, not hidden)
 * It cannot render React components, cannot load the page, and cannot apply a CSP in a
 * browser. So it proves the validators and the policy STRING are correct; it does not prove
 * the policy is delivered or that no visual regression happened. Those need vitest/vite on
 * Windows (Fixed/RUN_ALL_CHECKS.bat) plus a browser pass on radar tiles, wallpaper save and
 * the menu's Size/Card-style controls.
 */

import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
const project = resolve(here, "..", "..");
const OUT = join(project, "verification", "out");

// ---------------------------------------------------------------------------
// Environment stubs. Installed BEFORE any app module is imported.
// ---------------------------------------------------------------------------
function makeStore() {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
  };
}

const store = makeStore();
globalThis.localStorage = store;
globalThis.window = {
  localStorage: store,
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
  document: { documentElement: { style: {} } },
};
globalThis.document = globalThis.window.document;
globalThis.__mwpEnv = {}; // build.mjs rewrites `import.meta.env` -> this
globalThis.process = globalThis.process || {};

const REQUIRED = [
  "lib/storageSchema.mjs",
  "lib/securityHeaders.mjs",
  "lib/skyTheme.mjs",
  "lib/cardUtils.mjs",
  "lib/rainViewer.mjs",
  "lib/weather.mjs",
  "components/AlertConfigStorage.mjs",
  "components/WeatherAlertTypes.mjs",
];
const missing = REQUIRED.filter((r) => !existsSync(join(OUT, r)));
if (missing.length) {
  console.error(
    "[check] MISSING COMPILED MODULES: " +
      missing.join(", ") +
      "\n[check] run `node verification/selfcheck/build.mjs` first.",
  );
  process.exit(2);
}

async function loadModules(root = OUT) {
  return {
    schema: await import(pathToFileURL(join(root, "lib/storageSchema.mjs")).href),
    headers: await import(pathToFileURL(join(root, "lib/securityHeaders.mjs")).href),
    sky: await import(pathToFileURL(join(root, "lib/skyTheme.mjs")).href),
    cards: await import(pathToFileURL(join(root, "lib/cardUtils.mjs")).href),
    radar: await import(pathToFileURL(join(root, "lib/rainViewer.mjs")).href),
    weather: await import(pathToFileURL(join(root, "lib/weather.mjs")).href),
    alertStore: await import(pathToFileURL(join(root, "components/AlertConfigStorage.mjs")).href),
    alertTypes: await import(pathToFileURL(join(root, "components/WeatherAlertTypes.mjs")).href),
  };
}

// ---------------------------------------------------------------------------
// Tiny assertion runner
// ---------------------------------------------------------------------------
let passed = 0;
const failures = [];

function check(name, condition, detail) {
  if (condition) {
    passed++;
    return true;
  }
  failures.push({ name, detail: detail ?? "" });
  return false;
}

function eq(name, actual, expected) {
  return check(
    name,
    actual === expected,
    `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}

// ---------------------------------------------------------------------------
// THE ASSERTION SET — parameterised so the negative control can re-run it
// against a sabotaged copy of the validators.
// ---------------------------------------------------------------------------
function runAssertions(m, label) {
  // Each run starts from an empty store so the app run and the sabotage run are
  // independent; otherwise a value written by one run can make the other pass.
  store.clear();
  const K = {
    alert: "weather:alert_watcher_config",
    lastNotified: "weather:alert_watcher_last_sent",
    card: "weather:card-style",
    font: "weather:font-size",
    sky: "weather:sky-theme",
    skyLegacyScheme: "weather:sky-scheme",
    customBg: "weather:custom_bg",
    wiki: "weather:wiki-art:bangkok",
    fav: "weather:favorites:v1",
    favLegacy: "weather:favorites",
  };

  // ---- S4: alert config. This is the user-facing bug, so it gets the most cases.
  store.clear();
  eq(
    `${label}: alert config absent -> defaults`,
    JSON.stringify(m.alertStore.loadConfig()),
    JSON.stringify(m.alertTypes.DEFAULT_CONFIG),
  );

  // A user turned OFF thunderstorm alerts and sound. That must survive a reload.
  store.setItem(K.alert, JSON.stringify({ notifyThunderstorm: false, soundEnabled: false }));
  const loaded = m.alertStore.loadConfig();
  eq(`${label}: saved notifyThunderstorm=false survives`, loaded.notifyThunderstorm, false);
  eq(`${label}: saved soundEnabled=false survives`, loaded.soundEnabled, false);
  eq(
    `${label}: unsaved field keeps default`,
    loaded.notifyRain,
    m.alertTypes.DEFAULT_CONFIG.notifyRain,
  );
  eq(`${label}: result has exactly the 8 keys`, Object.keys(loaded).length, 8);

  // Legacy double-encoding (a JSON string stored inside a JSON string).
  store.setItem(K.alert, JSON.stringify(JSON.stringify({ notifyWind: false })));
  eq(`${label}: legacy double-encoded config unwraps`, m.alertStore.loadConfig().notifyWind, false);

  // Hostile / corrupt payloads must fall back, never spread garbage into state.
  store.setItem(K.alert, JSON.stringify("just a string"));
  eq(
    `${label}: string payload -> defaults`,
    JSON.stringify(m.alertStore.loadConfig()),
    JSON.stringify(m.alertTypes.DEFAULT_CONFIG),
  );

  store.setItem(K.alert, JSON.stringify(["a", "b"]));
  eq(
    `${label}: array payload -> defaults`,
    JSON.stringify(m.alertStore.loadConfig()),
    JSON.stringify(m.alertTypes.DEFAULT_CONFIG),
  );

  store.setItem(K.alert, JSON.stringify({ notifyThunderstorm: "false", notifyWind: 1 }));
  const coerced = m.alertStore.loadConfig();
  eq(`${label}: non-boolean field rejected (string "false")`, coerced.notifyThunderstorm, true);
  eq(`${label}: non-boolean field rejected (number 1)`, coerced.notifyWind, true);

  store.setItem(K.alert, "{ not json");
  eq(
    `${label}: malformed JSON -> defaults`,
    JSON.stringify(m.alertStore.loadConfig()),
    JSON.stringify(m.alertTypes.DEFAULT_CONFIG),
  );

  // saveConfig must write a value loadConfig can read back.
  store.clear();
  m.alertStore.saveConfig({ ...m.alertTypes.DEFAULT_CONFIG, notifyAir: false });
  eq(`${label}: saveConfig round-trips`, m.alertStore.loadConfig().notifyAir, false);
  eq(`${label}: saveConfig writes valid JSON`, JSON.parse(store.getItem(K.alert)).notifyAir, false);

  // last-notified timestamp
  store.setItem(K.lastNotified, String(Date.now() - 60_000));
  check(`${label}: valid lastNotified accepted`, m.alertStore.getLastNotified() > 0);
  store.setItem(K.lastNotified, "");
  eq(`${label}: empty lastNotified -> 0`, m.alertStore.getLastNotified(), 0);
  store.setItem(K.lastNotified, "12abc");
  eq(`${label}: NaN lastNotified -> 0`, m.alertStore.getLastNotified(), 0);
  store.setItem(K.lastNotified, "-5");
  eq(`${label}: negative lastNotified -> 0`, m.alertStore.getLastNotified(), 0);
  store.setItem(K.lastNotified, String(Date.now() + 86_400_000));
  eq(`${label}: far-future lastNotified rejected -> 0`, m.alertStore.getLastNotified(), 0);
  // A rejected write must not create the key. Isolated so the assertion below tests
  // "nothing was stored", not the leftover value from the line above.
  store.clear();
  m.alertStore.setLastNotified(Date.now() + 86_400_000);
  eq(
    `${label}: setLastNotified rejects a future value (key stays absent)`,
    store.getItem(K.lastNotified),
    null,
  );
  m.alertStore.setLastNotified(Date.now() - 1000);
  check(
    `${label}: setLastNotified accepts a valid value`,
    /^\d+$/.test(store.getItem(K.lastNotified) ?? ""),
  );
  eq(
    `${label}: setLastNotified round-trips through getLastNotified`,
    m.alertStore.getLastNotified() > 0,
    true,
  );
  store.clear();
  m.alertStore.setLastNotified(Number.NaN);
  eq(`${label}: setLastNotified rejects NaN`, store.getItem(K.lastNotified), null);

  // ---- S4: allow-listed strings
  store.setItem(K.card, "glass-vibrant");
  eq(`${label}: valid card style`, m.cards.readCardStyle(K.card), "glass-vibrant");
  store.setItem(K.card, "javascript:alert(1)");
  eq(
    `${label}: junk card style -> default`,
    m.cards.readCardStyle(K.card),
    m.cards.DEFAULT_CARD_STYLE,
  );
  store.setItem(K.card, " glass-dark ");
  eq(`${label}: padded valid card style`, m.cards.readCardStyle(K.card), "glass-dark");
  check(
    `${label}: card allow-list covers every style in cardStyles`,
    m.cards.ALLOWED_CARD_STYLES.length === Object.keys(m.cards.cardStyles).length,
  );

  // The font-size defect: AppMenu writes px, __root accepted only %. Both must work now.
  for (const v of ["14px", "16px", "18px", "100%", "115%", "130%"]) {
    store.setItem(K.font, v);
    eq(`${label}: font value ${v} accepted`, m.schema.readFontSize(K.font), v);
  }
  for (const bad of ["900px", "1px", "50%", "expression(alert(1))", "larger"]) {
    store.setItem(K.font, bad);
    eq(
      `${label}: font value ${JSON.stringify(bad)} rejected -> default`,
      m.schema.readFontSize(K.font),
      m.schema.DEFAULT_FONT_SIZE,
    );
  }

  // ---- S4: sky theme (allow-list shared with the menu now)
  eq(`${label}: legacy sky spelling "fog" -> mist-day`, m.sky.normalizeSkyPref("fog"), "mist-day");
  eq(`${label}: legacy "cloudy" -> cloudy-day`, m.sky.normalizeSkyPref("cloudy"), "cloudy-day");
  eq(
    `${label}: unknown sky value -> auto`,
    m.sky.normalizeSkyPref("url(javascript:alert(1))"),
    "auto",
  );
  eq(
    `${label}: non-string sky value -> auto`,
    m.sky.normalizeSkyPref({ scheme: "clear-day" }),
    "auto",
  );
  store.clear();
  store.setItem(K.skyLegacyScheme, "clear-night");
  eq(`${label}: readSkyPref falls back to legacy key`, m.sky.readSkyPref(), "clear-night");
  store.setItem(K.sky, "rain-day");
  eq(`${label}: readSkyPref prefers current key`, m.sky.readSkyPref(), "rain-day");
  // An invalid CURRENT key falls through to the legacy keys - the same order the old
  // call site used (sky-theme, sky-scheme, sky-pref) - instead of being accepted
  // verbatim as the old code did.
  store.setItem(K.sky, "not-a-sky-value");
  eq(
    `${label}: invalid current key falls back to valid legacy key`,
    m.sky.readSkyPref(),
    "clear-night",
  );
  store.clear();
  store.setItem(K.sky, "not-a-sky-value");
  store.setItem(K.skyLegacyScheme, "broken");
  eq(`${label}: all keys invalid -> auto`, m.sky.readSkyPref(), "auto");

  // ---- S4/S1: image references that reach <img src> and url(...) in a style
  const imgCases = [
    ["/backgrounds/vibrant/bangkok_sunny.jpg", true],
    ["icons/watercolor/01d_clear_sky.avif", true],
    ["https://images.unsplash.com/photo-1?w=800", true],
    ["https://cdn.rainviewer.com/tiles/a/b.png", true],
    ["blob:https://myweatherpal.app/uuid", true],
    ["data:image/png;base64,iVBORw0KGgo=", true],
    ["https://upload.wikimedia.org/wikipedia/commons/1/1a/X.jpg", true],
    ["javascript:alert(document.cookie)", false],
    [" javascript:alert(1)", false],
    ["data:text/html,<script>alert(1)</script>", false],
    ["data:image/svg+xml,<svg onload=alert(1)>", false],
    ["http://images.unsplash.com/photo-1", false],
    ["//images.unsplash.com/photo-1", false],
    ["file:///etc/passwd", false],
    ["/bg.png), url(javascript:alert(1)", false],
    ['/bg.png" onerror="alert(1)', false],
    ["/bg.png' onerror='alert(1)", false],
    ["/bg.png\njavascript:alert(1)", false],
    ["", false],
    ["   ", false],
  ];
  for (const [value, allowed] of imgCases) {
    eq(
      `${label}: isSafeImageRef ${JSON.stringify(value)} -> ${allowed}`,
      m.schema.isSafeImageRef(value),
      allowed,
    );
  }

  store.clear();
  store.setItem(K.customBg, "data:image/png;base64,iVBORw0KGgo=");
  eq(
    `${label}: readImageRef accepts data:image`,
    m.schema.readImageRef(K.customBg),
    "data:image/png;base64,iVBORw0KGgo=",
  );
  store.setItem(K.customBg, "javascript:alert(1)");
  eq(`${label}: readImageRef rejects javascript:`, m.schema.readImageRef(K.customBg), null);

  // Cached artwork arrays
  store.setItem(
    K.wiki,
    JSON.stringify(["https://upload.wikimedia.org/a.jpg", "javascript:alert(1)", 42]),
  );
  eq(
    `${label}: cached wiki array keeps only safe items`,
    JSON.stringify(m.schema.readImageRefArray(K.wiki, 15)),
    JSON.stringify(["https://upload.wikimedia.org/a.jpg"]),
  );
  store.setItem(K.wiki, JSON.stringify("not an array"));
  eq(
    `${label}: cached wiki array malformed -> []`,
    JSON.stringify(m.schema.readImageRefArray(K.wiki, 15)),
    JSON.stringify([]),
  );
  store.setItem(
    K.wiki,
    JSON.stringify(Array.from({ length: 40 }, (_, i) => `https://upload.wikimedia.org/${i}.jpg`)),
  );
  eq(
    `${label}: cached wiki array capped at maxItems`,
    m.schema.readImageRefArray(K.wiki, 15).length,
    15,
  );

  // ---- S4: favorites, element-level validation
  store.clear();
  m.weather.saveFavorites([
    { name: "Bangkok", lat: 13.7563, lon: 100.5018 },
    { name: "", lat: 1, lon: 1 },
    { name: "Nowhere", lat: "13", lon: NaN },
    { name: "Out of range", lat: 999, lon: 0 },
    null,
  ]);
  const savedFav = JSON.parse(store.getItem(K.fav));
  eq(`${label}: saveFavorites drops invalid entries`, savedFav.length, 1);
  eq(
    `${label}: saveFavorites mirrors legacy key`,
    store.getItem(K.favLegacy),
    store.getItem(K.fav),
  );
  store.setItem(
    K.fav,
    JSON.stringify([
      { name: "Good", lat: 1, lon: 2 },
      { name: "Bad", lat: 1 },
    ]),
  );
  eq(`${label}: loadFavorites validates elements`, m.weather.loadFavorites().length, 1);
  // Malformed current key: the legacy mirror (written by saveFavorites above) is the
  // fallback, so the user keeps the list instead of losing it.
  store.setItem(K.fav, "garbage");
  eq(
    `${label}: malformed current key falls back to legacy list`,
    m.weather.loadFavorites().length,
    1,
  );
  store.setItem(K.favLegacy, "garbage");
  eq(
    `${label}: both keys malformed -> []`,
    JSON.stringify(m.weather.loadFavorites()),
    JSON.stringify([]),
  );

  // ---- S2: CSP string
  const policy = m.headers.buildCsp();
  const metaPolicy = m.headers.buildCspMeta();
  check(
    `${label}: header policy enforces frame-ancestors`,
    policy.includes("frame-ancestors 'none'"),
  );
  check(
    `${label}: meta policy omits frame-ancestors (ignored in <meta>)`,
    !metaPolicy.includes("frame-ancestors"),
  );
  for (const unused of [
    "cdnjs.cloudflare.com",
    "fonts.googleapis.com",
    "fonts.gstatic.com",
    "cdn.jsdelivr.net",
  ]) {
    check(`${label}: unused host removed from policy: ${unused}`, !policy.includes(unused));
  }
  const imgSrcDir = policy.split(";").find((d) => d.trim().startsWith("img-src"));
  check(
    `${label}: img-src is an explicit host list (no blanket https:)`,
    !!imgSrcDir && !/(^|\s)https:(\s|$)/.test(imgSrcDir),
    imgSrcDir,
  );
  for (const host of [
    "https://*.tile.openstreetmap.org",
    "https://cdn.rainviewer.com",
    "https://images.unsplash.com",
    "https://upload.wikimedia.org",
  ]) {
    check(`${label}: img-src lists ${host}`, policy.includes(host));
  }
  for (const host of [
    "https://api.open-meteo.com",
    "https://photon.komoot.io",
    "https://api.bigdatacloud.net",
    "https://data.tmd.go.th",
    "https://ai.gateway.lovable.dev",
    "https://en.wikipedia.org",
  ]) {
    check(`${label}: connect-src lists ${host}`, policy.includes(host));
  }
  check(
    `${label}: connect-src lists the artwork hosts saveWallpaper fetches`,
    policy.includes("https://images.unsplash.com") &&
      policy.includes("https://upload.wikimedia.org"),
  );
  check(
    `${label}: script-src has no third-party hosts`,
    /^script-src 'self' 'unsafe-inline';?$/.test(
      policy
        .split(";")
        .find((d) => d.trim().startsWith("script-src"))
        ?.trim() ?? "",
    ),
  );
  check(`${label}: object-src 'none' present`, policy.includes("object-src 'none'"));
  check(
    `${label}: base-uri / form-action present`,
    policy.includes("base-uri 'self'") && policy.includes("form-action 'self'"),
  );

  // applySecurityHeaders
  const htmlRes = new Response("<html></html>", {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
  const applied = m.headers.applySecurityHeaders(htmlRes);
  eq(
    `${label}: html response gets a CSP header`,
    typeof applied.headers.get("content-security-policy"),
    "string",
  );
  check(
    `${label}: CSP header enforces frame-ancestors`,
    (applied.headers.get("content-security-policy") ?? "").includes("frame-ancestors"),
  );
  check(
    `${label}: html response gets nosniff`,
    applied.headers.get("x-content-type-options") === "nosniff",
  );
  const jsonRes = m.headers.applySecurityHeaders(
    new Response("{}", { headers: { "content-type": "application/json" } }),
  );
  eq(
    `${label}: non-html response gets no CSP`,
    jsonRes.headers.get("content-security-policy"),
    null,
  );
  eq(
    `${label}: non-html response still gets nosniff`,
    jsonRes.headers.get("x-content-type-options"),
    "nosniff",
  );
  const existing = new Response("x", {
    headers: { "content-security-policy": "default-src 'none'", "content-type": "text/html" },
  });
  const kept = m.headers.applySecurityHeaders(existing);
  eq(
    `${label}: an already-set CSP is not overwritten`,
    kept.headers.get("content-security-policy"),
    "default-src 'none'",
  );

  // ---- S2: RainViewer payload -> tile URL
  const goodHost = "https://cdn.rainviewer.com";
  const goodPayload = {
    version: "v2.0",
    generated: 1700000000,
    host: goodHost,
    radar: { past: [{ time: 1700000000, path: "/tiles/2026-12-06/12/00/radar.png" }], nowcast: [] },
  };
  const validated = m.radar.validateRainViewerPayload(goodPayload);
  check(`${label}: valid RainViewer payload accepted`, validated !== null);
  if (validated) {
    const tileUrl = m.radar.getRadarTileUrl(
      validated.host,
      validated.radar.past[0].path,
      7,
      100,
      60,
      2,
      1,
      1,
    );
    check(
      `${label}: tile URL built from validated payload`,
      tileUrl.startsWith(goodHost + "/tiles/"),
      tileUrl,
    );
  }
  for (const badHost of [
    "https://cdn.rainviewer.com.evil.test",
    "https://evil.test/",
    "http://cdn.rainviewer.com",
    "javascript:alert(1)",
    "//cdn.rainviewer.com",
    "https://cdn.rainviewer.com@evil.test",
  ]) {
    const payload = { ...goodPayload, host: badHost };
    eq(
      `${label}: RainViewer host ${JSON.stringify(badHost)} rejected`,
      m.radar.validateRainViewerPayload(payload),
      null,
    );
  }
  for (const badPath of [
    "/../../etc/passwd",
    "/tiles/..%2f.png",
    "https://evil.test/tiles/a.png",
    "/tiles/a.png) x",
    "/tiles\\a.png",
  ]) {
    const payload = { ...goodPayload, radar: { past: [{ time: 1, path: badPath }], nowcast: [] } };
    // Every frame unsafe -> no usable frames -> the whole payload is rejected, which
    // the caller treats as a failed fetch (keep the last good cached metadata).
    eq(
      `${label}: RainViewer payload with unsafe path ${JSON.stringify(badPath)} rejected`,
      m.radar.validateRainViewerPayload(payload),
      null,
    );
  }
  eq(
    `${label}: getRadarTileUrl returns "" for an unvalidated host`,
    m.radar.getRadarTileUrl("https://evil.test", "/tiles/a.png", 7, 1, 1),
    "",
  );
  eq(
    `${label}: getRadarTileUrl returns "" for an unvalidated path`,
    m.radar.getRadarTileUrl(goodHost, "/../../x.png", 7, 1, 1),
    "",
  );
  eq(
    `${label}: empty src is not a URL`,
    m.radar.getRadarTileUrl("javascript:alert(1)", "/tiles/a.png", 7, 1, 1),
    "",
  );
  eq(
    `${label}: payload with no frames rejected`,
    m.radar.validateRainViewerPayload({ ...goodPayload, radar: { past: [], nowcast: [] } }),
    null,
  );
  eq(`${label}: non-object payload rejected`, m.radar.validateRainViewerPayload("nope"), null);

  return { passed, failures };
}

// ---------------------------------------------------------------------------
// NEGATIVE CONTROL 1: re-implement the pre-fix loadConfig and prove it is broken.
// Source of the old logic: git history of src/components/AlertConfigStorage.tsx
//   const saved = safeGetItem<AlertWatcherConfig>(STORAGE_KEY_CONFIG)  // raw STRING
//   return saved ? { ...DEFAULT_CONFIG, ...saved } : DEFAULT_CONFIG
// ---------------------------------------------------------------------------
function negativeControl1(alertTypes) {
  const DEFAULT_CONFIG = alertTypes.DEFAULT_CONFIG;
  const raw = JSON.stringify({ notifyThunderstorm: false, soundEnabled: false });
  store.clear();
  store.setItem("weather:alert_watcher_config", raw);

  const safeGetItemRaw = (key) => {
    try {
      const item = store.getItem(key);
      return item === null ? null : item; // lib/storage.ts safeGetItem: no JSON.parse
    } catch {
      return null;
    }
  };
  const oldLoad = () => {
    try {
      const saved = safeGetItemRaw("weather:alert_watcher_config");
      return saved ? { ...DEFAULT_CONFIG, ...saved } : DEFAULT_CONFIG;
    } catch {
      return DEFAULT_CONFIG;
    }
  };

  const old = oldLoad();
  const spreadKeys = Object.keys(old).length;
  // The bug: the user's "false" is overridden by the default, and the config object
  // is polluted with one key per character of the stored string.
  const broken = old.notifyThunderstorm === true && spreadKeys > 8;
  return { broken, spreadKeys, notifyThunderstorm: old.notifyThunderstorm };
}

// ---------------------------------------------------------------------------
// NEGATIVE CONTROL 2: run the same assertions against a sabotaged copy of
// storageSchema (readString passes anything through). Written to /tmp only.
// ---------------------------------------------------------------------------
function copyTree(from, to) {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) copyTree(src, dst);
    else if (entry.isFile()) writeFileSync(dst, readFileSync(src, "utf8"));
  }
}

/**
 * Copy the compiled tree into an isolated directory PRESERVING the lib/ + components/
 * structure (so `../lib/storageSchema.mjs` from a copied component still lands on the
 * copy, not on the real module), then sabotage storageSchema there.
 *
 * Every module is imported from THAT copy, so cardUtils, skyTheme, AlertConfigStorage
 * and weather all see the sabotaged validator too. Sabotaging only storageSchema and
 * importing the real components would only exercise the handful of assertions that
 * touch storageSchema directly, and the control would look stronger than it is.
 */
function buildSabotagedTree() {
  const dir = join(tmpdir(), `mwp-security-negative-${process.pid}`);
  rmSync(dir, { recursive: true, force: true });
  for (const sub of ["lib", "components", "locales", "hooks"]) {
    if (existsSync(join(OUT, sub))) copyTree(join(OUT, sub), join(dir, sub));
  }
  // Bare specifiers (react, clsx, ...) resolve through the same node_modules link
  // build.mjs created next to verification/out. Re-created, never copied.
  const nmSrc = join(OUT, "node_modules");
  if (existsSync(nmSrc)) {
    try {
      symlinkSync(nmSrc, join(dir, "node_modules"), "dir");
    } catch {
      /* best-effort: only needed if a copied module imports a package */
    }
  }

  const target = join(dir, "lib/storageSchema.mjs");
  if (!existsSync(target))
    return { dir, ok: false, reason: "no compiled storageSchema.mjs to sabotage" };

  let s = readFileSync(target, "utf8");
  // Sabotage 1: allow-list becomes a pass-through.
  s = s.replace(
    /export function readString\([\s\S]*?\n\}\n/,
    `export function readString(key, allowed, fallback, context) {\n  const raw = readRaw(key);\n  return raw === null ? fallback : raw;\n}\n`,
  );
  // Sabotage 2: the protocol check accepts anything.
  s = s.replace(
    /export function isSafeImageRef\(value\) \{[\s\S]*?\n\}\n/,
    `export function isSafeImageRef(value) {\n  return typeof value === "string" && value.trim().length > 0;\n}\n`,
  );
  // Sabotage 3: the number range check accepts anything.
  s = s.replace(
    /export function readNumberInRange\([\s\S]*?\n\}\n/,
    `export function readNumberInRange(key, range, context) {\n  const raw = readRaw(key);\n  if (raw === null) return null;\n  return Number(raw);\n}\n`,
  );

  const ok =
    s.includes("return raw === null ? fallback : raw;") &&
    s.includes('return typeof value === "string" && value.trim().length > 0;') &&
    s.includes("return Number(raw);");
  if (!ok)
    return { dir, ok: false, reason: "sabotage replacements did not match the compiled module" };
  writeFileSync(target, s);
  return { dir, ok: true };
}

async function main() {
  const m = await loadModules();

  // 1. Real assertions against the real modules.
  passed = 0;
  failures.length = 0;
  runAssertions(m, "app");
  const realResult = { passed, failed: failures.length, details: failures.slice(0, 15) };

  // 2. Negative control 1.
  const n1 = negativeControl1(m.alertTypes);
  const n1Ok = n1.broken;

  // 3. Negative control 2: the SAME assertions, run against a whole sabotaged copy
  //    of the compiled tree -> MUST fail.
  let n2 = { ran: false, failed: 0, note: "" };
  const sabotage = buildSabotagedTree();
  if (sabotage.ok) {
    try {
      const mBroken = await loadModules(sabotage.dir);
      passed = 0;
      failures.length = 0;
      runAssertions(mBroken, "sabotage");
      n2 = {
        ran: true,
        failed: failures.length,
        note: failures
          .slice(0, 3)
          .map((f) => f.name)
          .join(" | "),
      };
    } catch (err) {
      n2 = {
        ran: false,
        failed: 0,
        note: `sabotaged tree could not be imported: ${err && err.message}`,
      };
    }
  } else {
    n2 = { ran: false, failed: 0, note: sabotage.reason };
  }
  rmSync(join(tmpdir(), `mwp-security-negative-${process.pid}`), { recursive: true, force: true });

  // ---- Report
  console.log("=== S1-S4 storage / CSP verification ===");
  console.log(
    `assertions vs real modules : ${realResult.passed} passed, ${realResult.failed} failed`,
  );
  for (const f of realResult.details) console.log(`  FAIL ${f.name} ${f.detail}`);

  console.log(
    `negative control 1 (pre-fix alert config is genuinely broken): ${n1Ok ? "CONFIRMED" : "FAILED"}` +
      ` — old logic spread ${n1.spreadKeys} keys, notifyThunderstorm=${n1.notifyThunderstorm}`,
  );
  console.log(
    `negative control 2 (sabotaged validators must fail): ${n2.ran ? (n2.failed > 0 ? `CONFIRMED (${n2.failed} failures)` : "FAILED - assertions have no teeth") : "NOT RUN - " + n2.note}`,
  );

  const controlsOk = n1Ok && n2.ran && n2.failed > 0;
  const allOk = realResult.failed === 0 && controlsOk;

  console.log("---");
  console.log(
    allOk
      ? "[PASS] validators reject bad payloads, CSP host list is accurate, and the controls show these assertions can fail."
      : "[FAIL] see above.",
  );
  if (!controlsOk) {
    console.log(
      "[FAIL] NEGATIVE CONTROL FAILED - a passing suite would not be evidence of anything.",
    );
  }
  process.exit(allOk ? 0 : 1);
}

main().catch((err) => {
  console.error("[check] harness crashed:", err);
  process.exit(2);
});
