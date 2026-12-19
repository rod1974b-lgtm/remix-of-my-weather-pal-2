// Fixed/tools/autofix.mjs
//
// Auto-fix for My Weather Pal. Formats and repairs what a linter can safely
// repair, verifies the result the way CI does, and rolls the tree back if the
// "fix" made anything worse.
//
// Usage
//   node Fixed\tools\autofix.mjs                apply to src/ in both trees
//   node Fixed\tools\autofix.mjs --check        report only, change nothing
//   node Fixed\tools\autofix.mjs --selftest     run its own negative controls
//   node Fixed\tools\autofix.mjs --no-rollback  keep changes even if worse
//
// WHAT IT CAN AND CANNOT FIX
//   It runs eslint --fix. In this project that is prettier/prettier formatting
//   plus any other safe-fixable rule. It CANNOT fix:
//     - type errors (tsc). Autofix reports them; a person has to change code.
//     - react-hooks/exhaustive-deps and react-refresh warnings, which are
//       design decisions (which value a closure captures, which module a
//       function belongs in), not formatting.
//   So "RESULT: PASS" means "nothing a linter can do automatically is left",
//   NOT "the app is correct". tsc counts are always printed.
//
// WHY VERIFICATION USES `eslint .` AND NOT `eslint src`
//   CI runs `bun run lint`, which is `eslint .` (package.json). Verifying only
//   src would let a tree pass here and fail on GitHub. Both are reported, but
//   the guard uses `.` so it agrees with CI.
//
// SAFETY RULES
//   - Backups go under Fixed/, because .gitignore already ignores Fixed/backups-*/.
//     A backup at the repo root is a commit candidate - this repo has a 400 MB
//     warning about exactly that.
//   - Only lintable paths are backed up (src + the three config files). A
//     whole-tree backup copies verification/out, which is tsc output, and a
//     copy of that through this Windows mount exceeds any sane timeout.
//   - verification/fixtures and verification/pwa/negative-control are NEVER
//     touched. They are frozen known-bad samples; formatting them would repair
//     the very defect a harness exists to catch.
//   - No git command that writes .git\index.lock is ever run.
//   - node_modules is never installed into or modified.
//
// This file is LF-only JavaScript. The .bat helpers that call it must stay CRLF.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const HERE = path.dirname(fileURLToPath(import.meta.url)); // .../Fixed/tools
// Fixed/ sits INSIDE the repo root, so the root is two levels above this file.
const REPO_ROOT = path.join(HERE, "..", "..");
const FIXED = path.join(REPO_ROOT, "Fixed", "my-weather-pal-2-main");
const BACKUP_ROOT = path.join(REPO_ROOT, "Fixed");

const args = process.argv.slice(2);
const MODE = args.includes("--selftest") ? "selftest" : args.includes("--check") ? "check" : "apply";
const NO_ROLLBACK = args.includes("--no-rollback");
// Scope of what gets REWRITTEN. Verification is always the whole tree.
const FIX_TARGET = (() => {
  const i = args.indexOf("--scope");
  return i >= 0 && args[i + 1] ? args[i + 1] : "src";
})();

// What eslint --fix can modify, hence what a rollback needs.
const BACKUP_PATHS = ["src", ".prettierrc", ".prettierignore", "eslint.config.js"];

// Directory names never copied. matchesSkip() compares the path RELATIVE to the
// tree root, so "verification/out" catches the directory actually named "out"
// under verification - matching on bare entry names would not.
const SKIP = [
  "node_modules", "dist", ".output", ".vinxi", ".git",
  "verification/out", "verification/pwa/negative-control",
  "backups-", "backups", "Fixed",
];

function resolveTree(label, dir) {
  if (dir && fs.existsSync(path.join(dir, "package.json"))) return dir;
  return null;
}

const TREES = [
  { name: "root", dir: resolveTree("root", REPO_ROOT) },
  { name: "fixed", dir: resolveTree("fixed", FIXED) },
].filter(t => t.dir);

// ------------------------------------------------------------------ commands
// node is invoked directly rather than through npx so nothing resolves over
// the network. Fixed/node_modules is the toolchain both trees use.
function tool(tree, rel) {
  return path.join(tree.dir, rel).split(path.sep).join("/");
}

