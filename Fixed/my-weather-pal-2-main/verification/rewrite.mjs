import { readdirSync, statSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
const OUT = new URL("./out", import.meta.url).pathname;
function walk(d) {
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    const s = statSync(p);
    if (s.isDirectory()) walk(p);
    else if (p.endsWith(".mjs")) fix(p);
  }
}
function fix(f) {
  let src = readFileSync(f, "utf8");
  const before = src;
  src = src.replace(/\bfrom\s+(["'])([^"']+)\1/g, (m, q, spec) => {
    let resolved;
    if (spec.startsWith("@/")) resolved = join(OUT, spec.slice(2)) + ".mjs";
    else if (spec.startsWith("./") || spec.startsWith("../")) resolved = join(dirname(f), spec);
    else return m; // bare package
    if (!resolved.endsWith(".mjs") && !resolved.endsWith(".json")) {
      if (existsSync(resolved + ".mjs")) resolved += ".mjs";
      else if (existsSync(join(resolved, "index.mjs"))) resolved = join(resolved, "index.mjs");
      else if (existsSync(resolved + ".json")) resolved = resolved;
    }
    return `from ${q}${resolved}${q}`;
  });
  if (src !== before) writeFileSync(f, src);
}
walk(OUT);
console.log("rewritten");
