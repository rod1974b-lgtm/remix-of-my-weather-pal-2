// Verify src/styles.css parses with Lightning CSS — the parser Tailwind v4 /
// @tailwindcss/vite actually uses — and assert the P2 rules are present.
import { readFileSync } from "node:fs";
import path from "node:path";
import { transform } from "lightningcss";

const file = process.argv[2] ?? "src/styles.css";
const code = readFileSync(path.resolve(file));
let ok = true;
try {
  const res = transform({ filename: file, code, minify: false, sourceMap: false });
  const out = res.code.toString();
  const errors = res.errors ?? [];
  if (errors.length) {
    ok = false;
    console.log("PARSE ERRORS:", errors.map((e) => e.message || JSON.stringify(e)).join("\n"));
  } else console.log("LIGHTNING CSS: parsed OK, no errors.");
  const checks = [
    ["touch-targets layer", /@layer touch-targets/],
    ["coarse-pointer media query", /@media \(any-pointer: coarse\)/],
    ["44px min-height on buttons", /button[^{]*\{[^}]*min-height:\s*44px/],
    ["44px min-width on buttons", /button[^{]*\{[^}]*min-width:\s*44px/],
    ["checkbox label row min-height", /label:has\(input\[type=checkbox\]\)/],
    ["touch-action manipulation", /touch-action:\s*manipulation/],
    ["tap highlight suppressed", /-webkit-tap-highlight-color:\s*transparent/],
    ["base layer still present", /@layer base/],
  ];
  for (const [name, re] of checks) console.log(`${re.test(out) ? "PASS" : "FAIL"}  ${name}`);
  if (!checks.every(([, re]) => re.test(out))) ok = false;
  // Layer order sanity: touch-targets must be its own layer, not nested in base
  const layers = [...out.matchAll(/@layer\s+([a-z-]+)/g)].map((m) => m[1]);
  console.log("layers seen:", layers.join(", "));
} catch (e) {
  ok = false;
  console.log("THREW:", e.message);
}
process.exit(ok ? 0 : 1);
