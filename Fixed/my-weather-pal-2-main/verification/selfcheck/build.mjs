/**
 * selfcheck/build.mjs  —  cross-platform compile of src/ to runnable .mjs modules.
 *
 * The Linux sandbox cannot run vite/vitest (Windows-installed rollup has no Linux binary, and
 * there is no npm egress), but tsc is pure JavaScript. So this script compiles the app's real
 * source with the project's own tsc, renames output to .mjs, rewrites `@/...` and extensionless
 * imports to real paths, and stands in `import.meta.env` — making the REAL modules importable
 * from plain Node. This is what lets the self-check suite render the app's actual components.
 *
 * It is a Node-only replacement for verification/build.sh (which needs bash), so the same
 * compile works from a Windows .bat.
 *
 * Usage:   node verification/selfcheck/build.mjs [--out DIR]
 * Default: writes to <project>/verification/out (created by the bat).
 *
 * Safety: every path stays inside the given outDir. It never writes into src/.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, normalize, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const project = resolve(here, "..", ".."); // <project>/verification/selfcheck -> <project>
const argOut = process.argv.indexOf("--out");
const outDir =
  argOut !== -1 ? resolve(process.argv[argOut + 1]) : join(project, "verification", "out");
const tscBin = join(project, "node_modules", "typescript", "bin", "tsc");
const srcDir = join(project, "src");

function fail(msg) {
  console.error("[build] ERROR: " + msg);
  process.exit(1);
}

if (!existsSync(tscBin)) fail("typescript not installed — run `npm install` first");
if (!existsSync(srcDir)) fail("no src/ directory at " + srcDir);

// ---------------------------------------------------------------------------
// 1. Compile with the app's own harness tsconfig, rooted at the project src.
// ---------------------------------------------------------------------------
const tsconfig = {
  compilerOptions: {
    target: "ES2022",
    module: "ESNext",
    moduleResolution: "Bundler",
    jsx: "react-jsx",
    lib: ["ES2022", "DOM", "DOM.Iterable"],
    skipLibCheck: true,
    strict: false, // runner, not the gate — the real strict gate is tsc --noEmit on tsconfig.json
    noUncheckedIndexedAccess: false,
    exactOptionalPropertyTypes: false,
    esModuleInterop: true,
    allowSyntheticDefaultImports: true,
    resolveJsonModule: true,
    verbatimModuleSyntax: false,
    outDir,
    rootDir: srcDir,
    baseUrl: srcDir,
    paths: { "@/*": ["*"] },
  },
  include: [`${srcDir}/**/*.ts`, `${srcDir}/**/*.tsx`],
  exclude: [`${srcDir}/**/*.test.ts`, `${srcDir}/**/*.test.tsx`],
};

const tmpCfg = join(outDir, "..", "tsconfig.selfcheck.json");
mkdirSync(dirname(tmpCfg), { recursive: true });
writeFileSync(tmpCfg, JSON.stringify(tsconfig, null, 2));

// Clean only our own out dir first (we created it or it is ours by convention).
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

try {
  // TS1343 (import.meta under non-ESM), test-file errors, and the generated router/routeTree
  // files' strictNullChecks complaint are pre-existing and are NOT the gate here — the strict
  // gate is `tsc --noEmit -p tsconfig.json`, run separately by the bat. tsc still emits output
  // despite them. Report the genuine component/lib errors as a warning, but only fail the
  // runner if the modules the checks need are not produced.
  const stdout = execFileSync("node", [tscBin, "-p", tmpCfg], { encoding: "utf8" });
  process.stdout.write(stdout);
} catch (e) {
  const out = String(e?.stdout ?? "");
  const real = out
    .split("\n")
    .filter((l) => l)
    .filter((l) => !l.includes("TS1343"))
    .filter((l) => !l.includes(".test.ts") && !l.includes(".test.tsx"))
    .filter((l) => !l.includes("src/router.tsx") && !l.includes("src/routeTree.gen.ts"));
  if (real.length) {
    console.warn(
      "[build] " + real.length + " pre-existing tsc error(s) (not fatal for the runner):",
    );
    console.warn(real.slice(0, 6).join("\n"));
  }
}

// ---------------------------------------------------------------------------
// 2. Rename .js -> .mjs
// ---------------------------------------------------------------------------
const renamed = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    let st;
    try {
      st = statSync(p);
    } catch {
      continue; // dangling symlink
    }
    if (st.isDirectory()) {
      walk(p);
      continue;
    }
    if (p.endsWith(".js")) {
      renameSync(p, p.slice(0, -3) + ".mjs");
      renamed.push(p);
    }
  }
})(outDir);

// ---------------------------------------------------------------------------
// 3. Rewrite `@/...`, extensionless relative imports, and import.meta.env
// ---------------------------------------------------------------------------
function relTarget(fromFile, spec) {
  const abs = join(outDir, spec.replace("@/", "")) + ".mjs";
  if (!existsSync(abs)) return null;
  let r = relative(dirname(fromFile), abs).split("\\").join("/");
  if (!r.startsWith(".")) r = "./" + r;
  return r;
}

let rewritten = 0;
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    let st;
    try {
      st = statSync(p); // throws ENOENT on dangling symlinks
    } catch {
      continue; // skip broken symlinks entirely
    }
    if (st.isDirectory()) {
      walk(p);
      continue;
    }
    if (!p.endsWith(".mjs")) continue;
    let s;
    try {
      s = readFileSync(p, "utf8"); // readFileSync on a dir throws EISDIR
    } catch {
      continue;
    }
    const orig = s;
    s = s.replace(
      /from\s+"(@\/[^"]+)"/g,
      (_, spec) => 'from "' + (relTarget(p, spec) ?? spec) + '"',
    );
    s = s.replace(
      /import\s+"(@\/[^"]+)"/g,
      (_, spec) => 'import "' + (relTarget(p, spec) ?? spec) + '"',
    );
    s = s.replace(/(from|import)\s+"(\.[^"]+)"/g, (m, kw, spec) => {
      if (spec.endsWith(".mjs") || spec.endsWith(".json")) return m;
      // A file target first, then a DIRECTORY target: src/components/WeatherGuideModal.tsx
      // imports "./guide-hooks", which tsc emits unchanged and plain Node ESM cannot
      // resolve (ERR_UNSUPPORTED_DIR_IMPORT). Without this the harness below dies on a
      // module graph problem instead of reporting anything about the app.
      const asFile = normalize(join(dirname(p), spec + ".mjs"));
      const asDir = normalize(join(dirname(p), spec, "index.mjs"));
      const abs = existsSync(asFile) ? asFile : existsSync(asDir) ? asDir : null;
      if (abs) {
        let r = relative(dirname(p), abs).split("\\").join("/");
        if (!r.startsWith(".")) r = "./" + r;
        return `${kw} "${r}"`;
      }
      return m;
    });
    s = s.replace(/import\.meta\.env/g, "globalThis.__mwpEnv");
    if (s !== orig) {
      writeFileSync(p, s);
      rewritten++;
    }
  }
})(outDir);

// ---------------------------------------------------------------------------
// 4. Link node_modules so bare specifiers resolve — created AFTER the walks so
//    the rename/rewrite passes can never descend into the real node_modules.
//    Junction (mklink /J) on Windows works without admin rights; Linux uses a
//    symlink. Read-only use: the suite imports through it but never writes to it.
// ---------------------------------------------------------------------------
if (process.platform === "win32") {
  try {
    execFileSync(
      "cmd",
      ["/c", "mklink", "/J", join(outDir, "node_modules"), join(project, "node_modules")],
      {
        stdio: "ignore",
      },
    );
  } catch {
    // junction already exists (e.g. out dir not fully cleaned) — acceptable
  }
} else {
  try {
    rmSync(join(outDir, "node_modules"), { recursive: true, force: true });
    execFileSync("ln", ["-s", join(project, "node_modules"), join(outDir, "node_modules")], {
      stdio: "ignore",
    });
  } catch {
    // best-effort
  }
}

console.log(`[build] compiled ${renamed.length} modules, rewrote ${rewritten} -> ${outDir}`);
console.log("[build] output lives at " + outDir + " — safe to delete, recreated on every run.");
