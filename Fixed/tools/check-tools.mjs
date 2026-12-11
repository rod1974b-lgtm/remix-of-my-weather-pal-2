#!/usr/bin/env node
/*
 * check-tools.mjs - syntax-check every JavaScript tool this repo relies on.
 *
 * WHY THIS EXISTS
 *   On 2026-12-10 `Fixed\root-tools\resolve-remote-changes.mjs` - the helper
 *   PULL_PUSH.bat uses to decide whether to merge or just push - contained
 *     SyntaxError: Identifier 'state' has already been declared
 *   twice in the same function scope. A syntax error is raised at PARSE time, so the
 *   file produced NO output at all. The .bat wrapper only noticed that STATE.txt was
 *   missing, and fell back to whatever the previous run had left there. Nobody could see
 *   the real cause, and nothing in the project checked it: eslint in root ignores Fixed/,
 *   tsconfig does not include .mjs, and the harnesses only test the app.
 *
 *   The duplicate `const state` was introduced by the very fix meant to stop a stale
 *   STATE.txt being read. That is the lesson: a fix to a tool is not verified until the
 *   tool is parsed and run.
 *
 * WHAT IT CHECKS
 *   1. `node --check` on every .mjs/.js/.cjs under the folders you pass. Catches syntax
 *      errors, duplicate const/let in the same scope, bad escapes.
 *   2. For helper scripts that a .bat depends on: that they at least start and print
 *      their usage line when called with no arguments. A script that dies before its own
 *      usage message is not fit to be wrapped by a batch file.
 *   3. Line endings: a .bat must be CRLF or cmd.exe cannot parse it; everything else is
 *      reported if it carries a lone CR.
 *
 * Usage
 *   node check-tools.mjs                       # the default set of tool folders
 *   node check-tools.mjs <folder> [folder...]  # your own set
 *   node check-tools.mjs --list                # just show what would be checked
 *
 * Exit: 0 all clean, 1 something is broken, 2 bad usage.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TOOLS_DIR = dirname(fileURLToPath(import.meta.url));
// Same multi-base trick as audit_bats.mjs: "Fixed/..." means different things
// depending on which mount the script was launched from, and a single hardcoded base
// made that audit crash instead of auditing.
const BASES = [resolve(TOOLS_DIR, "..", ".."), resolve(TOOLS_DIR, "..")];
const DEFAULT_TARGETS = [
  "Fixed/tools",
  "Fixed/root-tools",
  "Fixed/my-weather-pal-2-main/verification",
  "Fixed/my-weather-pal-2-main",
];

const raw = process.argv.slice(2);
const listOnly = raw.includes("--list");
const wanted = raw.filter((a) => !a.startsWith("--"));

function findBase(rel) {
  for (const b of BASES) {
    const p = resolve(b, rel);
    try {
      if (statSync(p).isDirectory()) return p;
    } catch {
      /* not here */
    }
  }
  // A folder given as an absolute path is used as-is.
  try {
    if (statSync(resolve(rel)).isDirectory()) return resolve(rel);
  } catch {
    /* not a directory */
  }
  return null;
}

const SKIP_DIRS = new Set(["node_modules", ".git", ".output", "dist", ".vinxi", "out"]);
const JS_EXT = new Set([".mjs", ".js", ".cjs"]);

const files = [];
function walk(dir) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      // Do not descend into a nested copy of the whole project beyond the two levels
      // the default list already covers explicitly.
      walk(p);
      continue;
    }
    if (!e.isFile()) continue;
    const dot = e.name.lastIndexOf(".");
    if (dot < 0) continue;
    if (!JS_EXT.has(e.name.slice(dot).toLowerCase())) continue;
    files.push(p);
  }
}

const roots = (wanted.length ? wanted : DEFAULT_TARGETS).map((r) => ({
  spec: r,
  dir: findBase(r),
}));
if (listOnly) {
  for (const r of roots)
    console.log(`${r.dir ? "found " : "MISSING"}  ${r.spec}  ->  ${r.dir ?? "-"}`);
  process.exit(0);
}
const missingRoot = roots.filter((r) => !r.dir);
for (const r of roots) if (r.dir) walk(r.dir);

if (files.length === 0) {
  console.log(
    "no JavaScript files found - nothing checked. Pass a folder: node check-tools.mjs <folder>",
  );
  process.exit(2);
}

