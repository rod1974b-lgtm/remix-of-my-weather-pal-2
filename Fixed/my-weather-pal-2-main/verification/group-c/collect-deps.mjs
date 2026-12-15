// verification/group-c/collect-deps.mjs
//
// Prints the list of node_modules package directories the Group C harness needs,
// transitively. run-group-c.sh copies exactly these onto a Linux filesystem.
//
// WHY: react-dom, react-i18next and jsdom are pure JavaScript, so they run under
// plain Node — but jsdom's `new JSDOM()` hangs forever when its package directory
// is reached through a symlink onto the Windows mount. Measured 2026-12-12: Node
// logged "required" and never finished, in both CJS and ESM, over 500 seconds.
// Copying the closure to a Linux path made the same call return in 1.8 s.
//
// Usage: node collect-deps.mjs <node_modules dir> <file to scan...>  >  list
import fs from "node:fs";
import path from "node:path";

const nm = path.resolve(process.argv[2]);
const files = process.argv.slice(3);

// Static imports (`import x from "y"`) AND dynamic imports (`await import("y")`).
// The harness itself uses the dynamic form; a regex that only matched the static
// form produced a closure missing react-dom, and Node then failed with
// ERR_MODULE_NOT_FOUND. Missing a package here fails loudly, not quietly.
const SPEC_RE =
  /(?:from|import)\s+["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']|require\s*\(\s*["']([^"']+)["']/g;

function bareSpecifiers(src) {
  const out = new Set();
  let m;
  SPEC_RE.lastIndex = 0;
  while ((m = SPEC_RE.exec(src))) {
    const s = m[1] || m[2] || m[3];
    if (s.startsWith(".") || s.startsWith("/") || s.startsWith("node:")) continue;
    out.add(s.startsWith("@") ? s.split("/").slice(0, 2).join("/") : s.split("/")[0]);
  }
  return out;
}

/** Recursively read a file tree for import specifiers. */
function scanDir(dir, exts, acc) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) scanDir(p, exts, acc);
    else if (exts.some((e) => entry.name.endsWith(e))) {
      try {
        for (const s of bareSpecifiers(fs.readFileSync(p, "utf8"))) acc.add(s);
      } catch {
        /* unreadable */
      }
    }
  }
}

const roots = new Set();
for (const f of files) {
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) scanDir(f, [".ts", ".tsx", ".mjs"], roots);
  else if (fs.existsSync(f))
    for (const s of bareSpecifiers(fs.readFileSync(f, "utf8"))) roots.add(s);
}

const seen = new Set();
const queue = [...roots];
const missing = [];
while (queue.length) {
  const name = queue.shift();
  if (seen.has(name)) continue;
  seen.add(name);
  const pjPath = path.join(nm, name, "package.json");
  if (!fs.existsSync(pjPath)) {
    missing.push(name);
    continue;
  }
  let pj;
  try {
    pj = JSON.parse(fs.readFileSync(pjPath, "utf8"));
  } catch {
    missing.push(name);
    continue;
  }
  const deps = { ...(pj.dependencies || {}), ...(pj.peerDependencies || {}) };
  for (const d of Object.keys(deps)) queue.push(d);
}

if (missing.length) console.error("missing (skipped): " + missing.join(", "));
for (const name of [...seen].sort()) process.stdout.write(name + "\n");
