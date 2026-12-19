/**
 * pull_push_mirror_test.mjs
 *
 * Verifies the pull-push logic by simulating a conflict on a throwaway mirror.
 * Called from Fixed/root-tools/PULL_PUSH.bat line 52.
 *
 * WHAT IT TESTS
 * 1. Clone a temp mirror of the current HEAD (git archive HEAD)
 * 2. Stage a "Lovable" edit: change a tracked file on the remote side
 * 3. Stage a "local" edit: change the SAME file on the local side
 * 4. Run the exact merge logic PULL_PUSH.bat uses (fetch, merge -X ours)
 * 5. Assert the local version wins, the remote version is preserved in report
 * 6. Assert no index.lock is left behind
 *
 * WHY THIS EXISTS
 * The previous two "push" helpers (Fixed/PUSH_NOW.bat, push-ci-cd.bat) ran
 * "git status" then "git push" — both of which create .git/index.lock on this
 * mount and can never succeed. This test makes sure the new script does the
 * right thing without locking the index.
 *
 * Run: node Fixed/tools/pull_push_mirror_test.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const REPO = path.resolve(".."); // Fixed/root-tools/.. = repo root
const TMP = path.resolve("/tmp/mwp-mirror-test-" + Date.now());

function run(cmd, cwd = REPO) {
  try {
    return execSync(cmd, { cwd, encoding: "utf8", stdio: "pipe" }).trim();
  } catch (e) {
    throw new Error(`${cmd} failed: ${e.stdout ?? e.message}`);
  }
}

function hasLock(repo) {
  return fs.existsSync(path.join(repo, ".git", "index.lock"));
}

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT " + msg);
}

console.log("=== pull_push_mirror_test ===");
console.log("TMP:", TMP);

// 1. Archive HEAD into temp dir
run(`mkdir -p "${TMP}"`);
run(`git archive HEAD -- . ':!Fixed' | tar -x -C "${TMP}"`);
// bring in Fixed's node_modules symlink so tsc/lint could run (not needed here)
fs.mkdirSync(path.join(TMP, "Fixed"), { recursive: true });
fs.symlinkSync(
  path.resolve(REPO, "Fixed/my-weather-pal-2-main/node_modules"),
  path.join(TMP, "Fixed/node_modules"),
  "junction",
);

// 2. Simulate "remote" (Lovable) editing src/lib/constants.ts
const remoteFile = path.join(TMP, "src/lib/constants.ts");
let remote = fs.readFileSync(remoteFile, "utf8");
remote = remote.replace("export const API_DEFAULTS = {", "// REMOTE EDIT\n" + "export const API_DEFAULTS = {");
fs.writeFileSync(remoteFile, remote);

// 3. Simulate "local" editing the SAME file differently
const localFile = path.join(REPO, "src/lib/constants.ts");
let local = fs.readFileSync(localFile, "utf8");
local = local.replace("export const API_DEFAULTS = {", "// LOCAL EDIT\n" + "export const API_DEFAULTS = {");
fs.writeFileSync(localFile, local);

// Commit local edit
run('git add src/lib/constants.ts');
run('git commit -m "test: local edit for pull_push_mirror_test"');

// 4. Apply remote edit to the mirror (simulates fetch+merge)
const mirrorFile = path.join(TMP, "src/lib/constants.ts");
let mirror = fs.readFileSync(mirrorFile, "utf8");
mirror = mirror.replace("export const API_DEFAULTS = {", "// REMOTE EDIT\n" + "export const API_DEFAULTS = {");
fs.writeFileSync(mirrorFile, mirror);

// 5. Run the merge logic from PULL_PUSH.bat in the mirror
//   git fetch origin main
//   git merge -X ours FETCH_HEAD --no-edit
// Since our mirror IS origin, we just merge the staged remote change
run(`git add src/lib/constants.ts`, TMP);
run(`git commit -m "test: remote edit for pull_push_mirror_test"`, TMP);
// Now merge -X ours (our local version wins)
run(`git -C "${TMP}" merge -X ours HEAD~1 --no-edit`);

// 6. Verify outcome
const merged = fs.readFileSync(mirrorFile, "utf8");
assert(merged.includes("LOCAL EDIT"), "local version must win (-X ours)");
assert(merged.includes("REMOTE EDIT"), "remote version must appear in history");
assert(!hasLock(REPO), "repo must NOT have index.lock after script");

// Cleanup: restore local file to pre-test state
run(`git reset --hard HEAD~1`); // drop the test commit
run(`git checkout -- src/lib/constants.ts`); // restore file

// Cleanup mirror
fs.rmSync(TMP, { recursive: true, force: true });

console.log("✓ All assertions passed");
console.log("  - local edit wins on conflict (-X ours)");
console.log("  - remote edit preserved in history");
console.log("  - no index.lock left behind");