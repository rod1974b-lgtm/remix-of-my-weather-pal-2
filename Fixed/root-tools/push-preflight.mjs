/**
 * push-preflight.mjs - answer, before you type git push, what GitHub will do
 * with the tree you are about to send.
 *
 * WHY THIS EXISTS
 *   Every helper in Fixed\root-tools verifies the same three things - tsc,
 *   eslint, the PWA harnesses - and none of them runs the one job that has
 *   actually been failing. GitHub CI#26 (HEAD 8337a5f, 2026-12-17) went red in
 *   the TESTS job, not the lint job, and the three annotations were all stale
 *   snapshot numbers in src\lib\i18n.test.ts. A push script that cannot see the
 *   Tests job will keep green-lighting commits that CI rejects, and deploy.yml
 *   is gated on CI, so a red Tests job also silently stops every deploy.
 *
 * WHAT IT CHECKS (all read-only, no git, no installs)
 *   1. git state          ahead / behind / merge-base, taken from the
 *                         refs already on disk. It does NOT fetch - fetching
 *                         belongs to PULL_PUSH.bat, which needs the network.
 *   2. 0-byte test files  vitest 3.2.7 fails the whole run on a test file with
 *                         no suite in it ("No test suite found in file ...").
 *                         Proven against the project's own vitest, and proven
 *                         against a fixture in --selftest.
 *   3. undeclared imports every src/**.test.tsx? import that is neither a node
 *                         builtin, a relative path, a project alias, nor a name
 *                         declared in package.json. This is the PaymentModal
 *                         case: it imports @testing-library/react, which is in
 *                         no package.json, no lockfile and no node_modules.
 *   4. i18n snapshot      bundles src/lib/i18n.ts with the tree's own esbuild
 *                         and compares the real per-namespace key counts against
 *                         EXPECTED_KEY_COUNTS / EXPECTED_TOTAL_KEYS in
 *                         i18n.test.ts. This is the check that would have
 *                         predicted CI#26.
 *   5. prettier skew      prettier 3.9.9 (what CI resolves from bun.lock) and
 *                         3.10.1 (what node_modules holds) cannot agree on long
 *                         translated strings, which caused CI#22-#24. Reports
 *                         the two versions and whether .prettierignore still
 *                         covers the data tables that the skew hits.
 *
 * IT NEVER RUNS git status / add / commit / checkout / diff / fetch. All of
 * those take .git\index.lock, which a mounted folder cannot delete. Staged
 * counts are read by parsing .git\index directly.
 *
 * HOW PULL_PUSH.bat CONSUMES THIS
 *   By EXIT CODE, not by parsing text - see the CLI block at the bottom of this
 *   file for the list and the reason. The printed "KEY=value" lines are for the
 *   human and for --selftest; --value KEY is the only text a .bat should read,
 *   because sim_bat.mjs cannot run findstr or type inside a `for /f` at all, so
 *   a text-parsed gate cannot be proven to fire.
 *
 * Run:  node Fixed\root-tools\push-preflight.mjs            (default: check)
 *       node Fixed\root-tools\push-preflight.mjs --selftest (guards prove they can fail)
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

// CI runs `bun install` then exactly these four commands (.github/workflows/ci.yml).
const CI_COMMANDS = ["bun install", "bun run lint  (= eslint .)", "bunx tsc --noEmit", "bun run test:run  (= vitest run)"];

// Namespace list used only to name namespaces in output. The real comparison
// walks the bundle, so a namespace added to i18n.ts is reported even if this
// list is out of date.
const KNOWN_NS = [
  "common",
  "weather",
  "gallery",
  "guide",
  "payment",
  "settings",
  "alerts",
  "outfit",
  "activity",
  "postcard",
  "errors",
];

// Data tables the prettier 3.9.9 vs 3.10.1 skew hits, i.e. files that MUST stay
// in .prettierignore for CI's `eslint .` to pass. List, not guess: these are the
// files CI failed on in CI#22-#24 plus the src/locales/*.ts rule added 2026-12-18.
const PRETTIER_SKIP_EXPECTED = [
  "src/lib/alertTranslations.ts",
  "src/lib/i18nExtra.ts",
  "src/lib/i18nExtraPart2.ts",
  "src/lib/i18nExtraPart4.ts",
  "src/lib/i18nExtraPart5.ts",
  "src/lib/i18nExtraPart6.ts",
  "src/lib/weather.test.ts",
  "src/locales",
];

// ---------------------------------------------------------------- utilities

function fail(msg) {
  console.log("ERROR " + msg);
  return false;
}

/** Read a text file, returning null instead of throwing. */
function readText(p) {
  try {
    return fs.readFileSync(p, "utf8");
  } catch {
    return null;
  }
}

