// verification/free-without-paying-2026-12-21/rewrite-out.mjs
//
// The plain-Node ESM step of the harness recipe (same intent as
// verification/rewrite.mjs + rewrite2.mjs + the import.meta.env patch in
// build.sh, but pointed at an arbitrary output dir so it never touches the
// stale verification/out tree):
//   1. rewrite `@/lib/x` imports to absolute .mjs paths inside OUT
//   2. append .mjs to extensionless relative imports
//   3. stand in for import.meta.env (Vite-only) with globalThis.__mwpEnv
//
// Usage: node rewrite-out.mjs /path/to/compiled/out
import { readdirSync, statSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";

const OUT = process.argv[2];
if (!OUT || !existsSync(OUT)) {
  console.error(`usage: node rewrite-out.mjs <compiled-out-dir>`);
  process.exit(1);
}

let touched = 0;
function fix(f) {
  const before = readFileSync(f, "utf8");
  let src = before.replace(/\bfrom\s+(["'])([^"']+)\1/g, (m, q, spec) => {
    let r;
    if (spec.startsWith("@/")) {
      r = join(OUT, spec.slice(2));
      if (existsSync(r + ".mjs")) r = r + ".mjs";
      else if (existsSync(join(r, "index.mjs"))) r = join(r, "index.mjs");
      else r = r + ".mjs";
    } else if (spec.startsWith("./") || spec.startsWith("../")) {
      r = join(dirname(f), spec);
      if (!/\.(mjs|json)$/.test(r)) {
        if (existsSync(r + ".mjs")) r = r + ".mjs";
        else if (existsSync(join(r, "index.mjs"))) r = join(r, "index.mjs");
      }
    } else {
      return m; // bare package specifier - resolved at runtime
    }
    return `from ${q}${r}${q}`;
  });
  src = src.replace(/import\.meta\.env/g, "globalThis.__mwpEnv");
  if (src !== before) {
    writeFileSync(f, src);
    touched++;
  }
}

function walk(d) {
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    const s = statSync(p);
    if (s.isDirectory()) walk(p);
    else if (p.endsWith(".mjs")) fix(p);
  }
}
walk(OUT);
console.log(`rewritten ${touched} files under ${OUT}`);