function run(cmd, cwd) {
  try {
    const out = execSync(cmd, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
    return { code: 0, out };
  } catch (e) {
    return { code: typeof e.status === "number" ? e.status : 1, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

function parseSummary(out) {
  const m = out.match(/(\d+)\s+problems?\s*\((\d+)\s+errors?,?\s*(\d+)\s+warnings?/);
  if (m) return { errors: Number(m[2]), warnings: Number(m[3]) };
  // eslint prints nothing at all when a tree is clean.
  return { errors: 0, warnings: 0 };
}

// Two commands per tree, not three. Reading this project's node_modules through
// the Linux mount of a Windows folder costs ~37 s per eslint and ~8 s per tsc,
// so a third call is a real timeout risk rather than a rounding error. `eslint .`
// is the one CI runs, and it already covers src.
// NODE_OPTIONS is left untouched; --no-config-lookup is NOT used because these
// trees depend on their own eslint.config.js.
function measure(tree) {
  const tscRun = run(`node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`, tree.dir);
  const tscCount = (tscRun.out.match(/error TS/g) || []).length;
  const lintRun = run(`node node_modules/eslint/bin/eslint.js .`, tree.dir);
  return { tsc: tscCount, tscLog: tscRun.out, lint: parseSummary(lintRun.out), lintLog: lintRun.out };
}

function printMeasure(label, m) {
  console.log(`    ${label}: tsc ${m.tsc}  eslint . ${m.lint.errors}e/${m.lint.warnings}w`);
}

const total = list => list.reduce(
  (a, m) => ({ tsc: a.tsc + m.tsc, lintE: a.lintE + m.lint.errors, lintW: a.lintW + m.lint.warnings }),
  { tsc: 0, lintE: 0, lintW: 0 },
);

// The rollback decision, kept as a pure function so selftest can prove it fires
// on numbers rather than only hoping a real --fix produces damage (eslint --fix
// is designed not to add errors, so an end-to-end sabotage would rarely reach
// this branch). Equal is NOT worse: a run that fixes nothing is allowed.
// Warnings are deliberately not a rollback trigger - they are judgement calls
// and CI already tolerates them.
function isWorse(a, b) {
  return a.tsc > b.tsc || a.lintE > b.lintE;
}

// Guard + rollback in one place. Returns { worse, restored }.
// Split out so selftest can drive it with a deliberately damaged tree instead of
// waiting for eslint --fix to misbehave on its own.
function guardAndMaybeRestore(beforeAgg, afterAgg, backupDir, trees, noRollback) {
  if (!isWorse(afterAgg, beforeAgg)) return { worse: false, restored: false };
  console.error("  [guard] verification got WORSE:");
  if (afterAgg.tsc > beforeAgg.tsc) console.error(`    tsc errors ${beforeAgg.tsc} -> ${afterAgg.tsc}`);
  if (afterAgg.lintE > beforeAgg.lintE) console.error(`    eslint .  ${beforeAgg.lintE} -> ${afterAgg.lintE}`);
  if (noRollback) {
    console.error("  --no-rollback given: damage left in place.");
    return { worse: true, restored: false };
  }
  restoreTrees(backupDir, trees);
  return { worse: true, restored: true };
}

// ------------------------------------------------------------------ copy/restore
function skipThis(rel) {
  const r = rel.split(path.sep).join("/");
  for (const p of SKIP) {
    if (r === p || r.startsWith(p + "/")) return true;
    if (p.startsWith("*") && !p.includes("/") && r.endsWith(p.slice(1))) return true;
    if (!p.includes("/") && !p.startsWith("*") && path.basename(r).startsWith(p)) return true;
  }
  return false;
}

function copyEntry(srcPath, destPath, rel, allowAll) {
  if (!allowAll && skipThis(rel)) return 0;
  const st = fs.statSync(srcPath);
  if (st.isDirectory()) {
    let n = 0;
    fs.mkdirSync(destPath, { recursive: true });
    for (const entry of fs.readdirSync(srcPath)) {
      n += copyEntry(path.join(srcPath, entry), path.join(destPath, entry), path.join(rel, entry), false);
    }
    return n;
  }
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.copyFileSync(srcPath, destPath);
  return 1;
}

function backupTrees(backupDir, trees) {
  console.log(`[autofix] backup -> ${backupDir}`);
  fs.mkdirSync(backupDir, { recursive: true });
  for (const tree of trees) {
    let n = 0;
    for (const rel of BACKUP_PATHS) {
      const from = path.join(tree.dir, rel);
      if (fs.existsSync(from)) n += copyEntry(from, path.join(backupDir, tree.name, rel), rel, false);
    }
    console.log(`    [${tree.name}] ${n} file(s)`);
  }
}

function restoreTrees(backupDir, trees) {
  console.log(`[autofix] RESTORING from ${backupDir}`);
  for (const tree of trees) {
    let n = 0;
    for (const rel of BACKUP_PATHS) {
      const from = path.join(backupDir, tree.name, rel);
      if (fs.existsSync(from)) n += copyEntry(from, path.join(tree.dir, rel), rel, true);
    }
    console.log(`    [${tree.name}] ${n} file(s) restored`);
  }
}

function applyFix(tree, target) {
  const r = run(`node node_modules/eslint/bin/eslint.js ${target} --fix`, tree.dir);
  if (r.code !== 0) {
    // eslint exits non-zero when problems remain AFTER fixing. That is expected
    // (warnings are not fixed, and neither are type errors). Only a crash is
    // worth reporting here.
    if (!/problems?/.test(r.out)) console.error(`    [${tree.name}] eslint --fix error: ${r.out.slice(0, 400)}`);
  }
}

// ------------------------------------------------------------------ main flow
function main() {
  if (TREES.length === 0) {
    console.error("[autofix] cannot find a tree with package.json");
    console.error(`        looked for ${REPO_ROOT} and ${FIXED}`);
    return 2;
  }

  console.log("================================================");
  console.log("  autofix - My Weather Pal");
  console.log(`  mode: ${MODE}${MODE === "apply" && NO_ROLLBACK ? " (--no-rollback)" : ""}`);
  console.log(`  rewriting: ${FIX_TARGET}   verifying: tsc --noEmit + eslint .  (the CI pair)`);
  console.log(`  trees: ${TREES.map(t => t.name).join(", ")}`);
  console.log("================================================");

  if (MODE === "selftest") return selftest();

  console.log("\n--- BEFORE ---");
  const before = TREES.map(t => ({ name: t.name, m: measure(t) }));
  for (const b of before) printMeasure(b.name, b.m);
  const b0 = total(before.map(b => b.m));
  console.log(`  totals: tsc ${b0.tsc}   eslint . ${b0.lintE}e/${b0.lintW}w`);

  if (MODE === "check") {
    if (b0.lintE === 0 && b0.tsc === 0) {
      console.log("\nRESULT: clean - nothing to fix.");
      return 0;
    }
    console.log(`\nRESULT: ${b0.lintE} lint error(s), ${b0.tsc} type error(s).`);
    if (b0.tsc) console.log("  type errors are NOT autofixable - a person has to change code.");
    if (b0.lintW) console.log(`  ${b0.lintW} warning(s) listed below need a judgement call.`);
    printRemaining(before, b0);
    return 1;
  }

  if (b0.lintE === 0) {
    console.log(`\nRESULT: no lint errors to fix.${b0.tsc ? ` ${b0.tsc} type error(s) remain - autofix cannot help with those.` : ""}`);
    printRemaining(before, b0);
    return b0.tsc ? 1 : 0;
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const backupDir = path.join(BACKUP_ROOT, `backups-${stamp}-pre-autofix`);
  backupTrees(backupDir, TREES);

  console.log("\n--- APPLYING ---");
  for (const tree of TREES) {
    console.log(`    [${tree.name}] eslint ${FIX_TARGET} --fix`);
    applyFix(tree, FIX_TARGET);
  }

  console.log("\n--- AFTER ---");
  const after = TREES.map(t => ({ name: t.name, m: measure(t) }));
  for (const a of after) printMeasure(a.name, a.m);
  const a1 = total(after.map(a => a.m));
  console.log(`  totals: tsc ${a1.tsc}   eslint . ${a1.lintE}e/${a1.lintW}w`);

  const verdict = guardAndMaybeRestore(b0, a1, backupDir, TREES, NO_ROLLBACK);

  if (verdict.worse) {
    console.log(verdict.restored
      ? "\n[FAIL] rolled back - the tree is back to its BEFORE state."
      : "\n[FAIL] left in place (--no-rollback). Undo with git.");
    return 1;
  }

  console.log("\n[PASS] nothing got worse - changes kept.");
  console.log(`  ${b0.lintE - a1.lintE} lint error(s) repaired.`);
  printRemaining(after, a1);
  console.log(`  backup kept at ${backupDir}`);
  return 0;
}

// The honest part: what is still wrong, and whether autofix could ever have
// helped. "PASS" means "no lint error a tool can fix is left", not "the app works".
function printRemaining(entries, agg) {
  if (agg.tsc) {
    console.log(`\n  [${agg.tsc} TYPE ERROR(S)] autofix cannot fix these. They are:`);
    for (const e of entries) {
      if (!e.m.tsc) continue;
      for (const line of e.m.tscLog.split("\n").filter(l => l.includes("error TS")).slice(0, 15)) {
        console.log(`    [${e.name}] ${line}`);
      }
    }
  }
  if (agg.lintE) {
    console.log(`\n  [${agg.lintE} LINT ERROR(S) REMAIN] not auto-fixable, or outside --scope ${FIX_TARGET}.`);
    for (const e of entries) {
      if (!e.m.lint.errors) continue;
      for (const line of e.m.lintLog.split("\n").filter(l => l.trim()).slice(0, 15)) {
        console.log(`    [${e.name}] ${line.replace(/.*my-weather-pal-2-main\//, "").replace(/.*My weather pal\//, "")}`);
      }
    }
  }
  if (agg.lintW) {
    console.log(`\n  [${agg.lintW} WARNING(S)] a design decision, not a formatting problem.`);
    console.log("    react-hooks/exhaustive-deps: which value a closure should capture.");
    console.log("    react-refresh/only-export-components: which module a function belongs in.");
    console.log("    CI already tolerates warnings, so these do not break a build.");
  }
}

// ------------------------------------------------------------------ selftest
// A check that cannot fail proves nothing, so selftest asserts that autofix's
// own safety net fires. It builds a throwaway tree under os.tmpdir() - it never
// touches the real source.
function selftest() {
  const root = path.join(os.tmpdir(), `autofix-selftest-${process.pid}`);
  const treeDir = path.join(root, "tree");
  const realNM = path.join(FIXED, "node_modules");
  fs.rmSync(root, { recursive: true, force: true });
  fs.mkdirSync(path.join(treeDir, "src"), { recursive: true });

  const pristine = `export const label = "clean";\n`;
  fs.writeFileSync(path.join(treeDir, "src", "sample.ts"), pristine);
  fs.writeFileSync(path.join(treeDir, "package.json"), JSON.stringify({ name: "selftest", private: true }));
  fs.writeFileSync(
    path.join(treeDir, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: { target: "ES2022", module: "ESNext", moduleResolution: "Bundler", strict: true, noEmit: true },
      include: ["src/**/*.ts"],
    }),
  );
  // The scratch tree needs its OWN eslint config and prettier settings. Without
  // them eslint exits with "couldn't find an eslint.config.js", every lint count
  // reads 0, and every control below passes for the wrong reason. That is exactly
  // how the first version of this selftest scored 6/3 while measuring nothing.
  fs.writeFileSync(
    path.join(treeDir, ".prettierrc"),
    JSON.stringify({ printWidth: 100, semi: true, singleQuote: false, trailingComma: "all" }),
  );
  fs.writeFileSync(
    path.join(treeDir, "eslint.config.js"),
    [
      'import js from "@eslint/js";',
      'import prettier from "eslint-plugin-prettier/recommended";',
      'import tseslint from "typescript-eslint";',
      "export default tseslint.config(",
      "  js.configs.recommended,",
      "  ...tseslint.configs.recommended,",
      '  { files: ["**/*.ts"], languageOptions: { ecmaVersion: 2022 } },',
      "  prettier,",
      ");",
      "",
    ].join("\n"),
  );
  // Reuse the real toolchain rather than installing anything.
  try { fs.symlinkSync(realNM, path.join(treeDir, "node_modules"), "dir"); }
  catch { console.error(`[selftest] cannot link ${realNM} - run FIXED mode first`); return 2; }

  const trees = [{ name: "self", dir: treeDir }];
  const backupDir = path.join(root, "backup");

  let ok = 0, bad = 0;
  const assert = (name, cond, detail = "") => {
    if (cond) { ok++; console.log(`  PASS  ${name}`); }
    else { bad++; console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`); }
  };

  console.log("\n== control 1: eslint really runs in the scratch tree ==");
  // Deliberately ugly formatting that is NOT a type error. If eslint is wired up
  // it must report this. If it reports 0, nothing else in this file can be trusted.
  fs.writeFileSync(path.join(treeDir, "src", "sample.ts"), `export const   cramped = "a";\n`);
  const mCfg = measure(trees[0]);
  assert("eslint is configured and reports the formatting defect", mCfg.lint.errors > 0);
  assert("tsc does not invent errors for that file", mCfg.tsc === 0, `tscLog=${mCfg.tscLog.slice(0,300)}`);

  console.log("\n== control 2: the measure CAN see a type error (negative control) ==");
  const longStr = "x".repeat(140);
  fs.writeFileSync(path.join(treeDir, "src", "sample.ts"), `export const bad: number = "${longStr}";\n`);
  const m1 = measure(trees[0]);
  assert("measure reports a type error", m1.tsc > 0, `tscLog=${m1.tscLog.slice(0,300)}`);
  assert("measure reports the formatting error too", m1.lint.errors > 0);

  console.log("\n== control 3: backup + restore return the pristine bytes ==");
  // Back up the pristine file, THEN break it, THEN restore. Backing up after
  // breaking it would "restore" the broken version and look like a pass.
  fs.writeFileSync(path.join(treeDir, "src", "sample.ts"), pristine);
  backupTrees(backupDir, trees);
  fs.writeFileSync(path.join(treeDir, "src", "sample.ts"), `export const corrupted = 1\nexport const also = 2\n`);
  assert("file is corrupted before restore", !fs.readFileSync(path.join(treeDir, "src", "sample.ts"), "utf8").includes("clean"));
  restoreTrees(backupDir, trees);
  const restored = fs.readFileSync(path.join(treeDir, "src", "sample.ts"), "utf8");
  assert("restore puts the pristine file back byte for byte", restored === pristine);
  const m2 = measure(trees[0]);
  assert("after restore the tree measures clean", m2.tsc === 0 && m2.lint.errors === 0, `tscLog=${m2.tscLog.slice(0,200)} lint=${m2.lintLog.slice(0,200)}`);

  console.log("\n== control 4: eslint --fix repairs formatting but not types ==");
  fs.writeFileSync(path.join(treeDir, "src", "sample.ts"), `export const   cramped = "a";\n`);
  const beforeFix = measure(trees[0]);
  assert("the formatting defect is present before --fix", beforeFix.lint.errors > 0);
  applyFix(trees[0], "src");
  const afterFix = measure(trees[0]);
  assert("--fix removed the formatting error", afterFix.lint.errors === 0);

  fs.writeFileSync(path.join(treeDir, "src", "sample.ts"), `export const bad2: number = "still a string";\n`);
  const beforeTypeFix = measure(trees[0]);
  applyFix(trees[0], "src");
  const afterTypeFix = measure(trees[0]);
  assert(
    "--fix does NOT pretend to fix a type error (tsc count survives)",
    beforeTypeFix.tsc > 0 && afterTypeFix.tsc === beforeTypeFix.tsc,
    `before=${beforeTypeFix.tsc} after=${afterTypeFix.tsc} log=${afterTypeFix.tscLog.slice(0,200)}`,
  );

  console.log("\n== control 5: a frozen negative-control file is NOT copied or fixed ==");
  fs.mkdirSync(path.join(treeDir, "verification", "pwa", "negative-control"), { recursive: true });
  fs.writeFileSync(path.join(treeDir, "verification", "pwa", "negative-control", "sw-bad.js"), "var x='bad'\n");
  backupTrees(backupDir, trees);
  assert(
    "the known-bad fixture never enters the backup",
    !fs.existsSync(path.join(backupDir, "self", "verification", "pwa", "negative-control", "sw-bad.js")),
  );
  assert("verification/out is not backed up either", !fs.existsSync(path.join(backupDir, "self", "verification", "out")));

  console.log("\n== control 6: isWorse() decides correctly ==");
  const clean = { tsc: 0, lintE: 0, lintW: 0 };
  assert("clean -> clean is not worse (a no-op fix is allowed)", !isWorse(clean, clean));
  assert("fewer errors is not worse", !isWorse({ tsc: 0, lintE: 3, lintW: 0 }, { tsc: 0, lintE: 9, lintW: 0 }));
  assert("a new type error IS worse", isWorse({ tsc: 1, lintE: 0, lintW: 0 }, clean));
  assert("more lint errors ARE worse", isWorse({ tsc: 0, lintE: 1, lintW: 0 }, clean));
  assert("warnings alone do not trigger a rollback", !isWorse({ tsc: 0, lintE: 0, lintW: 5 }, clean));

  console.log("\n== control 7: the guard + rollback path works end to end ==");
  // Simulate the thing this safety net exists for: a fix that damaged the tree.
  // Restore pristine first, measure it, then break it, measure that, and let the
  // guard decide. It must report worse AND put the good bytes back.
  fs.writeFileSync(path.join(treeDir, "src", "sample.ts"), pristine);
  backupTrees(backupDir, trees);
  const goodAgg = total([measure(trees[0])]);
  fs.writeFileSync(path.join(treeDir, "src", "sample.ts"), `export const broken: number = "a string";\nexport const   messy = 1;\n`);
  const badAgg = total([measure(trees[0])]);
  assert("the damage is visible to measure()", badAgg.tsc > goodAgg.tsc || badAgg.lintE > goodAgg.lintE,
    `good tsc=${goodAgg.tsc} lint=${goodAgg.lintE}  bad tsc=${badAgg.tsc} lint=${badAgg.lintE}`);
  const verdict = guardAndMaybeRestore(goodAgg, badAgg, backupDir, trees, false);
  assert("the guard reports the damage", verdict.worse);
  assert("the guard rolled back", verdict.restored);
  assert("after rollback the file holds the pristine bytes again",
    fs.readFileSync(path.join(treeDir, "src", "sample.ts"), "utf8") === pristine);
  const revivedAgg = total([measure(trees[0])]);
  assert("after rollback the tree measures exactly as it did before the damage",
    revivedAgg.tsc === goodAgg.tsc && revivedAgg.lintE === goodAgg.lintE,
    `good tsc=${goodAgg.tsc} lint=${goodAgg.lintE}  revived tsc=${revivedAgg.tsc} lint=${revivedAgg.lintE}`);

  console.log("\n== control 8: --no-rollback leaves the damage instead of restoring ==");
  fs.writeFileSync(path.join(treeDir, "src", "sample.ts"), pristine);
  backupTrees(backupDir, trees);
  const g2 = total([measure(trees[0])]);
  fs.writeFileSync(path.join(treeDir, "src", "sample.ts"), `export const broken2: number = "a string";\n`);
  const b2 = total([measure(trees[0])]);
  const v2 = guardAndMaybeRestore(g2, b2, backupDir, trees, true);
  assert("no-rollback still reports the damage", v2.worse);
  assert("no-rollback does NOT restore", !v2.restored);
  assert("the damaged file is still there, as asked",
    fs.readFileSync(path.join(treeDir, "src", "sample.ts"), "utf8").includes("broken2"));

  fs.rmSync(root, { recursive: true, force: true });
  console.log(`\nselftest: ${ok} passed, ${bad} failed`);
  return bad ? 1 : 0;
}

process.exit(main());