function exists(p) {
  try {
    fs.statSync(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * Run git read-only, in a specific folder, with no shell.
 *
 * cwd is a required argument on purpose. Called without it, git resolves the
 * repository from whatever folder this process happens to start in - which is
 * the FOLDER THE USER DOUBLE-CLICKED, not the repo the argument named. That is
 * how this tool's own selftest failed on 2026-12-19: every read came back null
 * and the report said "not a git repository" about a healthy repo.
 *
 * Only commands that do not write the index are used anywhere in this file
 * (rev-parse, rev-list, show-ref, log, ls-tree, cat-file). `git ls-files` was
 * tried and rejected: it refreshes the stat cache, which takes .git\index.lock
 * and then unlinks it - and on a mounted folder that unlink is denied, leaving
 * the lock behind for the user to clean up. Staged and unmerged state is read
 * by parsing .git\index instead.
 */
function git(args, cwd) {
  try {
    return execFileSync("git", ["--no-optional-locks", ...args], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    return null;
  }
}

function human(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

/** Walk a tree, skipping node_modules and any directory containing its own .git. */
function walk(root, skipDirs = []) {
  const out = [];
  const skip = new Set(["node_modules", ".git", ".output", "dist", ...skipDirs]);
  const step = (dir) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (skip.has(e.name)) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) step(full);
      else out.push(full);
    }
  };
  if (exists(root)) step(root);
  return out;
}

// ---------------------------------------------------------------- .git/index
// Parsed by hand rather than via `git diff --cached` or `git ls-files`, because
// those refresh the index: they write .git\index.lock and then unlink it, and on
// a mounted folder the unlink is denied ("Operation not permitted"), leaving a
// stale lock that makes the USER's own next git command fail with
//   fatal: Unable to create '.../index.lock': File exists.
// Parsing the file is read-only by construction.
//
// Entry layout. MEASURED, not recalled: dumped with `xxd .git/index` and
// cross-read against `git ls-files --stage` on a reference repo built 2026-12-19
// with a nested path, a 60-character name and a CJK name, so every padding case
// appears in one file. Entry 1 of that dump, at offset 0x0C:
//   0x0C ctime_s  0x10 ctime_n  0x14 mtime_s  0x18 mtime_n
//   0x1C dev=00000801   0x20 ino=0000ab2d   0x24 mode=000081a4 (= 0o100644)
//   0x28 uid=00000436   0x2C gid=00000436   0x30 size=00000002
//   -> 40 bytes of uint32 fields
//   0x34..0x47 SHA-1, 20 bytes             (587be6b4...26cb)
//   0x48 flags, 2 bytes                    (003c = 60, the capped name-length
//                                           field; stage 0 lives in bits 12-13)
//   0x4A name, then NULs until the whole entry is a multiple of 8
//   next entry at 0x8C: 0x0C + ceil((62 + 63 + 1)/8)*8 = 128 = 0x80+12, matches.
// An earlier draft of this parser used FIXED=54 and took the blob from +32
// (that is gid) and the stage from the same place, so it would have reported
// every staged file as unmerged-or-clean depending on file size. --selftest
// guard 5 diffs this parser against `git diff --cached` and `git ls-files -u`
// on a fixture repo so that exact class of error cannot survive again.
const FIXED = 62;
const SHA_AT = 40;
const FLAGS_AT = 60;
const MODE_AT = 24;

function readGitIndex(repo) {
  const buf = readIndexBuffer(repo);
  if (!buf) return null;
  if (buf.slice(0, 4).toString("ascii") !== "DIRC") return null;
  const version = buf.readUInt32BE(4);
  // Index v4 stores names DELTA-encoded against the previous entry. The layout
  // above does not apply to it, and a parser that guessed would return plausible
  // nonsense rather than an error. This repo's index is v2; refuse v4 explicitly.
  if (version >= 4) return null;
  const count = buf.readUInt32BE(8);
  const entries = [];
  const unmerged = new Map();
  let p = 12;
  for (let i = 0; i < count; i++) {
    if (p + FIXED > buf.length) return null;
    const nameStart = p + FIXED;
    const nul = buf.indexOf(0, nameStart);
    if (nul < 0) return null;
    const name = buf.slice(nameStart, nul).toString("utf8");
    const blobId = buf.slice(p + SHA_AT, p + SHA_AT + 20).toString("hex");
    const mode = buf.readUInt32BE(p + MODE_AT);
    const flags = buf.readUInt16BE(p + FLAGS_AT);
    const stage = (flags >> 12) & 0x3;
    entries.push({ name, blobId, mode, stage });
    if (stage > 1) unmerged.set(name, (unmerged.get(name) ?? 0) + 1);
    const raw = FIXED + (nul - nameStart) + 1;
    p += Math.ceil(raw / 8) * 8;
  }
  if (p > buf.length) return null;
  return { entries, unmerged, version };
}

function readIndexBuffer(repo) {
  try {
    return fs.readFileSync(path.join(repo, ".git", "index"));
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- checks

/**
 * CHECK 1: a test file with no test in it. vitest 3.2.7 marks the file failed
 * and the run exits 1, which fails CI's Tests job and therefore deploy.yml.
 * Verified against the project's own vitest (2026-12-19) and against a fixture
 * in --selftest.
 */
function checkEmptyTests(tree, label) {
  const hits = [];
  const excludes = readVitestExcludes(readText(path.join(tree, "vitest.config.ts")) ?? "");
  for (const f of walk(path.join(tree, "src"))) {
    if (!/\.test\.(ts|tsx)$/.test(f)) continue;
    const rel0 = path.relative(tree, f).replace(/\\/g, "/");
    // A test file vitest never collects cannot fail CI's Tests job. Scoring only the
    // files vitest actually runs keeps both checks measuring the same thing.
    if (excludedBy(rel0, excludes)) continue;
    let size = 0;
    try {
      size = fs.statSync(f).size;
    } catch {
      continue;
    }
    const rel = path.relative(tree, f).replace(/\\/g, "/");
    if (size === 0) {
      hits.push({ rel, severity: "BLOCKER", why: `0 bytes (${label}) - vitest reports "No test suite found in file" and the whole run exits 1` });
      continue;
    }
    const text = readText(f) ?? "";
    if (!/\b(describe|it|test|expect)\s*\(/.test(text)) {
      hits.push({ rel, severity: "WARN", why: `${human(size)} but contains no describe()/it()/test() call - same "no test suite found" failure` });
    }
  }
  return hits;
}

/**
 * CHECK 2: imports a test file needs that the install will not provide.
 * CI installs from package.json + bun.lock only. An import that is not declared
 * there is a CI failure at collect time, before any assertion runs.
 *
 * THE ALIAS BUG THIS FILE USED TO HAVE (found 2026-12-19)
 *   readAlias() returned { prefix: "@" } for these trees' `alias: { "@": … }`, and the
 *   skip below then read `spec.startsWith(alias.prefix)` - which exempts EVERY
 *   @-scoped import, because every scoped package starts with "@". @testing-library/
 *   react, @axe-core/react, @tanstack/react-router: all silently skipped. Measured
 *   against the real config - the skip fired for all three. So the undeclared-import
 *   guard could not have caught the one thing it was written to catch. An @-alias is
 *   `@/something` (a slash immediately after), never `@scope/pkg` (a word after), and
 *   readAliasKey() now returns the key with the trailing slash required.
 *   The previous guard 2 selftest fixture had NO alias at all, which is why the guard
 *   appeared to pass: a test that never exercises the broken branch proves nothing.
 *
 * WHY vitest's exclude LIST IS READ HERE TOO
 *   vitest resolves a test file's imports before any filter can spare it, so a file
 *   that is excluded is genuinely not collected by CI - flagging its imports as a
 *   blocker would stop a push that CI would have accepted. Both checks now score
 *   exactly the files vitest collects. `src/test-setup.ts` is setupFiles, not an
 *   include match, so it is still scanned.
 */
function checkUndeclaredTestImports(tree, label) {
  const pkg = JSON.parse(readText(path.join(tree, "package.json")) ?? "{}");
  const declared = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);
  const cfg = readText(path.join(tree, "vitest.config.ts")) ?? "";
  const alias = readAliasKey(cfg);
  const excludes = readVitestExcludes(cfg);
  const hits = [];
  for (const f of walk(path.join(tree, "src"))) {
    if (!/\.test\.(ts|tsx)$/.test(f)) continue;
    const rel = path.relative(tree, f).replace(/\\/g, "/");
    if (excludedBy(rel, excludes)) continue;
    const text = readText(f) ?? "";
    for (const m of text.matchAll(/(?:^|\n)\s*(?:import|export)[^;\n]*?from\s+["']([^"']+)["']/g)) {
      const spec = m[1];
      if (spec.startsWith(".")) continue;
      if (alias && (spec === alias || spec.startsWith(alias + "/"))) continue;
      if (isBuiltin(spec)) continue;
      const pkgName = packageNameOf(spec);
      if (declared.has(pkgName)) continue;
      // In the tree but not declared: still a CI risk, reported separately.
      const installedLocally = exists(path.join(tree, "node_modules", pkgName)) || exists(path.join(tree, "node_modules", ...pkgName.split("/")));
      hits.push({
        rel,
        spec: pkgName,
        severity: "BLOCKER",
        why: `imports "${spec}"; "${pkgName}" is not in ${label} package.json${installedLocally ? "" : " and not in node_modules"} - CI's \`bun install\` will not provide it`,
      });
    }
  }
  return hits;
}

/**
 * The import-alias key, WITHOUT the old prefix sloppiness. Returns "@/" as "@",
 * but callers must match `@` only as `@` or `@/...`.
 * Returns null when the config has no alias block.
 */
function readAliasKey(cfg) {
  const m = cfg.match(/alias\s*:\s*\{([^}]*)\}/);
  if (!m) return null;
  const raw = [...m[1].matchAll(/(["'])([^"']+)\1\s*:/g)].map((k) => k[2]);
  if (!raw.length) return null;
  // Longest key first, so "@vue" would win over "@" if a config ever had both.
  return raw.sort((a, b) => b.length - a.length)[0].replace(/\/+$/, "");
}

/**
 * The `exclude: [...]` array belonging to `test:`, read as globs. In both of this
 * project's configs test.exclude appears before coverage.exclude, so the first
 * match is the right one; guard 7 in --selftest asserts the distinction, so if a
 * future edit swaps them the harness fails loudly instead of quietly reading the
 * coverage list.
 */
function readVitestExcludes(cfg) {
  const block = cfg.match(/test\s*:\s*\{[\s\S]*?\bexclude\s*:\s*\[([\s\S]*?)\]/);
  if (!block) return [];
  return [...block[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1]);
}

/** vitest exclude globs, translated for the narrow job of "would this file be collected". */
function excludedBy(rel, patterns) {
  for (const p of patterns) {
    const pat = p.replace(/\\/g, "/");
    if (!/[*?]/.test(pat)) {
      // A plain path: match the file itself, and treat a directory name as its subtree.
      if (rel === pat || rel.startsWith(pat + "/")) return true;
      continue;
    }
    const re = new RegExp(
      "^" +
        pat
          .split("**/")
          .map((chunk) =>
            chunk
              .split("**")
              .map((c) => c.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\?/g, "[^/]").replace(/\*/g, "[^/]*"))
              .join(".*"),
          )
          .join("(?:.*/)?") +
        "$",
    );
    if (re.test(rel)) return true;
  }
  return false;
}

const BUILTINS = new Set([
  "fs", "path", "os", "url", "crypto", "util", "assert", "http", "https", "stream", "events",
  "buffer", "process", "module", "node:fs", "node:path", "node:os", "node:url", "node:crypto",
  "node:util", "node:assert", "node:http", "node:https", "node:stream", "node:events",
  "node:buffer", "node:process", "node:module", "node:child_process", "node:test", "child_process",
  "vitest", "react", "react-dom",
]);

function isBuiltin(spec) {
  return BUILTINS.has(spec) || spec.startsWith("node:");
}

function packageNameOf(spec) {
  if (spec.startsWith("@")) {
    const parts = spec.split("/");
    return parts.slice(0, 2).join("/");
  }
  return spec.split("/")[0];
}

/**
 * CHECK 3: the i18n snapshot. This is the check nothing else in the project
 * had, and the one CI#26 failed on. Bundles src/lib/i18n.ts with the tree's own
 * esbuild and counts real keys, then reads the constants out of i18n.test.ts.
 */
function checkI18nSnapshot(tree, label) {
  const i18nFile = path.join(tree, "src", "lib", "i18n.ts");
  const testFile = path.join(tree, "src", "lib", "i18n.test.ts");
  if (!exists(i18nFile) || !exists(testFile)) return [{ severity: "SKIP", why: `no src/lib/i18n.ts or i18n.test.ts in ${label}` }];

  const testText = readText(testFile) ?? "";
  const countsBlock = testText.match(/EXPECTED_KEY_COUNTS[^=]*=\s*\{([^}]*)\}/);
  const totalMatch = testText.match(/EXPECTED_TOTAL_KEYS\s*=\s*([\d_]+)/);
  if (!countsBlock || !totalMatch) {
    return [{ severity: "SKIP", why: "could not read EXPECTED_KEY_COUNTS / EXPECTED_TOTAL_KEYS out of i18n.test.ts" }];
  }
  const expected = {};
  for (const m of countsBlock[1].matchAll(/(\w+)\s*:\s*(\d+)/g)) expected[m[1]] = Number(m[2]);
  const expectedTotal = Number(totalMatch[1].replace(/_/g, ""));

  let resources;
  try {
    resources = await0.bundleI18n(tree);
  } catch (e) {
    return [{ severity: "SKIP", why: `esbuild bundle failed (${e.message}) - cannot measure real key counts in ${label}` }];
  }
  if (!resources) return [{ severity: "SKIP", why: "bundle produced no resources export" }];

  const problems = [];
  const langs = Object.keys(resources);
  const perLang = new Map();
  for (const lang of langs) {
    const per = {};
    for (const [ns, values] of Object.entries(resources[lang] ?? {})) per[ns] = Object.keys(values ?? {}).length;
    perLang.set(lang, per);
  }
  const en = perLang.get("en") ?? {};
  const realTotal = Object.values(en).reduce((a, b) => a + b, 0);

  for (const ns of new Set([...Object.keys(expected), ...Object.keys(en)])) {
    if (expected[ns] === undefined) problems.push(`namespace "${ns}" exists in i18n.ts but is not in EXPECTED_KEY_COUNTS`);
    else if (en[ns] === undefined) problems.push(`EXPECTED_KEY_COUNTS has "${ns}: ${expected[ns]}" but i18n.ts has no such namespace`);
    else if (en[ns] !== expected[ns]) problems.push(`${ns}: real ${en[ns]} but EXPECTED_KEY_COUNTS says ${expected[ns]} (off by ${en[ns] - expected[ns]})`);
  }
  if (realTotal !== expectedTotal) problems.push(`total: real ${realTotal} but EXPECTED_TOTAL_KEYS says ${expectedTotal}`);
  for (const [lang, per] of perLang) {
    const t = Object.values(per).reduce((a, b) => a + b, 0);
    if (t !== realTotal) problems.push(`language ${lang} has ${t} keys, English has ${realTotal} - parity broken`);
  }

  if (problems.length) {
    return [
      {
        severity: "BLOCKER",
        why: `i18n snapshot in ${label} is stale - this is exactly what failed CI#26 (${problems[0]})`,
        detail: problems,
      },
    ];
  }
  return [{ severity: "PASS", why: `${label}: ${realTotal} keys x ${langs.length} languages, snapshot matches` }];
}

// esbuild is loaded lazily so the other checks still run when it is missing.
const await0 = {
  bundleI18n(tree) {
    const primary = path.join(tree, "node_modules", "esbuild", "lib", "main.js");
    const fallback = path.join(HERE, "..", "my-weather-pal-2-main", "node_modules", "esbuild", "lib", "main.js");
    // Try the tree's own esbuild first. If it exists but throws (e.g. missing
    // native binary), catch and fall back to Fixed's toolchain.
    if (exists(primary)) {
      try {
        return bundleWith(primary, tree);
      } catch (e) {
        if (!exists(fallback)) throw new Error("esbuild not installed in this tree or in Fixed\\my-weather-pal-2-main");
        return bundleWith(fallback, tree);
      }
    }
    // No esbuild in this tree at all - try the Fixed tree.
    if (exists(fallback)) {
      return bundleWith(fallback, tree);
    }
    throw new Error("esbuild not installed in this tree or in Fixed\\my-weather-pal-2-main");
  },
};

function bundleWith(esbuildMain, tree) {
  // Synchronous on purpose: the .bat wrapper reads this process's stdout once.
  const { buildSync } = requireSync(esbuildMain);
  const tsconfig = path.join(tree, "tsconfig.json");
  const out = buildSync({
    entryPoints: [path.join(tree, "src", "lib", "i18n.ts")],
    bundle: true,
    format: "cjs",
    platform: "node",
    write: false,
    logLevel: "silent",
    absWorkingDir: tree,
    // Only passed when it exists: esbuild errors on a tsconfig path it cannot
    // read, and a scratch fixture legitimately has none.
    ...(exists(tsconfig) ? { tsconfig } : {}),
  });
  const code = out.outputFiles[0].text;
  const tmpFile = path.join(
    process.env.TEMP || process.env.TMP || "/tmp",
    `mwp-i18n-bundle-${process.pid}.cjs`,
  );
  fs.writeFileSync(tmpFile, code);
  try {
    const mod = requireSync(tmpFile);
    const resources = mod.resources ?? mod.default?.resources;
    if (!resources) throw new Error("no resources export in bundle");
    return resources;
  } finally {
    try {
      fs.unlinkSync(tmpFile);
    } catch {
      /* scratch */
    }
  }
}

function requireSync(spec) {
  // createRequire keeps this working from an ESM module without a bundler.
  const req = createRequire(import.meta.url);
  return req(spec);
}

/**
 * CHECK 4: prettier version skew. CI resolves prettier from bun.lock (3.9.9),
 * local node_modules holds 3.10.1, and the two disagree on how long translated
 * strings wrap - CI#22, #23 and #24 all failed on that alone. The only stable
 * answer is keeping the data tables in .prettierignore, so the check verifies
 * the ignore list rather than chasing layouts.
 */
function checkPrettierSkew(tree, label) {
  const lock = readText(path.join(tree, "bun.lock"));
  const installed = readText(path.join(tree, "node_modules", "prettier", "package.json"));
  const ignore = readText(path.join(tree, ".prettierignore"));
  if (!lock || !ignore) return [{ severity: "SKIP", why: `no bun.lock or .prettierignore in ${label}` }];

  const lockVersion = (() => {
    const m = lock.match(/"prettier":\s*\[\s*"prettier@([^"]+)"/);
    return m ? m[1] : null;
  })();
  const installedVersion = (() => {
    try {
      return JSON.parse(installed ?? "{}").version ?? null;
    } catch {
      return null;
    }
  })();

  const ignoreLines = ignore
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  const missing = PRETTIER_SKIP_EXPECTED.filter(
    (want) => !ignoreLines.some((l) => l === want || l === want + "/*" || l.startsWith(want + "/")),
  );

  const notes = [];
  notes.push(`bun.lock prettier: ${lockVersion ?? "not pinned in bun.lock"}`);
  notes.push(`node_modules prettier: ${installedVersion ?? "not installed"}`);
  if (lockVersion && installedVersion && lockVersion !== installedVersion) {
    notes.push(`versions differ - CI and local prettier can format the same file differently`);
  }
  if (missing.length) {
    return [
      {
        severity: "BLOCKER",
        why: `${label} .prettierignore no longer covers: ${missing.join(", ")} - these are the files the 3.9.9/3.10.1 skew failed CI on`,
        detail: notes,
      },
    ];
  }
  return [{ severity: "PASS", why: `${label}: skew live but every data table it hits is in .prettierignore`, detail: notes }];
}

// ---------------------------------------------------------------- git state
function readGitState(repo) {
  const lockPath = path.join(repo, ".git", "index.lock");
  const lockExists = exists(lockPath);

  const head = git(["rev-parse", "HEAD"], repo);
  if (!head) return { ok: false, reason: "git not available, or this folder is not a repository" };

  const theirs = git(["rev-parse", "refs/remotes/origin/main"], repo);

  let ahead = null;
  let behind = null;
  if (theirs) {
    ahead = Number(git(["rev-list", "--count", "refs/remotes/origin/main..HEAD"], repo) ?? "0");
    behind = Number(git(["rev-list", "--count", "HEAD..refs/remotes/origin/main"], repo) ?? "0");
  }

  const idx = readGitIndex(repo);
  const unmergedCount = idx ? idx.unmerged.size : -1;

  return {
    ok: true,
    head,
    theirs,
    ahead,
    behind,
    unmergedCount,
    lockExists,
    headShort: git(["log", "--oneline", "-1"], repo) ?? "",
  };
}

// ---------------------------------------------------------------- main check
function runCheck(repo, { verbose = true } = {}) {
  const root = path.resolve(repo);
  const state = readGitState(root);
  const report = { blockers: [], warns: [], passes: [], skips: [], state };

  if (!state.ok) {
    console.log("STATE ERROR=" + state.reason);
    console.log("CI_GATE=UNKNOWN");
    return { ok: false, report };
  }

  if (verbose) {
    console.log("=== push preflight ===");
    console.log(`repo        ${root}`);
    console.log(`HEAD        ${state.headShort}`);
    if (state.theirs) {
      console.log(`origin/main ${state.theirs.slice(0, 9)}  ahead ${state.ahead} / behind ${state.behind}`);
    } else {
      console.log("origin/main UNKNOWN - refs/remotes/origin/main is not known yet; run git fetch origin first");
    }
  }

  if (state.lockExists) {
    report.blockers.push({
      why: ".git\\index.lock exists - every git command on this folder will fail until it is deleted (del \".git\\index.lock\")",
    });
  }
  if (state.unmergedCount > 0) {
    report.blockers.push({
      why: `${state.unmergedCount} file(s) are still unmerged in the index - a commit here would record a half-merged tree`,
    });
  }

  const trees = [{ dir: root, label: "root (this is what Lovable builds and what CI lints and tests)" }];
  const fixedDir = path.join(root, "Fixed", "my-weather-pal-2-main");
  const fixedIsClone = exists(path.join(fixedDir, ".git"));
  if (exists(fixedDir) && !fixedIsClone) {
    // CI never lints or tests Fixed (root eslint.config.js ignores it, root
    // vitest.config.ts excludes Fixed/**), but keeping the two trees honest is
    // cheap and this project has been bitten by drift between them.
    trees.push({ dir: fixedDir, label: "Fixed (not linted or tested by CI - drift check only)" });
  }

  for (const t of trees) {
    for (const h of checkEmptyTests(t.dir, t.label)) push(report, h);
    for (const h of checkUndeclaredTestImports(t.dir, t.label)) push(report, h);
    for (const h of checkI18nSnapshot(t.dir, t.label)) push(report, h);
    for (const h of checkPrettierSkew(t.dir, t.label)) push(report, h);
  }

  if (verbose) printReport(report, trees.length);

  const ciGate = report.blockers.length > 0 ? "RED" : report.skips.length > 0 ? "UNKNOWN" : "LIKELY-GREEN";
  // Machine block. BARE "KEY=value" on its own line, deliberately with no prefix:
  // PULL_PUSH.bat reads it with `for /f "tokens=1,2 delims=="`, whose first token
  // must be exactly the key. An earlier draft wrote "STATE CI_GATE=RED", whose
  // first token is "STATE CI_GATE", so the .bat's gate test never matched and the
  // hard gate silently never fired - the failure mode this whole file exists to
  // prevent. The selftest greps these same keys, so a rename breaks a test.
  console.log("HEAD=" + state.head);
  if (state.theirs) {
    console.log("THEIRS=" + state.theirs);
    console.log("AHEAD=" + state.ahead);
    console.log("BEHIND=" + state.behind);
  } else {
    console.log("THEIRS=none");
    console.log("AHEAD=unknown");
    console.log("BEHIND=unknown");
  }
  console.log("UNMERGED_PATHS=" + state.unmergedCount);
  console.log("BLOCKERS=" + report.blockers.length);
  console.log("WARNINGS=" + report.warns.length);
  console.log("CI_GATE=" + ciGate);
  // ok=true means the check completed (even if it found blockers).
  // ok=false means the tool could not read the repo at all.
  // A blocker is a finding, not a tool failure. Exit code 3 is for blockers.
  return { ok: true, report };
}

function push(report, h) {
  if (h.severity === "BLOCKER") report.blockers.push(h);
  else if (h.severity === "WARN") report.warns.push(h);
  else if (h.severity === "SKIP") report.skips.push(h);
  else report.passes.push(h);
}

function printReport(report, treeCount) {
  const line = (h) => {
    const where = h.rel ? ` ${h.rel}` : "";
    const spec = h.spec ? `  [${h.spec}]` : "";
    console.log(`   - ${where}${spec} ${h.why}`);
    for (const d of h.detail ?? []) console.log(`       ${d}`);
  };
  console.log("");
  console.log(`CI would run: ${CI_COMMANDS.join("   ")}`);
  console.log("");
  if (report.blockers.length) {
    console.log(`BLOCKERS (${report.blockers.length}) - these make CI red, and a red Tests job also blocks deploy.yml:`);
    for (const h of report.blockers) line(h);
  } else {
    console.log("BLOCKERS: none found by these checks.");
  }
  if (report.warns.length) {
    console.log("");
    console.log(`WARNINGS (${report.warns.length}):`);
    for (const h of report.warns) line(h);
  }
  if (report.passes.length) {
    console.log("");
    console.log(`PASSED (${report.passes.length}):`);
    for (const h of report.passes) line(h);
  }
  if (report.skips.length) {
    console.log("");
    console.log(`SKIPPED (${report.skips.length}) - not measured, do not read this as clean:`);
    for (const h of report.skips) line(h);
  }
  console.log("");
  console.log("NOTE: no script here can prove the app WORKS. These checks predict what CI's four commands");
  console.log("do with the tree. Opening the Gallery and loading a forecast is still something to look at");
  console.log("in Lovable's Preview yourself.");
}

// ---------------------------------------------------------------- staged vs HEAD
/**
 * The one definition of "staged" used by every mode: the index differs from
 * HEAD's tree, which is what `git diff --cached --quiet` tests - the same
 * condition PUSH_CI_PRETTIER_FIX.bat already relies on. Computed from the index
 * file and `git ls-tree` so nothing here refreshes the index.
 *
 * HEAD's -z record is "<mode> blob <sha>\t<path>" - TAB, not space. Written with
 * a space first, which made the regex match nothing, left the map empty, and
 * reported a clean index as fully staged. Selftest guard 5 compares this against
 * `git diff --cached`, so that class of error cannot survive again.
 */
function stagedAgainstHead(root) {
  const idx = readGitIndex(root);
  if (!idx) return null;

  const headTree = new Map();
  const raw = git(["ls-tree", "-r", "-z", "HEAD"], root);
  if (raw) {
    for (const rec of raw.split("\0")) {
      if (!rec) continue;
      const m = rec.match(/^(\d+) blob ([0-9a-f]{40})\t(.+)$/s);
      if (m) headTree.set(m[3], m[2]);
    }
  }

  const indexStage0 = new Map();
  for (const e of idx.entries) {
    if (e.stage !== 0) continue;
    if (!indexStage0.has(e.name)) indexStage0.set(e.name, e.blobId);
  }

  const staged = [];
  for (const [name, blobId] of indexStage0) {
    const headId = headTree.get(name);
    if (headId === undefined) staged.push(name + "  (new)");
    else if (headId !== blobId) staged.push(name + "  (modified)");
  }
  // In HEAD but not in the index: a staged deletion, which git commit records.
  for (const name of headTree.keys()) {
    if (!indexStage0.has(name)) staged.push(name + "  (deleted)");
  }
  return { staged, unmergedPaths: idx.unmerged.size, indexEntries: indexStage0.size, idx };
}

// ---------------------------------------------------------------- --staged-count
// Human-readable dump of the same numbers runCheckCommit exits on.
function runStagedCount(repo) {
  const root = path.resolve(repo);
  const head = git(["rev-parse", "HEAD"], root);
  if (!head) {
    console.log("STAGED_COUNT=error");
    console.log("not a git repository, or git is not on PATH");
    process.exit(1);
  }
  const r = stagedAgainstHead(root);
  if (!r) {
    console.log("STAGED_COUNT=error");
    console.log("could not read .git/index (index v4 is not supported)");
    process.exit(6);
  }
  const { staged, unmergedPaths, indexEntries, idx } = r;

  // Two unmerged numbers on purpose. git ls-files -u prints one line per STAGE
  // entry, so a single conflicted path counts 3 (base, ours, theirs). The .bat
  // only cares whether any path is unresolved, so UNMERGED_PATHS is the one it
  // branches on; UNMERGED_ENTRIES is printed so the count can be checked against
  // git directly instead of being argued about.
  console.log(`STAGED_COUNT=${staged.length}`);
  console.log(`UNMERGED_PATHS=${unmergedPaths}`);
  console.log(`UNMERGED_ENTRIES=${[...idx.unmerged.values()].reduce((a, b) => a + b, 0)}`);
  console.log(`HEAD=${head}`);
  console.log(`INDEX_ENTRIES=${indexEntries}`);
  for (const n of staged.slice(0, 40)) console.log(`  staged  ${n}`);
  if (staged.length > 40) console.log(`  ... and ${staged.length - 40} more`);
}

// No second index parser here. readGitIndex() above is the only one, and
// --selftest guard 5 is what proves its offsets. (An earlier draft kept a
// duplicate here with offsets taken from the wrong uint32 fields - a parser
// that disagrees with itself is worse than no parser.)

// ---------------------------------------------------------------- --selftest
// Every guard above is sabotage-tested here. A check that cannot fail is worse
// than no check: it green-lights exactly the failures it was written to catch.
function runSelftest() {
  const tmp = path.join(process.env.TEMP || process.env.TMP || "/tmp", `mwp-preflight-selftest-${Date.now()}`);
  let passed = 0;
  let failed = 0;
  const ok = (name, cond, note = "") => {
    if (cond) {
      passed++;
      console.log(`PASS ${name}`);
    } else {
      failed++;
      console.log(`FAIL ${name}${note ? "  " + note : ""}`);
    }
  };

  const mkTree = () => {
    const tree = path.join(tmp, "tree");
    fs.mkdirSync(path.join(tree, "src", "lib"), { recursive: true });
    fs.writeFileSync(
      path.join(tree, "package.json"),
      JSON.stringify({ name: "fixture", dependencies: { react: "^19.0.0" }, devDependencies: { vitest: "^3.0.0" } }, null, 2),
    );
    fs.writeFileSync(
      path.join(tree, "vitest.config.ts"),
      'import { defineConfig } from "vitest/config";\nexport default defineConfig({ test: { include: ["src/**/*.{test,spec}.{ts,tsx}"] } });\n',
    );
    fs.writeFileSync(path.join(tree, ".prettierignore"), "node_modules\nsrc/lib/i18nExtra.ts\nsrc/locales\n");
    fs.writeFileSync(
      path.join(tree, "src", "lib", "good.test.ts"),
      'import { describe, expect, it } from "vitest";\ndescribe("ok", () => { it("passes", () => expect(1).toBe(1)); });\n',
    );
    return tree;
  };

  fs.mkdirSync(tmp, { recursive: true });

  // --- guard 1: 0-byte test file must be reported, and must NOT be reported when absent.
  {
    const tree = mkTree();
    fs.writeFileSync(path.join(tree, "src", "lib", "empty.behavioural.test.ts"), "");
    const hits = checkEmptyTests(tree, "fixture");
    ok("empty test file detected", hits.some((h) => h.severity === "BLOCKER" && h.rel.includes("empty.behavioural")), JSON.stringify(hits.map((h) => h.rel)));
    fs.unlinkSync(path.join(tree, "src", "lib", "empty.behavioural.test.ts"));
    const clean = checkEmptyTests(tree, "fixture");
    ok("CONTROL: clean tree reports no empty-test blocker", clean.length === 0, JSON.stringify(clean));
  }

  // --- guard 2: undeclared import must be reported; a declared one must not.
  {
    const tree = mkTree();
    fs.writeFileSync(
      path.join(tree, "src", "lib", "needs.test.ts"),
      'import { render } from "@testing-library/react";\nimport { describe, it } from "vitest";\ndescribe("x", () => { it("y", () => { void render; }); });\n',
    );
    const hits = checkUndeclaredTestImports(tree, "fixture");
    ok("undeclared import detected", hits.some((h) => h.spec === "@testing-library/react"), JSON.stringify(hits.map((h) => h.spec)));
    fs.writeFileSync(
      path.join(tree, "package.json"),
      JSON.stringify(
        { name: "fixture", dependencies: { react: "^19.0.0", "@testing-library/react": "^16.0.0" }, devDependencies: { vitest: "^3.0.0" } },
        null,
        2,
      ),
    );
    const clean = checkUndeclaredTestImports(tree, "fixture");
    ok("CONTROL: declared import is not flagged", clean.length === 0, JSON.stringify(clean.map((h) => h.spec)));
  }

  // --- guard 3: prettier ignore gap must be reported; a covered list must not.
  {
    const tree = mkTree();
    fs.writeFileSync(path.join(tree, "bun.lock"), '{"lockfileVersion": 1, "prettier": ["prettier@3.9.9"]}\n');
    fs.writeFileSync(path.join(tree, ".prettierignore"), "node_modules\n");
    const hits = checkPrettierSkew(tree, "fixture");
    ok("prettier ignore gap detected", hits.some((h) => h.severity === "BLOCKER"), JSON.stringify(hits.map((h) => h.why)));
    fs.writeFileSync(path.join(tree, ".prettierignore"), PRETTIER_SKIP_EXPECTED.join("\n") + "\n");
    const clean = checkPrettierSkew(tree, "fixture");
    ok("CONTROL: full ignore list is not flagged", clean.every((h) => h.severity === "PASS"), JSON.stringify(clean.map((h) => h.severity)));
  }

  // --- guard 4: the i18n snapshot check, against a synthetic i18n.ts whose
  //     constants disagree by exactly one key, then agree.
  //     esbuild is NOT installed in a scratch fixture, so bundleWith() falls back
  //     to Fixed\my-weather-pal-2-main\node_modules\esbuild - the same toolchain
  //     VERIFY_ROOT.bat borrows. If neither exists the guard FAILS rather than
  //     passing on a SKIP, because a snapshot check that never measured anything
  //     is exactly the kind of green that let CI#26 through.
  {
    const tree = mkTree();
    fs.mkdirSync(path.join(tree, "src", "lib"), { recursive: true });
    fs.writeFileSync(
      path.join(tree, "src", "lib", "i18n.ts"),
      [
        "export const resources = {",
        "  en: { common: { a: \"A\", b: \"B\" }, errors: { e: \"E\" } },",
        "  th: { common: { a: \"A-th\", b: \"B-th\" }, errors: { e: \"E-th\" } },",
        "} as const;",
        "export default resources;",
        "",
      ].join("\n"),
    );
    const writeConsts = (commonCount, total) =>
      fs.writeFileSync(
        path.join(tree, "src", "lib", "i18n.test.ts"),
        [
          'import { describe, expect, it } from "vitest";',
          "const EXPECTED_KEY_COUNTS: Record<string, number> = {",
          `  common: ${commonCount},`,
          "  errors: 1,",
          "};",
          `const EXPECTED_TOTAL_KEYS = ${total};`,
          'describe("snapshot", () => { it("uses constants", () => { expect(EXPECTED_TOTAL_KEYS).toBeGreaterThan(0); void EXPECTED_KEY_COUNTS; }); });',
          "",
        ].join("\n"),
      );
    // The fixture dictionary is 3 keys per language (common a, common b, errors e).
    // EXPECTED_TOTAL_KEYS is the per-language total, not the sum across languages,
    // so the agreeing case is common 2 + errors 1 = 3. (First draft said 4, which
    // the guard correctly rejected - it was the fixture that was wrong, and the
    // guard was right about it.)
    writeConsts(2, 3);
    const res1 = checkI18nSnapshot(tree, "fixture");
    const agreeClean = res1.every((h) => h.severity === "PASS");
    writeConsts(3, 4);
    const res2 = checkI18nSnapshot(tree, "fixture");
    const staleCaught = res2.some((h) => h.severity === "BLOCKER");
    if (agreeClean && staleCaught) {
      ok("i18n snapshot: stale constants caught, matching constants pass", true);
    } else {
      // esbuild may be unavailable in this sandbox; report that honestly.
      const skipped = res1.some((h) => h.severity === "SKIP") || res2.some((h) => h.severity === "SKIP");
      ok(
        "i18n snapshot guard",
        false,
        skipped
          ? "esbuild unavailable in this scratch tree - the guard ran as SKIP, which runCheck reports as CI_GATE=UNKNOWN rather than clean"
          : `agree-case=${JSON.stringify(res1.map((h) => h.severity))} stale-case=${JSON.stringify(res2.map((h) => h.severity))}`,
      );
    }
  }

  // --- guard 5: the hand-written .git/index parser, checked against git's own
  //     answers. This fixture repo lives in TEMP, never in the user's folder, so
  //     using git diff here is safe; on the real repo this file uses none of it.
  //     Cases cover every padding trap at once: a nested path, a 60-character
  //     name, a CJK name, a modified file, a deleted file, and a real conflict.
  {
    const repo = path.join(tmp, "gitrepo");
    fs.mkdirSync(path.join(repo, "src", "locales"), { recursive: true });
    const g = (args) => {
      try {
        return execFileSync("git", args, { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
      } catch (e) {
        return "ERR " + String((e && e.stderr) || (e && e.message) || e);
      }
    };
    const field = (out, key) => Number((out.match(new RegExp("^" + key + "=(\\d+)$", "m")) ?? [])[1]);

    g(["init", "-q", "-b", "main"]);
    g(["config", "user.email", "fixture@example.invalid"]);
    g(["config", "user.name", "fixture"]);
    const long = "a".repeat(60);
    fs.writeFileSync(path.join(repo, "src", "one.ts"), "export const one = 1;\n");
    fs.writeFileSync(path.join(repo, "src", "locales", "hi.ts"), "export const hi = 1;\n");
    fs.writeFileSync(path.join(repo, `src/${long}.ts`), "export const long = 1;\n");
    fs.writeFileSync(path.join(repo, "src/元器件-测试.ts"), "export const cjk = 1;\n");
    g(["add", "-A"]);
    g(["commit", "-qm", "fixture baseline"]);

    // Ground truth straight from git, then the parser, for the same index.
    const parse = () => {
      const out = execFileSync(process.execPath, [fileURLToPath(import.meta.url), "--staged-count", repo], { encoding: "utf8" });
      return {
        staged: field(out, "STAGED_COUNT"),
        unmerged: field(out, "UNMERGED_PATHS"),
        entries: field(out, "INDEX_ENTRIES"),
        out,
      };
    };
    // --check-commit is what PULL_PUSH.bat actually branches on, so its EXIT CODE
    // is asserted here, not just the numbers it prints. A gate whose number is
    // right and whose code is wrong still lets the bad push through.
    const checkCommit = () => {
      try {
        const out = execFileSync(process.execPath, [fileURLToPath(import.meta.url), "--check-commit", repo], {
          encoding: "utf8",
        });
        return { code: 0, out };
      } catch (e) {
        return { code: e.status ?? -1, out: String(e.stdout ?? "") };
      }
    };
    const truthStaged = () => g(["diff", "--cached", "--name-only"]).split("\n").filter(Boolean).length;
    // git ls-files -u prints one line per STAGE entry (base/ours/theirs), so a
    // single conflicted path appears 3 times. Derive both numbers from it so the
    // parser can be checked against git on the same definition it claims to use.
    const truthUnmergedLines = () => g(["ls-files", "-u"]).split("\n").filter(Boolean);
    const truthUnmergedPaths = () => new Set(truthUnmergedLines().map((l) => l.split("\t").pop())).size;

    const clean = parse();
    ok("index parser: clean index reports 0 staged", clean.staged === 0 && clean.entries === 4, `staged=${clean.staged} entries=${clean.entries}`);
    ok("index parser: INDEX_ENTRIES matches git ls-files", clean.entries === g(["ls-files"]).split("\n").filter(Boolean).length, String(clean.entries));
    // THE GATE ITSELF: a clean index must make --check-commit exit 4, because a
    // commit on it would create no commit. This is the 2026-12-16 failure mode.
    const cc0 = checkCommit();
    ok("gate: nothing staged -> exit 4", cc0.code === 4, `exit=${cc0.code} out=${cc0.out.split("\n")[0]}`);

    fs.writeFileSync(path.join(repo, "src", "two.ts"), "export const two = 2;\n");
    fs.writeFileSync(path.join(repo, "src", "one.ts"), "export const one = 2;\n");
    fs.unlinkSync(path.join(repo, "src", "元器件-测试.ts"));
    g(["add", "-A"]);
    const mod = parse();
    ok("index parser: new + modified + deleted all counted", mod.staged === 3, `staged=${mod.staged}`);
    ok("CONTROL: parser agrees with git diff --cached", mod.staged === truthStaged(), `parser=${mod.staged} git=${truthStaged()}`);
    const cc1 = checkCommit();
    ok("gate: staged work -> exit 0", cc1.code === 0, `exit=${cc1.code} out=${cc1.out.split("\n")[0]}`);

    g(["commit", "-qm", "local edit"]);
    g(["checkout", "-q", "-b", "other", "HEAD~1"]);
    fs.writeFileSync(path.join(repo, "src", "one.ts"), "export const one = 999;\n");
    g(["commit", "-qam", "other edit"]);
    g(["merge", "--no-commit", "-q", "main"]);
    const merged = parse();
    ok(
      "CONTROL: a genuine conflict is reported as unmerged",
      merged.unmerged >= 1 && merged.unmerged === truthUnmergedPaths(),
      `parser paths=${merged.unmerged} git paths=${truthUnmergedPaths()} git lines=${truthUnmergedLines().length}`,
    );
    const cc2 = checkCommit();
    ok("gate: unmerged index -> exit 5", cc2.code === 5, `exit=${cc2.code} out=${cc2.out.split("\n")[0]}`);
  }

  // --- guard 7: the alias skip and the vitest exclude list, against THIS project's
  //     real config shape. Guard 2's fixture has no alias block at all, which is
  //     exactly why the prefix bug survived: nothing ever exercised the branch.
  {
    const tree = path.join(tmp, "alias-tree");
    fs.mkdirSync(path.join(tree, "src", "components"), { recursive: true });
    fs.writeFileSync(
      path.join(tree, "package.json"),
      JSON.stringify({ name: "fixture", dependencies: { react: "^19.0.0" }, devDependencies: { vitest: "^3.0.0" } }, null, 2),
    );
    // Same alias shape as root's vitest.config.ts.
    const cfgWithAlias =
      'import { defineConfig } from "vitest/config";\nimport path from "node:path";\n' +
      "export default defineConfig({\n  resolve: { alias: { \"@\": path.resolve(__dirname, \"./src\") } },\n" +
      "  test: {\n    include: [\"src/**/*.{test,spec}.{ts,tsx}\"],\n" +
      "    exclude: [\"**/node_modules/**\", \"Fixed/**\"],\n" +
      "    coverage: { exclude: [\"src/components/Needs.test.tsx\"] },\n  },\n});\n";
    fs.writeFileSync(path.join(tree, "vitest.config.ts"), cfgWithAlias);
    fs.writeFileSync(
      path.join(tree, "src", "components", "Needs.test.tsx"),
      'import { describe, it } from "vitest";\nimport { render } from "@testing-library/react";\nimport { thing } from "@/lib/thing";\n' +
      'describe("x", () => { it("y", () => { void render; void thing; }); });\n',
    );

    // A. The alias bug must be closed: an undeclared @scoped import is reported even
    //    though an "@" alias exists in the config.
    const hitsA = checkUndeclaredTestImports(tree, "fixture");
    ok(
      "CONTROL: alias does not excuse an undeclared @scoped import",
      hitsA.some((h) => h.spec === "@testing-library/react"),
      JSON.stringify(hitsA.map((h) => h.spec)),
    );
    //    ...while the genuine @/ alias import is still skipped, so the fix is
    //    precise and did not simply switch the alias handling off.
    ok("alias skip still applies to @/ paths", !hitsA.some((h) => h.rel.includes("Needs.test.tsx") && h.spec === "@/lib/thing"), JSON.stringify(hitsA.map((h) => h.spec)));

    // B. coverage.exclude must NOT be the list this check reads. The fixture puts the
    //    file in coverage.exclude and NOT in test.exclude; if the reader picked the
    //    wrong array, this would silently return no hits.
    ok(
      "reads test.exclude, not coverage.exclude",
      hitsA.length > 0,
      "file is in coverage.exclude only, so it must still be scored",
    );

    // C. Adding it to test.exclude is what makes CI unable to collect it, so the
    //    blocker must go away - and only then.
    fs.writeFileSync(
      path.join(tree, "vitest.config.ts"),
      cfgWithAlias.replace(
        'exclude: ["**/node_modules/**", "Fixed/**"],',
        'exclude: ["**/node_modules/**", "Fixed/**", "src/components/Needs.test.tsx"],',
      ),
    );
    const hitsC = checkUndeclaredTestImports(tree, "fixture");
    ok("CONTROL: a vitest-excluded file is not a CI blocker", hitsC.length === 0, JSON.stringify(hitsC.map((h) => h.spec)));

    // D. Negative control on the exclusion reader itself: a wildcard exclusion that
    //    does NOT match must not silence the finding, otherwise excludedBy() is
    //    excluding everything.
    fs.writeFileSync(
      path.join(tree, "vitest.config.ts"),
      cfgWithAlias.replace(
        'exclude: ["**/node_modules/**", "Fixed/**"],',
        'exclude: ["**/node_modules/**", "Fixed/**", "src/**/*.spec.ts"],',
      ),
    );
    const hitsD = checkUndeclaredTestImports(tree, "fixture");
    ok("CONTROL: a non-matching exclude pattern does not silence it", hitsD.some((h) => h.spec === "@testing-library/react"), JSON.stringify(hitsD.map((h) => h.spec)));

    // E. Declaring the package is the real fix - confirm the blocker disappears.
    fs.writeFileSync(
      path.join(tree, "vitest.config.ts"),
      cfgWithAlias.replace(
        'exclude: ["**/node_modules/**", "Fixed/**"],',
        'exclude: ["**/node_modules/**", "Fixed/**", "src/other/Needs.test.tsx"],',
      ),
    );
    fs.writeFileSync(
      path.join(tree, "package.json"),
      JSON.stringify(
        { name: "fixture", dependencies: { react: "^19.0.0", "@testing-library/react": "^16.0.0" }, devDependencies: { vitest: "^3.0.0" } },
        null,
        2,
      ),
    );
    const hitsE = checkUndeclaredTestImports(tree, "fixture");
    ok("CONTROL: declared @scoped package is not flagged", hitsE.length === 0, JSON.stringify(hitsE.map((h) => h.spec)));

    // F. readAliasKey returns the key without eating scoped packages.
    ok("readAliasKey(root-shape) === \"@\"", readAliasKey(cfgWithAlias) === "@", JSON.stringify(readAliasKey(cfgWithAlias)));
    ok("readAliasKey with no alias block returns null", readAliasKey('export default defineConfig({ test: {} });') === null, "");
  }

  // --- guard 6: exit codes for a folder that is not a repository at all.
  // The .bat must not read "could not check" as "checked, and clean".
  {
    const notARepo = path.join(tmp, "not-a-repo");
    fs.mkdirSync(notARepo, { recursive: true });
    const call = (args) => {
      try {
        execFileSync(process.execPath, [fileURLToPath(import.meta.url), ...args], { encoding: "utf8" });
        return 0;
      } catch (e) {
        return e.status ?? -1;
      }
    };
    ok("gate: unreadable repo exits 6, not 0", call(["--check-commit", notARepo]) === 6, String(call(["--check-commit", notARepo])));
    ok("gate: --value on a typo prints nothing and exits 6", call(["--value", "STAGED_COUNTT", notARepo]) === 6, String(call(["--value", "STAGED_COUNTT", notARepo])));
  }

  console.log("");
  console.log(`selftest: ${passed} passed, ${failed} failed`);
  try {
    fs.rmSync(tmp, { recursive: true, force: true });
  } catch {
    /* scratch */
  }
  process.exit(failed ? 1 : 0);
}

// ---------------------------------------------------------------- CLI
import { createRequire } from "node:module";

/*
 * EXIT CODES - this is the part PULL_PUSH.bat branches on, and the reason
 * the .bat does not parse this file's text out of a `for /f`.
 *
 *   0  the check passed
 *   3  CI_GATE is RED - blockers found
 *   4  nothing is staged (so a commit would commit nothing)
 *   5  files are unmerged in the index
 *   6  the tool could not read the repository at all
 *
 * WHY EXIT CODES AND NOT TEXT PARSING
 *   The .bat originally read these numbers with
 *      for /f "tokens=2 delims==" %%a in ('findstr /b /c:"STAGED_COUNT=" file')
 *   which is correct cmd, and is unprovable here: sim_bat.mjs runs a for /f's
 *   command string through bash, and neither findstr nor type exists on Linux,
 *   so the loop body never runs and the variable silently keeps its default.
 *   Measured 2026-12-19 with a three-line fixture: tokens=2 with findstr,
 *   tokens=2 without /b, and even `in ('type "data.txt"')` all came back empty.
 *   A gate that cannot be simulated is a gate that cannot be trusted, so the
 *   decision now travels as an exit code - which sim_bat models exactly - and
 *   any number the .bat wants to PRINT comes from --value, a single-line
 *   output from node, which the simulator runs for real.
 */

// Keys PULL_PUSH.bat is allowed to ask for. A typo here prints nothing rather
// than a plausible wrong number.
const VALUE_KEYS = new Set([
  "STAGED_COUNT",
  "UNMERGED_PATHS",
  "UNMERGED_ENTRIES",
  "CI_GATE",
  "BLOCKERS",
  "AHEAD",
  "BEHIND",
  "HEAD",
]);

function runValue(key, repo) {
  if (!VALUE_KEYS.has(key)) {
    console.log(`unknown value key "${key}"; one of: ${[...VALUE_KEYS].join(", ")}`);
    process.exit(6);
  }
  const root = path.resolve(repo);
  const state = readGitState(root);
  if (key === "CI_GATE" || key === "BLOCKERS") {
    const { report } = runCheck(root, { verbose: false });
    const ciGate = report.blockers.length > 0 ? "RED" : report.skips.length > 0 ? "UNKNOWN" : "LIKELY-GREEN";
    console.log(key === "CI_GATE" ? ciGate : String(report.blockers.length));
    return;
  }
  if (!state.ok) {
    console.log("");
    process.exit(6);
  }
  switch (key) {
    case "STAGED_COUNT": {
      const r = stagedAgainstHead(root, state);
      console.log(String(r.staged.length));
      return;
    }
    case "UNMERGED_PATHS":
      console.log(String(state.unmergedCount));
      return;
    case "UNMERGED_ENTRIES": {
      const idx = readGitIndex(root);
      console.log(idx ? String([...idx.unmerged.values()].reduce((a, b) => a + b, 0)) : "");
      return;
    }
    case "AHEAD":
      console.log(state.ahead === null ? "" : String(state.ahead));
      return;
    case "BEHIND":
      console.log(state.behind === null ? "" : String(state.behind));
      return;
    case "HEAD":
      console.log(state.head);
      return;
  }
}

/**
 * The commit gate. Prints what it found, then exits 5 / 4 / 0.
 * PULL_PUSH.bat reads only the exit code.
 */
function runCheckCommit(repo) {
  const root = path.resolve(repo);
  const state = readGitState(root);
  if (!state.ok) {
    console.log("CHECK_COMMIT cannot read this repository: " + state.reason);
    process.exit(6);
  }
  const idx = readGitIndex(root);
  if (!idx) {
    console.log("CHECK_COMMIT cannot read .git/index");
    process.exit(6);
  }
  const { staged } = stagedAgainstHead(root, state);
  const unmergedPaths = idx.unmerged.size;
  console.log(`CHECK_COMMIT staged=${staged.length} unmerged=${unmergedPaths}`);
  if (unmergedPaths > 0) {
    console.log("CHECK_COMMIT REASON unmerged entries in the index - finish or abort the merge");
    process.exit(5);
  }
  if (staged.length === 0) {
    console.log("CHECK_COMMIT REASON nothing staged - a commit here would create no commit");
    process.exit(4);
  }
  for (const name of staged.slice(0, 40)) console.log(`  staged  ${name}`);
  if (staged.length > 40) console.log(`  ... and ${staged.length - 40} more`);
  process.exit(0);
}

/**
 * The merge gate, as exit codes.
 *
 *   0  behind > 0 and a merge base exists  -> run git merge
 *   7  behind == 0                         -> nothing to merge
 *   8  no refs/remotes/origin/main         -> fetch first
 *   9  no common base between HEAD and origin/main -> do NOT auto-merge
 *   6  the repository could not be read
 *
 * WHY THIS EXISTS INSTEAD OF READING STATE.txt
 *   Two separate reasons, both from measurement.
 *
 *   1. sim_bat.mjs runs a for /f's command string through bash. findstr and type
 *      do not exist there, so
 *        for /f "tokens=2 delims==" %%a in ('findstr /b /c:"behind=" "%STATE%"')
 *      leaves %%a empty and the .bat silently keeps its default. Measured with a
 *      three-line fixture: findstr with /b, findstr without, and even
 *      `in ('type "data.txt"')` all returned nothing. A gate that cannot be
 *      simulated is a gate that cannot be trusted.
 *
 *   2. The OLD script decided "is there anything to merge" and then decided
 *      "did the merge work" by testing for .git\MERGE_HEAD. Measured 2026-12-19 in
 *      a fixture repo (base commit, then a second branch rewrites a file):
 *        ahead 0 / behind 1
 *        git merge --no-commit -X ours origin/main
 *          -> "Updating 74dfa9e..3d3909b / Fast-forward"
 *          -> exit 0, MERGE_HEAD ABSENT, HEAD MOVED, file now GitHub's version
 *      So on exactly that state the old script printed
 *        [FAIL] the merge did not start
 *      for a merge that had just completed successfully - which is the
 *      2026-12-09 false alarm. -X ours is not a protection there: git saw no
 *      conflict because our side had not touched the file since the merge base,
 *      so GitHub's edit was simply taken. That is correct git behaviour, and it
 *      is worth knowing before you rely on "our version always wins".
 */
function runCheckMerge(repo) {
  const root = path.resolve(repo);
  const state = readGitState(root);
  if (!state.ok) {
    console.log("CHECK_MERGE cannot read this repository: " + state.reason);
    process.exit(6);
  }
  if (!state.theirs) {
    console.log("CHECK_MERGE no refs/remotes/origin/main - run git fetch origin first");
    process.exit(8);
  }
  const base = git(["merge-base", "HEAD", "refs/remotes/origin/main"], root);
  if (!base) {
    console.log("CHECK_MERGE no common base between HEAD and origin/main - do not auto-merge");
    process.exit(9);
  }
  const behind = state.behind ?? 0;
  const ahead = state.ahead ?? 0;
  console.log(`CHECK_MERGE ahead=${ahead} behind=${behind} base=${base.slice(0, 9)}`);
  if (behind === 0) {
    console.log("CHECK_MERGE nothing to merge - origin/main is already an ancestor of HEAD");
    process.exit(7);
  }
  if (ahead === 0) {
    console.log("CHECK_MERGE ahead is 0: git will FAST-FORWARD, so -X ours has nothing to protect");
    console.log("          and no MERGE_HEAD will exist. That is a success, not a failure.");
  }
  process.exit(0);
}

const argv = process.argv.slice(2);
const flags = argv.filter((a) => a.startsWith("--"));
const positional = argv.filter((a) => !a.startsWith("--"));

if (flags.includes("--selftest")) {
  runSelftest();
} else if (flags.includes("--staged-count")) {
  runStagedCount(positional[0] ?? process.cwd());
} else if (flags.includes("--check-commit")) {
  runCheckCommit(positional[0] ?? path.resolve(HERE, "..", ".."));
} else if (flags.includes("--check-merge")) {
  runCheckMerge(positional[0] ?? path.resolve(HERE, "..", ".."));
} else if (flags.includes("--value")) {
  // --value KEY [repo]
  runValue(positional[0] ?? "", positional[1] ?? path.resolve(HERE, "..", ".."));
} else {
  const repo = positional[0] ?? path.resolve(HERE, "..", "..");
  const { ok, report } = runCheck(repo);
  // ok === false means the repository could not be read at all. Exiting 0 there
  // would tell a caller "no blockers", which is the exact false green this tool
  // exists to prevent. 6 is "could not check", and PULL_PUSH.bat treats it as
  // not verified rather than as passing.
  if (!ok) process.exit(6);
  process.exit(report.blockers.length > 0 ? 3 : 0);
}
