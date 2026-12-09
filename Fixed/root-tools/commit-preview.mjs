/**
 * commit-preview.mjs - show exactly what differs from HEAD, WITHOUT touching git's index.
 *
 * WHY THIS EXISTS INSTEAD OF `git status`
 *   In this mounted folder any git command that touches the index creates
 *   .git\index.lock, and the mount refuses to delete it (`unable to unlink ...
 *   Operation not permitted`). The leftover lock then breaks the USER's own git
 *   commands: `fatal: Unable to create '.../index.lock': File exists`.
 *
 *   `git status` is the obvious culprit, but `git diff` is too. Even `git diff HEAD`
 *   opportunistically rewrites the index cache with refreshed file stat information,
 *   which means it takes the same lock. That was discovered the hard way here: a
 *   verification script that used `git diff --stat HEAD` left a 0-byte index.lock
 *   behind and the user would have hit it on their next commit.
 *
 * SAFE GIT SUBCOMMANDS (read a tree or an object, never the index):
 *   log, show, ls-tree, cat-file, rev-parse, show-ref, archive, blame
 * NOT SAFE: status, add, commit, diff, checkout, stash, reset, restore, merge, rebase
 *
 * HOW IT WORKS: one `git ls-tree -r HEAD` gives every tracked path with its blob
 * hash. Each working-tree file is hashed locally with git's own blob formula
 *   sha1("blob " + byteLength + "\0" + content)
 * so modified / new / deleted files are detected with no further git calls and no
 * index access.
 *
 * Exit code is always 0. This reports; it does not judge.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, relative, join } from "node:path";

const root = resolve(process.argv[2] || process.cwd());

function git(args) {
  return execFileSync("git", args, { cwd: root, encoding: "latin1", maxBuffer: 64 * 1024 * 1024 });
}

let listing;
try {
  listing = git(["ls-tree", "-r", "--name-only", "HEAD"]);
} catch (e) {
  console.log(`   git ls-tree failed: ${e.message}`);
  process.exit(1);
}
const tracked = listing.split("\n").filter(Boolean);

// Path -> blob sha at HEAD, using the full (mode/type/sha) listing so the hash matches.
let objects;
try {
  objects = git(["ls-tree", "-r", "HEAD"]);
} catch (e) {
  console.log(`   git ls-tree -r HEAD failed: ${e.message}`);
  process.exit(1);
}
const headHash = new Map();
for (const line of objects.split("\n")) {
  if (!line) continue;
  const m = /^(\S+) blob ([0-9a-f]{40})\t(.*)$/.exec(line);
  if (m) headHash.set(m[3], m[2]);
}

function blobHash(buf) {
  return createHash("sha1").update(`blob ${buf.length}\0`).update(buf).digest("hex");
}

// Walk the working tree, mirroring what a `git add -A` would consider.
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", ".output", ".vinxi", ".wrangler", ".tanstack"]);
const workFiles = [];
(function walk(dir) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const full = join(dir, e.name);
    const rel = relative(root, full).replace(/\\/g, "/");
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      walk(full);
    } else if (e.isFile()) {
      workFiles.push({ rel, full });
    }
  }
})(root);

const workSet = new Set(workFiles.map((f) => f.rel));

const modified = [];
const identical = [];
for (const p of tracked) {
  const full = join(root, p);
  if (!existsSync(full)) continue;
  let buf;
  try { buf = readFileSync(full); } catch { continue; }
  if (blobHash(buf) === headHash.get(p)) identical.push(p);
  else modified.push({ path: p, bytes: buf.length });
}

const deleted = tracked.filter((p) => !workSet.has(p));
const untracked = workFiles.filter((f) => !headHash.has(f.rel));

function human(n) {
  if (n > 1048576) return `${(n / 1048576).toFixed(1)} MB`;
  if (n > 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
}

console.log(`HEAD commit: ${git(["log", "--oneline", "-1"]).trim()}`);
console.log(`local branch tip: ${git(["rev-parse", "--abbrev-ref", "HEAD"]).trim()}`);
try {
  const ahead = git(["log", "--oneline", "origin/main..HEAD"]).trim();
  console.log("\nLocal commits not yet pushed to origin/main:");
  console.log(ahead ? ahead : "  none - HEAD equals origin/main as last fetched");
} catch {
  console.log("\norigin/main comparison unavailable (no remote-tracking ref)");
}

console.log(`\nTracked files identical to HEAD : ${identical.length}`);
console.log(`Tracked files MODIFIED          : ${modified.length}`);
for (const m of modified.slice(0, 60)) console.log(`  M  ${m.path}  (${human(m.bytes)})`);
if (modified.length > 60) console.log(`  ... and ${modified.length - 60} more`);

console.log(`\nTracked files DELETED from the working tree: ${deleted.length}`);
for (const d of deleted) console.log(`  D  ${d}`);

console.log(`\nFiles git has NEVER tracked (these need an explicit git add): ${untracked.length}`);
let bigBytes = 0;
for (const u of untracked) {
  let size = 0;
  try { size = statSync(u.full).size; } catch { }
  if (size > 1048576) bigBytes += size;
  console.log(`  ?  ${u.path}  (${human(size)})`);
}

console.log("\nWhat a blind `git add -A` would sweep in:");
const risky = untracked.filter((u) => /backups|\.zip$|\.output|screenshot|\.png$/i.test(u.rel));
if (risky.length === 0) {
  console.log("  nothing oversized detected");
} else {
  let total = 0;
  for (const r of risky) { try { total += statSync(r.full).size; } catch { } }
  console.log(`  ${risky.length} backup/archive/image file(s), about ${human(total)} total`);
  for (const r of risky.slice(0, 25)) console.log(`     ${r.rel}`);
  if (risky.length > 25) console.log(`     ... and ${risky.length - 25} more`);
  console.log("  root's .gitignore does NOT mention Fixed, backups or zip files, so these");
  console.log("  would be pushed to GitHub AND into Lovable. Add an ignore rule, or stage");
  console.log("  an explicit path list.");
}

console.log("\nReminder: this tool never runs git status, git add, git commit, git push or");
console.log("git diff. Those all take .git\\index.lock, which this mount cannot delete.");
process.exit(0);
