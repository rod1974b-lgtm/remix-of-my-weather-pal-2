/**
 * verification/selfcheck/scan.test.mjs
 *
 * Static i18n sweep over the app's real source. Uses the validated lexer from
 * selfcheck/lib/tokens.mjs (which is itself unit-tested by selftest.mjs).
 *
 * What it checks:
 *   1. No `t("literal_key")` call site exists whose key is missing from the ENTIRE
 *      translation stack AND whose call has no inline English fallback. Such a call
 *      would render a raw identifier on screen.
 *   2. Every key that exists only as an inline fallback is reported (so you can see
 *      which strings are English-only rather than translated).
 *   3. The radar component never calls bare t() for a key that radarDict.ts owns —
 *      it must use dict.* so labels stay consistent.
 *
 * Run:   node verification/selfcheck/scan.test.mjs <project-src>
 * Exit:  0 if no unguarded missing keys, 1 otherwise.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, sep, resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { scanSource, splitArgs, classifyArgs } from "./lib/tokens.mjs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// fileURLToPath, not `new URL(...).pathname`: on Windows that pathname comes back as
// "/C:/Users/..." with a leading slash, which is not a usable path.
// This file sits at <project>/verification/selfcheck/, so the project root is two levels up.
// (It used to go three levels up, which lands outside the project and makes the
// no-arguments invocation fail before it can report anything.)
const here = fileURLToPath(new URL(".", import.meta.url));
const SRC = resolve(process.argv[2] || join(here, "..", "..", "src"));
// Resolved here so callers may pass either a relative or an absolute path.
const OUT_DIR = resolve(process.argv[3] || join(SRC, "..", "verification", "out"));

// ---------------------------------------------------------------------------
// 1. Collect every source file.
// ---------------------------------------------------------------------------
const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    let st;
    try {
      st = statSync(p);
    } catch {
      continue;
    }
    if (st.isDirectory()) {
      if (f !== "node_modules") walk(p);
      continue;
    }
    if (/[.](tsx?|ts)$/.test(f) && !/[.]test[.]tsx?$/.test(f)) files.push(p);
  }
})(SRC);

// ---------------------------------------------------------------------------
// 2. Scan all call sites.
// ---------------------------------------------------------------------------
const sites = [];
let dynamicCount = 0;
for (const f of files) {
  const src = readFileSync(f, "utf8");
  const { sites: s, dynamic } = scanSource(src, f.replace(SRC + sep, ""));
  sites.push(...s);
  dynamicCount += dynamic.length;
}

// ---------------------------------------------------------------------------
// 3. Build the set of keys that exist anywhere in the translation stack.
//    Import the real i18n (compiled to runnable modules by build.mjs). We load the
//    app's i18next instance and ask it directly, mirroring how the app resolves keys.
// ---------------------------------------------------------------------------
// pathToFileURL, not a hand-built "C:/..." string. A Windows absolute path used directly as
// an import specifier is parsed as a URL and Node rejects it with
// ERR_UNSUPPORTED_ESM_URL_SCHEME ("Received protocol 'c:'"). This form works on both platforms.
const i18nPath = join(OUT_DIR, "lib", "i18n.mjs");
if (!existsSync(i18nPath)) {
  console.error(`[scan] cannot import the compiled i18n module at ${i18nPath}`);
  console.error("[scan] run selfcheck/build.mjs first (the bat does this as stage 2).");
  process.exit(1);
}
const i18nMod = await import(pathToFileURL(i18nPath).href);
const { default: i18n } = i18nMod;

const byKey = new Map();
for (const s of sites) {
  const prev = byKey.get(s.key) || { hasFallback: false, count: 0, files: [] };
  prev.hasFallback = prev.hasFallback || s.hasFallback;
  prev.count += 1;
  if (!prev.files.includes(s.file)) prev.files.push(s.file);
  byKey.set(s.key, prev);
}

const missingNoFallback = [];
const missingWithFallback = [];
const ok = [];

for (const [k, info] of byKey) {
  // i18n.exists() asks the resource store directly. Comparing t() output to the key is
  // ambiguous when a translation's value is literally the same word as the key (e.g.
  // "says" -> "says"): the resolved string equals the key even though it is present.
  const resolves = i18n.exists(k, { lng: "en" });
  if (resolves) ok.push(k);
  else if (info.hasFallback) missingWithFallback.push(k);
  else missingNoFallback.push(k);
}

// ---------------------------------------------------------------------------
// 4. Radar ownership: bare t() calls in WeatherRadar must not shadow dict keys.
// ---------------------------------------------------------------------------
const radarFile = files.find((f) => f.includes("WeatherRadar"));
const radarOwnedKeys = new Set();
if (radarFile) {
  const src = readFileSync(radarFile, "utf8");
  // dict.<key> usages are the radar's own dictionary
  for (const m of src.matchAll(/dict\.([A-Za-z_][A-Za-z0-9_]*)/g)) radarOwnedKeys.add(m[1]);
}
const radarBareCalls = sites.filter((s) => s.file.includes("WeatherRadar") && !s.hasFallback);
const radarShadowing = radarBareCalls.filter((s) => radarOwnedKeys.has(s.key));

// ---------------------------------------------------------------------------
// 5. Report.
// ---------------------------------------------------------------------------
console.log(
  `call sites: ${sites.length}  distinct keys: ${byKey.size}  dynamic-key calls: ${dynamicCount}`,
);
console.log(`resolve via translation stack (en): ${ok.length}`);
console.log(`missing + no inline fallback (WOULD RENDER RAW): ${missingNoFallback.length}`);
console.log(`missing + inline fallback (English-only): ${missingWithFallback.length}`);
console.log(`radar bare t() calls shadowing dict keys: ${radarShadowing.length}`);

if (missingNoFallback.length) {
  console.log("\nRAW-IDENTIFIER RISK:");
  for (const k of missingNoFallback) {
    const info = byKey.get(k);
    console.log(`  ${k}  (${info.files.join(", ")})`);
  }
}
if (radarShadowing.length) {
  console.log("\nRADAR SHADOWING:");
  for (const s of radarShadowing) console.log(`  ${s.key}  (${s.file}:${s.line})`);
}

const failures = missingNoFallback.length + radarShadowing.length;
console.log(`\n${failures === 0 ? "SCAN PASSED" : `SCAN FAILED (${failures})`}`);
process.exit(failures === 0 ? 0 : 1);
