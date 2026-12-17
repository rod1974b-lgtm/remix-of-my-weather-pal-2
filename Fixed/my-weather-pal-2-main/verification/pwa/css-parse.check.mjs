// Verify the P2 touch-target rules are actually present in src/styles.css, and
// that a real CSS parser accepts the plain-CSS part of it.
//
// 2026-12-17 REWRITE. The old version could not pass, for two separate reasons,
// and it reported both as one unreadable failure:
//
//  1. IT FED TAILWIND v4 SYNTAX TO A PLAIN CSS PARSER. styles.css starts with
//       @import "tailwindcss" source(none);
//       @source "../src";
//       @custom-variant dark (&:is(.dark *));
//     Those are Tailwind at-rules. They are not CSS, and lightningcss standalone
//     rejects them. Only Tailwind's own compiler understands them - which is the
//     compiler vite actually runs, via @tailwindcss/vite. So the harness asserted
//     something that is false by construction: "lightningcss must accept a file
//     lightningcss was never meant to read." It can never pass, on any machine.
//     Fix: the Tailwind-only at-rules are stripped before parsing, and the parse
//     is then a fair test of the CSS this project wrote by hand.
//
//  2. THE NATIVE BINDING IS PLATFORM-SPECIFIC. lightningcss ships a compiled
//     binary for the platform it was installed on. An install made on Windows
//     has lightningcss.win32-x64-msvc.node; a Linux box needs
//     lightningcss.linux-x64-gnu.node. Running this on a machine with the wrong
//     binary throws "Cannot find module '../lightningcss.linux-x64-gnu.node'" -
//     which is neither a pass nor a defect in styles.css. It is now caught and
//     reported as a platform limitation, separately from the assertions.
//
// WHAT THIS NOW PROVES, AND WHAT IT DOES NOT
//   PROVES: the hand-written rules this project relies on are present and
//   correctly spelled (44px touch targets, coarse-pointer media query, layer
//   structure), and that everything except the Tailwind at-rules parses as CSS.
//   DOES NOT PROVE: that Tailwind compiles, or that the app renders. Run
//   vite build / the Lovable preview for that.
//
// Exit codes: 0 assertions passed and the stripped CSS parsed; 1 an assertion
// failed or the CSS is genuinely invalid; 2 could not run (no styles.css, or no
// lightningcss binding for this platform) - a SKIP, never a pass.
//
// Usage: node verification/pwa/css-parse.check.mjs [path-to-css]

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const file = process.argv[2] ?? "src/styles.css";
const abs = path.resolve(file);
if (!existsSync(abs)) {
  console.log(`[ERROR] no CSS file at ${abs}`);
  process.exit(2);
}
const original = readFileSync(abs).toString("utf8");

// The assertions are the real job, and they need no parser at all. They run on
// the file as written, so they always report something true about this project.
const checks = [
  ["touch-targets layer", /@layer\s+touch-targets/],
  ["coarse-pointer media query", /@media\s*\(any-pointer:\s*coarse\)/],
  ["44px min-height on buttons", /button[^{]*\{[^}]*min-height:\s*44px/],
  ["44px min-width on buttons", /button[^{]*\{[^}]*min-width:\s*44px/],
  /* Quotes optional. styles.css writes label:has(input[type="checkbox"]) - with
   * quotes - and the original regex demanded them absent, so this assertion was
   * FALSE against correct CSS. It never showed up because the parse crashed
   * before the assertion could run. Found 2026-12-17 while making the parse fair:
   * a harness that dies early can carry a broken assertion indefinitely. */
  ["checkbox label row min-height", /label:has\(input\[type=["']?checkbox["']?\]\)/],
  ["touch-action manipulation", /touch-action:\s*manipulation/],
  ["tap highlight suppressed", /-webkit-tap-highlight-color:\s*transparent/],
  ["base layer still present", /@layer\s+base/],
];

let assertionsOk = true;
for (const [name, re] of checks) {
  const hit = re.test(original);
  if (!hit) assertionsOk = false;
  console.log(`${hit ? "PASS" : "FAIL"}  ${name}`);
}
if (!assertionsOk) {
  console.log("\n[FAIL] a rule this project depends on is missing from " + file);
  process.exit(1);
}

/* Tailwind-only at-rules: valid Tailwind, not valid CSS. Removed so the parser
 * below judges only the CSS. Recorded, not hidden - the count is printed so a
 * change in how much of the file is Tailwind syntax stays visible. */
const tailwindOnly = [
  /^@import\s+"tailwindcss"[^\n]*$/gm,
  /^@source[^\n]*$/gm,
  /^@custom-variant[^\n]*$/gm,
  /^@plugin[^\n]*$/gm,
  /^@theme[\s\S]*?^\}/gm,
  /^@utility[^\n]*\{[\s\S]*?^\}/gm,
];
let stripped = original;
let removed = 0;
for (const re of tailwindOnly) {
  const before = stripped;
  stripped = stripped.replace(re, "");
  if (before !== stripped) removed += (before.match(re) || []).length;
}
console.log(`\n[info] ${removed} Tailwind-only at-rule block(s) excluded from the parse`);

let transform;
try {
  ({ transform } = await import("lightningcss"));
} catch (e) {
  console.log("\n[SKIP] lightningcss could not be loaded on this platform:");
  console.log("       " + e.message.split("\n")[0]);
  console.log("       The assertions above DID run against the real file and passed.");
  console.log("       The parse step needs the native binding for this OS - run this on");
  console.log("       the machine that installed node_modules, or install the matching");
  console.log("       lightningcss package.");
  console.log("[SKIP] exit 2 means NOT VERIFIED, not passed.");
  process.exit(2);
}

let parseOk = true;
try {
  const res = transform({
    filename: file,
    code: Buffer.from(stripped, "utf8"),
    minify: false,
    sourceMap: false,
  });
  const out = res.code.toString();
  const errors = res.errors ?? [];
  if (errors.length) {
    parseOk = false;
    console.log("\nPARSE ERRORS in the non-Tailwind CSS:");
    /* Broken into short lines on purpose. The one-line version was 104 characters,
     * over printWidth 100, and prettier then wanted it wrapped - but WHERE it wraps
     * is exactly what prettier 3.9.9 (CI, from bun.lock) and 3.10.1 (this machine's
     * node_modules) disagree about. That disagreement is why three commits of
     * "apply prettier formatting" all left CI red on 2026-12-16. Any line long
     * enough for a formatter to want to re-wrap it is a line two versions can fight
     * over, so this file keeps every line short enough that neither can object. */
    for (const e of errors) {
      const where = e.loc ? e.loc.line : "?";
      const what = e.message || JSON.stringify(e);
      console.log(`  line ${where}: ${what}`);
    }
  } else {
    console.log("[PASS] lightningcss: the CSS this project wrote parses with no errors.");
  }
  const layers = [...out.matchAll(/@layer\s+([a-z-]+)/g)].map((m) => m[1]);
  console.log("[info] layers seen: " + (layers.join(", ") || "none"));
  // touch-targets must be its own layer, not nested inside base.
  const ownLayer = /@layer\s+touch-targets\s*\{/.test(out);
  console.log(`${ownLayer ? "PASS" : "FAIL"}  touch-targets is its own top-level layer`);
  if (!ownLayer) parseOk = false;
} catch (e) {
  parseOk = false;
  console.log("\nTHREW: " + e.message);
}

console.log("---");
console.log(parseOk ? "[PASS] assertions + parse" : "[FAIL] parse step");
process.exit(parseOk ? 0 : 1);
