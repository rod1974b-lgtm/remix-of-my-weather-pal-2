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
 * Two modes:
 *   default       the human report. Exit 0. This reports; it does not judge.
 *   --count       machine mode for PULL_PUSH.bat: four COUNT= lines and an EXIT CODE
 *                 that answers "would a commit here capture anything?"
 *                    0 = yes, there is uncommitted work
 *                    4 = no  (nothing modified, nothing deleted, nothing new)
 *                 Exit 4 is a finding, not a tool failure.
 *
 * WHY --COUNT EXISTS (2026-12-19)
 *   PULL_PUSH.bat decided whether to commit by asking push-preflight whether the INDEX
 *   differed from HEAD. The index is only changed by `git add`, which that script never
 *   runs until after the decision. So on a tree holding 252 modified, 37 deleted and 25
 *   new files it reported "nothing is staged, so there is nothing new to commit", pushed
 *   nothing, and still printed "PUSHED - They match". The number was true and the
 *   question was wrong. "Is anything staged?" and "is there work to commit?" are
 *   different questions, and only the second one matters here. The worktree-vs-HEAD
 *   answer already existed in this file - it just was never asked.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, relative, join } from "node:path";

const argv = process.argv.slice(2);
const COUNT_MODE = argv.includes("--count");
const VALUE_MODE = argv.includes("--value");
// Same positional rule as push-preflight.mjs: flags are --*, and for --value the first
// positional is the KEY and the second is the repo.
const positional = argv.filter((a) => !a.startsWith("--"));
const root = resolve((VALUE_MODE ? positional[1] : positional[0]) || process.cwd());

