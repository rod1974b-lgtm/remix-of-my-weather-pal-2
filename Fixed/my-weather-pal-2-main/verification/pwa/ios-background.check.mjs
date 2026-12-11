#!/usr/bin/env node
/*
 * P3 verification: the custom-wallpaper background must no longer rely on
 * background-attachment (iOS Safari ignores it on ordinary elements) and must
 * instead be a fixed-position layer with a legible fallback colour.
 *
 * Checks the real files: src/styles.css (parsed with postcss) and
 * src/routes/index.tsx (structural assertions on the rendered layer).
 *
 * Run:   node verification/pwa/ios-background.check.mjs
 *        node verification/pwa/ios-background.check.mjs <srcDir>   (negative control)
 * Exit:  0 correct, 1 regression.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import postcss from "postcss";

const REPO = path.resolve(import.meta.dirname, "..", "..");
const SRC = process.argv[2] ? path.resolve(process.argv[2]) : path.join(REPO, "src");

let pass = 0,
  fail = 0;
const check = (cond, msg) => {
  cond ? (pass++, console.log(`PASS  ${msg}`)) : (fail++, console.log(`FAIL  ${msg}`));
};

const cssPath = path.join(SRC, "styles.css");
const tsxPath = path.join(SRC, "routes", "index.tsx");
const css = readFileSync(cssPath, "utf8");
const tsx = readFileSync(tsxPath, "utf8");

// ---- 1. background-attachment is gone from the whole app -------------------
// Only real declarations count. Prose that *explains* the fix must not trip the
// check, so CSS is scanned via the parsed AST and TSX via code lines with
// comments stripped — a mention of background-attachment in a comment is the
// documentation we want, not a regression.
const stripComments = (text) =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, "") // block comments (JS + CSS)
    .split("\n")
    .map((l) => l.replace(/\/\/.*$/, ""))
    .join("\n");

// Scan every source file under src/, not just the two we edited: a second
// background-attachment could exist in a component and this check would miss it.
const { readdirSync, statSync } = await import("node:fs");
const walk = (dir) => {
  const out = [];
  for (const e of readdirSync(dir)) {
    const p = path.join(dir, e);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (e !== "node_modules") out.push(...walk(p));
    } else if (/\.(tsx?|css)$/.test(e)) out.push(p);
  }
  return out;
};
const attachmentHits = [];
let filesScanned = 0;
for (const f of walk(SRC)) {
  filesScanned++;
  const text = stripComments(readFileSync(f, "utf8"));
  text.split("\n").forEach((line, i) => {
    if (/background-attachment\s*:|backgroundAttachment\s*:/.test(line)) {
      attachmentHits.push(`${path.relative(REPO, f)}:${i + 1}  ${line.trim().slice(0, 80)}`);
    }
  });
}
const tsxNoComments = stripComments(tsx);
check(
  attachmentHits.length === 0,
  `no background-attachment declaration in any of the ${filesScanned} source files${attachmentHits.length ? "\n      " + attachmentHits.join("\n      ") : ""}`,
);

// ---- 2. the replacement layer exists and is correctly declared -------------
let root;
try {
  root = postcss.parse(css, { from: cssPath });
} catch (e) {
  console.error("SYNTAX ERROR in styles.css:", e.message);
  process.exit(1);
}

let wp = null,
  page = null;
root.walkRules((r) => {
  if (r.selector === ".app-wallpaper") wp = r;
  if (r.selector === ".app-page") page = r;
});
check(!!wp, ".app-wallpaper rule exists in styles.css");

const decls = (rule) => {
  const o = {};
  if (rule)
    rule.walkDecls((d) => {
      o[d.prop] = d.value;
    });
  return o;
};
const w = decls(wp);
check(
  w.position === "fixed",
  `.app-wallpaper position: fixed (got ${w.position ?? "none"}) — this is what replaces background-attachment`,
);
check(w.inset === "0", `.app-wallpaper inset: 0 (got ${w.inset ?? "none"})`);
check(
  w["z-index"] === "-1",
  `.app-wallpaper z-index: -1 (got ${w["z-index"] ?? "none"}) — behind content`,
);
check(w["background-size"] === "cover", "background-size: cover preserved");
check(w["background-position"] === "center", "background-position: center preserved");
check(w["background-repeat"] === "no-repeat", "background-repeat: no-repeat set");
check(
  /^#[0-9a-f]{3,8}$/i.test(w["background-color"] ?? ""),
  `fallback background-color present (${w["background-color"] ?? "MISSING"}) so white text stays legible while/if the image fails`,
);
check(
  w["pointer-events"] === "none",
  "pointer-events: none — the decorative layer cannot swallow taps meant for the page",
);

// Contrast: the fallback floor must be dark, because the page text is white.
if (w["background-color"]) {
  const hex = w["background-color"].replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  check(
    lum < 0.35,
    `fallback colour is dark enough for white text (relative luminance ${lum.toFixed(3)})`,
  );
}

check(
  !!page && decls(page).isolation === "isolate",
  ".app-page sets isolation: isolate (required for a negative z-index to stay inside the container)",
);

// ---- 3. index.tsx actually renders the layer, conditionally and accessibly -
check(/className="app-page/.test(tsx), "page container carries the app-page class");
check(/className="app-wallpaper"/.test(tsx), "wallpaper div carries the app-wallpaper class");
check(
  /customBgUrl\s*\?/.test(tsx),
  "wallpaper layer is rendered only when a custom background is set",
);
check(/aria-hidden="true"/.test(tsx), "wallpaper layer is aria-hidden (decorative)");
check(
  /linear-gradient\(rgba\(0, 0, 0, 0\.28\), rgba\(0, 0, 0, 0\.45\)\)/.test(tsx),
  "the original 0.28/0.45 scrim gradient is preserved — text contrast unchanged",
);
check(
  /url\(\$\{customBgUrl\}\)/.test(tsx),
  "the wallpaper URL is still interpolated the same way (already validated by lib/storageSchema)",
);

// The layer must sit inside the page container, before the header, so the
// header's z-30 and main content paint above it.
const wpIdx = tsx.indexOf('className="app-wallpaper"');
const headerIdx = tsx.indexOf("<header");
check(
  wpIdx > 0 && headerIdx > 0 && wpIdx < headerIdx,
  "wallpaper layer is rendered inside the container before <header>",
);

// ---- 4. no inline style left trying to pin the background ------------------
const inlineStyleBlocks = [...tsxNoComments.matchAll(/style=\{\{[\s\S]{0,400}?\}\}/g)].map(
  (m) => m[0],
);
const badInline = inlineStyleBlocks.filter((b) => /backgroundAttachment/.test(b));
check(badInline.length === 0, `no inline backgroundAttachment remains`);
// Guard against the scan above passing vacuously: the sky gradients are still
// applied through inline styles, so a scan that found none means the fixture or
// the matcher is wrong, not that the code is clean.
check(
  inlineStyleBlocks.length > 0,
  `inline-style scan had something to look at (${inlineStyleBlocks.length} inline style blocks found)`,
);

console.log(
  fail
    ? `\n${fail} FAILURE(S) / ${pass + fail} checks`
    : `\nALL ${pass} iOS-BACKGROUND CHECKS PASSED`,
);
process.exit(fail ? 1 : 0);
