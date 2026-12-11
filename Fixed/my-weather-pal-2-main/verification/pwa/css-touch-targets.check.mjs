#!/usr/bin/env node
/*
 * P2 verification: src/styles.css must (a) parse cleanly, (b) contain the
 * touch-target minimums, and (c) keep them scoped so desktop output is unchanged.
 *
 * Parser: postcss 8.5 (pure JS) — available in this repo. Tailwind v4 itself
 * uses lightningcss, whose native binary is Windows-only in this node_modules,
 * so lightningcss cannot run in the sandbox; postcss is a strict-enough parser
 * for a structural check. The tail of this script also proves the media-query
 * nesting is real and not commented out.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import postcss from "postcss";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
// Optional argument lets the self-test feed deliberately broken fixtures.
const file = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, "src/styles.css");
const css = readFileSync(file, "utf8");

const fail = [];
const pass = [];
const assert = (cond, msg) => (cond ? pass : fail).push(msg);

let root;
try {
  root = postcss.parse(css, { from: file });
  pass.push("postcss parsed src/styles.css with no syntax errors");
} catch (e) {
  console.error("SYNTAX ERROR:", e.message);
  process.exit(1);
}

let touchLayer = null;
root.walkAtRules((at) => {
  if (at.name === "layer" && at.params === "touch-targets") touchLayer = at;
});
assert(touchLayer, "found @layer touch-targets");

if (touchLayer) {
  let coarse = null;
  touchLayer.walkAtRules((at) => {
    if (at.name === "media" && at.params.includes("any-pointer: coarse")) coarse = at;
  });
  assert(coarse, "touch minimums are inside @media (any-pointer: coarse)");

  const selectors = [];
  const decls = new Map();
  if (coarse) {
    coarse.walkRules((r) => {
      selectors.push(r.selector);
      const found = {};
      r.walkDecls((d) => {
        found[d.prop] = d.value;
      });
      decls.set(r.selector, found);
    });
  }
  const wants = ["button", '[role="button"]', '[role="tab"]', "input", "select", "textarea"];
  for (const w of wants) {
    const sel = selectors.find((s) => s.includes(w));
    const d = sel ? decls.get(sel) : null;
    assert(
      d && d["min-height"] === "44px",
      `${w} gets min-height: 44px  (selector: ${sel ?? "MISSING"})`,
    );
  }
  const btnSel = selectors.find((s) => s === "button" || s.startsWith("button:"));
  assert(btnSel && decls.get(btnSel)?.["min-width"] === "44px", "button gets min-width: 44px");
  assert(
    selectors.some(
      (s) => s.includes(':has(input[type="checkbox"]') || s.includes(":has(input[type=checkbox]"),
    ),
    "label:has(input[type=checkbox]) row minimum present",
  );
  assert(
    [...decls.values()].some((d) => d["touch-action"] === "manipulation"),
    "touch-action: manipulation present (inside the coarse-pointer query)",
  );

  // The tap-highlight reset is intentionally outside the media query — it is
  // harmless on desktop and WebKit-only — so it is scanned at layer level.
  const layerDecls = new Map();
  touchLayer.walkRules((r) => {
    const found = {};
    r.walkDecls((d) => {
      found[d.prop] = d.value;
    });
    layerDecls.set(r.selector.replace(/\s+/g, " "), found);
  });
  assert(
    [...layerDecls.entries()].some(
      ([sel, d]) => d["-webkit-tap-highlight-color"] === "transparent" && sel.includes("*"),
    ),
    "tap highlight suppressed (universal selector, layer level)",
  );

  // Escape hatch exists and is documented in the selector list
  assert(
    selectors.some((s) => s.includes(".touch-tiny")),
    "escape hatch .touch-tiny is honoured",
  );
}

// Regression guard: the base layer that the design system depends on must survive.
let base = false;
root.walkAtRules((at) => {
  if (at.name === "layer" && at.params === "base") base = true;
});
assert(base, "@layer base still present (design system untouched)");

// Nothing in the new block may use !important (it would fight Tailwind utilities).
let importantCount = 0;
if (touchLayer)
  touchLayer.walkDecls((d) => {
    if (d.important) importantCount++;
  });
assert(importantCount === 0, `no !important in the touch-targets layer (found ${importantCount})`);

for (const p of pass) console.log(`PASS  ${p}`);
for (const f of fail) console.log(`FAIL  ${f}`);
console.log(fail.length ? `\n${fail.length} FAILURE(S)` : `\nALL ${pass.length} CHECKS PASSED`);
process.exit(fail.length ? 1 : 0);