function git(args, input) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "latin1",
    maxBuffer: 64 * 1024 * 1024,
    ...(input !== undefined ? { input } : {}),
  });
}
function lines(s) {
  return String(s || "")
    .split(/\r?\n/)
    .filter((l) => l.trim() !== "");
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

// ------------------------------------------------------------------ line endings
// Hashing the raw bytes used to be the whole story, and it produced a report that
// disagreed with git. On 2026-12-09 this listed 34 "MODIFIED" files and git listed
// 22, and every gap was a file whose ONLY difference was CRLF in the working tree
// against LF in the blob. The practical cost was noise: the user was told 12 files
// had changed when none had, and 300+ "LF will be replaced by CRLF" warnings
// appeared next to them, which made the real 2 look just as doubtful as the rest.
//
// git's own answer is what matters, because git is what will be committed. So apply
// the same conversion git applies before hashing:
//   text unset + core.autocrlf=true  -> CRLF becomes LF on add
//   text unset + core.autocrlf=input -> CRLF becomes LF on add
//   text unset + core.autocrlf=false -> stored as-is
//   eol=crlf / eol=lf                -> forced, regardless of autocrlf
// The user's core.autocrlf is not visible from this sandbox, so it is READ from
// config here rather than assumed. If it is unset the behaviour is git's default
// (false) and the raw hash is used, which is the previous behaviour.
let autocrlf = "";
try {
  autocrlf = String(git(["config", "--get", "core.autocrlf"]) || "")
    .trim()
    .toLowerCase();
} catch {
  autocrlf = "";
}

// check-attr is read-only: it consults .gitattributes, never the index.
const attr = new Map();
try {
  const out = git(["check-attr", "text", "eol", "--stdin"], tracked.join("\n"));
  for (const l of lines(out)) {
    const m = /^(.*) - (text|eol): (.*)$/.exec(l);
    if (!m) continue;
    const rec = attr.get(m[1]) || {};
    rec[m[2]] = m[3];
    attr.set(m[1], rec);
  }
} catch {
  // Old git without --stdin, or no .gitattributes: fall back to autocrlf alone.
}

// Config-independent by design. Whether "CRLF in the working tree vs LF in the blob"
// counts as a change depends on core.autocrlf, which is the USER's setting and is not
// readable from this sandbox - so deciding it here would just move the guesswork.
// Instead: test the EOL-normalised bytes directly. If they match the blob, the file's
// CONTENT is identical and the only difference is line endings. That statement is true
// whatever the config says, and it is the statement the report actually needs.
// autocrlf and .gitattributes are still read and printed, so the user can see whether
// committing those files would restore the blob or leave it alone.
function classify(rel, buf) {
  const raw = blobHash(buf);
  const want = headHash.get(rel);
  if (raw === want) return { hash: raw, eolOnly: false };
  const s = buf.toString("latin1");
  const asLF = s.replace(/\r\n/g, "\n");
  if (asLF !== s && blobHash(Buffer.from(asLF, "latin1")) === want) {
    // Working tree is CRLF, blob is LF.
    return { hash: raw, eolOnly: true };
  }
  const asCRLF = asLF.replace(/\n/g, "\r\n");
  if (asCRLF !== s && blobHash(Buffer.from(asCRLF, "latin1")) === want) {
    // Working tree is LF, blob is CRLF.
    return { hash: raw, eolOnly: true };
  }
  return { hash: raw, eolOnly: false };
}

// Walk the working tree, mirroring what a `git add -A` would consider.
const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  ".output",
  ".vinxi",
  ".wrangler",
  ".tanstack",
]);
const workFiles = [];
(function walk(dir) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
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
const eolOnly = [];
const identical = [];
for (const p of tracked) {
  const full = join(root, p);
  if (!existsSync(full)) continue;
  let buf;
  try {
    buf = readFileSync(full);
  } catch {
    continue;
  }
  const c = classify(p, buf);
  if (c.hash === headHash.get(p)) identical.push(p);
  else if (c.eolOnly) eolOnly.push({ path: p, bytes: buf.length });
  else modified.push({ path: p, bytes: buf.length });
}

const deleted = tracked.filter((p) => !workSet.has(p));

// Respect .gitignore. An earlier version listed every file that git had never
// tracked, including ones the new ignore rules deliberately exclude, which made
// the "248 untracked" number look alarming and hid what a `git add -A` would
// actually stage. `git check-ignore --stdin` answers for a batch of paths in one
// call and, unlike status/add, does not take .git\index.lock.
const candidates = workFiles.filter((f) => !headHash.has(f.rel));
let ignoredSet = new Set();
try {
  const out = git(["check-ignore", "--stdin"], candidates.map((f) => f.rel).join("\n"));
  ignoredSet = new Set(lines(out));
} catch {
  // No .gitignore, or an old git without check-ignore --stdin: fall back to
  // listing everything, which is the previous behaviour.
}
const untracked = candidates.filter((f) => !ignoredSet.has(f.rel));

// ---------------------------------------------------------------- machine mode
// --value KEY prints ONE line, the value alone. This is the only form a .bat should
// read a number from, and it is the same contract push-preflight.mjs uses: a number
// the batch needs for a DECISION travels as an exit code, a number it needs to PRINT
// travels as a single line, and neither depends on findstr or type working inside a
// `for /f`, which is the shape that silently returned empty when simulated.
const VALUE_KEYS = new Set(["COUNT_MODIFIED", "COUNT_DELETED", "COUNT_NEW", "COUNT_EOL_ONLY", "COUNT_TOTAL"]);
if (VALUE_MODE) {
  const key = argv[argv.indexOf("--value") + 1] || "";
  if (!VALUE_KEYS.has(key)) {
    console.log(`unknown value key "${key}"; one of: ${[...VALUE_KEYS].join(", ")}`);
    process.exit(6);
  }
  console.log(
    key === "COUNT_MODIFIED" ? String(modified.length)
    : key === "COUNT_DELETED" ? String(deleted.length)
    : key === "COUNT_NEW" ? String(untracked.length)
    : key === "COUNT_EOL_ONLY" ? String(eolOnly.length)
    : String(modified.length + deleted.length + untracked.length),
  );
  process.exit(0);
}

// --count prints the bare KEY=value block and answers, by EXIT CODE, the question
// PULL_PUSH.bat actually needs: "would a commit here capture anything?"
// BARE "KEY=value" on its own line, unprefixed, for the same reason as above.
if (COUNT_MODE) {
  console.log(`COUNT_MODIFIED=${modified.length}`);
  console.log(`COUNT_DELETED=${deleted.length}`);
  console.log(`COUNT_NEW=${untracked.length}`);
  // Line-ending-only files are reported but NOT counted: committing them stores the
  // blob git already has. Counting them would let 21 no-op files pose as work.
  console.log(`COUNT_EOL_ONLY=${eolOnly.length}`);
  const total = modified.length + deleted.length + untracked.length;
  console.log(`COUNT_TOTAL=${total}`);
  if (total === 0) {
    console.log("COUNT_REASON nothing differs from HEAD - a commit here would create no commit");
    process.exit(4);
  }
  process.exit(0);
}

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

// Line-ending-only differences are reported separately and NOT counted as modified.
// Committing them changes nothing: git applies the same conversion on the way in, so
// the blob it stores is already the blob these files would produce. Listing them as
// MODIFIED is what made a 2-file change look like a 36-file change.
if (eolOnly.length) {
  console.log(
    `\nTracked files whose CONTENT is identical to HEAD, differing only in line endings: ${eolOnly.length}`,
  );
  for (const m of eolOnly.slice(0, 20)) console.log(`  ~  ${m.path}`);
  if (eolOnly.length > 20) console.log(`  ... and ${eolOnly.length - 20} more`);
  console.log(
    "  No text differs in these files. They are listed separately so a small edit is not",
  );
  console.log(
    "  mistaken for a large one - on 2026-12-09 this tool called 34 files MODIFIED where",
  );
  console.log("  only 2 had any text change, and git itself listed 22.");
  console.log(
    "  Whether committing them rewrites the stored blob depends on what git is told to do:",
  );
  console.log(
    "    a text/eol rule in .gitattributes wins outright (*.bat and *.ps1 have eol=crlf here);",
  );
  console.log(
    "    otherwise core.autocrlf=true normalises them and the blobs stay as they already are,",
  );
  console.log(
    "    while core.autocrlf=false stores these bytes and this commit does rewrite them.",
  );
  console.log(
    `  Read yours with: git config --get core.autocrlf   (this tool saw: ${autocrlf || "not set / not readable from here"})`,
  );
}

console.log(`\nTracked files DELETED from the working tree: ${deleted.length}`);
for (const d of deleted) console.log(`  D  ${d}`);

console.log(
  `\nFiles git has NEVER tracked, that a \`git add -A\` WOULD stage: ${untracked.length}`,
);
for (const u of untracked) {
  let size = 0;
  try {
    size = statSync(u.full).size;
  } catch {}
  console.log(`  ?  ${u.rel}  (${human(size)})`);
}

const ignored = candidates.filter((f) => ignoredSet.has(f.rel));
let ignoredBytes = 0;
for (const g of ignored) {
  try {
    ignoredBytes += statSync(g.full).size;
  } catch {}
}
console.log(`\nExcluded by .gitignore: ${ignored.length} file(s), about ${human(ignoredBytes)}`);
for (const g of ignored.slice(0, 12))
  console.log(`  !  ${g.rel}  (${human(statSync(g.full).size)})`);
if (ignored.length > 12) console.log(`  ... and ${ignored.length - 12} more`);
if (ignored.length) {
  console.log("  These are the backup archives and tool scratch. They stay on disk as your");
  console.log("  recovery copies and are not pushed. Force one in with: git add -f <path>");
}

const oversized = untracked.filter((u) =>
  /backups|\.zip$|\.tar\.gz$|screenshot|\.png$/i.test(u.rel),
);
console.log("\nOversized files a blind `git add -A` would still stage:");
if (oversized.length === 0) {
  console.log("  none - .gitignore covers the backup archives");
} else {
  let total = 0;
  for (const r of oversized) {
    try {
      total += statSync(r.full).size;
    } catch {}
  }
  console.log(`  ${oversized.length} file(s), about ${human(total)} total`);
  for (const r of oversized.slice(0, 25)) console.log(`     ${r.rel}`);
  if (oversized.length > 25) console.log(`     ... and ${oversized.length - 25} more`);
  console.log("  Review these before committing - they go to GitHub AND into Lovable.");
}

console.log("\nReminder: this tool never runs git status, git add, git commit, git push or");
console.log("git diff. Those all take .git\\index.lock, which this mount cannot delete.");
process.exit(0);