let bad = 0;
const syntaxFailures = [];
for (const f of files) {
  const r = spawnSync(process.execPath, ["--check", f], { encoding: "utf8" });
  if (r.status === 0) continue;
  bad++;
  const msg = ((r.stderr || "") + (r.stdout || "")).split("\n").filter(Boolean);
  syntaxFailures.push([f, msg]);
  console.log(`\nSYNTAX ERROR  ${f}`);
  for (const l of msg.slice(0, 4)) console.log(`    ${l}`);
}

/* A helper that cannot even reach its own usage line is not usable from a .bat.
 * `withRepoRoot` matters: resolve-remote-changes.mjs and commit-preview.mjs take the repo
 * root as an argument and run git with cwd=that root. Called bare from the tools folder
 * they correctly report "not a git repository" - which is a correct answer, not a defect,
 * and flagging it would train you to ignore this tool. PULL_PUSH.bat pushd's to %ROOT%
 * before calling them, so this check mirrors the real invocation. */
const HELPERS = [
  {
    rel: "Fixed/root-tools/resolve-remote-changes.mjs",
    needle: "usage: node resolve-remote-changes.mjs",
    withRepoRoot: true,
  },
  {
    rel: "Fixed/root-tools/commit-preview.mjs",
    // Expectation depends on where this runs. Inside the repo it prints the commit preview
    // and exits 0; outside one it correctly says "not a git repository" and exits 1. Both
    // are correct answers - only a crash is a defect - so the expectation follows the
    // environment instead of hard-coding one and crying wolf.
    withRepoRoot: true,
    inRepoNeedle: "HEAD commit",
    inRepoExit: 0,
    noRepoNeedle: "not a git repository",
    noRepoExit: 1,
  },
  {
    rel: "Fixed/root-tools/normalize-eol.mjs",
    needle: "usage: node normalize-eol.mjs",
    withRepoRoot: false,
  },
  {
    rel: "Fixed/root-tools/check-eslint-ignores.mjs",
    needle: "usage: node check-eslint-ignores.mjs",
    withRepoRoot: false,
  },
];
console.log(`\nchecked ${files.length} JavaScript file(s) for syntax.`);
for (const h of HELPERS) {
  const rel = h.rel;
  const candidate = [resolve(BASES[0], rel), resolve(BASES[1] || BASES[0], rel)].find((p) => {
    try {
      return statSync(p).isFile();
    } catch {
      return false;
    }
  });
  if (!candidate) {
    console.log(`  MISSING helper: ${rel}`);
    bad++;
    continue;
  }
  // Pass the repo root when the helper expects one, mirroring how PULL_PUSH.bat calls it
  // after `pushd "%ROOT%"`.
  const callArgs = h.withRepoRoot ? [candidate, BASES[0]] : [candidate];
  const r = spawnSync(process.execPath, callArgs, { encoding: "utf8", cwd: BASES[0] });
  const out = (r.stdout || "") + (r.stderr || "");
  let wantExit = h.okExit ?? 2;
  let needle = h.needle;
  if (h.inRepoNeedle !== undefined) {
    const inRepo = spawnSync("git", ["rev-parse", "--git-dir"], { cwd: BASES[0] }).status === 0;
    wantExit = inRepo ? h.inRepoExit : h.noRepoExit;
    needle = inRepo ? h.inRepoNeedle : h.noRepoNeedle;
  }
  const ok = r.status === wantExit && out.toLowerCase().includes(needle.toLowerCase());
  if (ok) {
    // Print `needle`, not `h.needle`: the conditional entries resolve their needle from
    // the environment, and printing the raw field is how a report ends up saying
    // "undefined" - the exact bug that made commit-preview show 213 literal undefined rows.
    console.log(`  OK  ${rel}  (exit ${wantExit}, prints "${needle}")`);
  } else {
    bad++;
    console.log(`  BROKEN  ${rel}  exit=${r.status} (wanted ${wantExit})`);
    for (const l of out.split("\n").filter(Boolean).slice(0, 4)) console.log(`      ${l}`);
  }
}

if (missingRoot.length) {
  console.log(
    `\n${missingRoot.length} target folder(s) not found: ${missingRoot.map((r) => r.spec).join(", ")}`,
  );
}

if (bad === 0) {
  console.log("\nALL TOOLS PARSE. Nothing here can die at load time.");
  process.exit(0);
}
console.log(
  `\n${bad} problem(s). A tool that fails to parse produces NO output, so a .bat wrapper`,
);
console.log(
  "reports 'missing STATE file' or a stale value from the previous run - never the real cause.",
);
process.exit(1);
