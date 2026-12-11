// Fix relative imports in test files that lost their .mjs extension
import { readdirSync, statSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
const OUT = new URL("./out", import.meta.url).pathname;
function walk(d) {
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    const s = statSync(p);
    if (s.isDirectory()) walk(p);
    else if (p.endsWith(".test.mjs") || p.endsWith(".js")) fix(p);
  }
}
function fix(f) {
  let src = readFileSync(f, "utf8");
  const before = src;
  src = src.replace(/\bfrom\s+(["'])(\.[^"']+)\1/g, (m, q, spec) => {
    let r = join(dirname(f), spec);
    if (!/\.(mjs|json)$/.test(r)) {
      if (existsSync(r + ".mjs")) r += ".mjs";
      else if (existsSync(join(r, "index.mjs"))) r = join(r, "index.mjs");
    }
    return `from ${q}${r}${q}`;
  });
  if (src !== before) writeFileSync(f, src);
}
walk(OUT);
console.log("fixed relative exts");
