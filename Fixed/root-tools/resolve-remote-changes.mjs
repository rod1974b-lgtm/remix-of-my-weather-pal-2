/**
 * resolve-remote-changes.mjs
 *
 * WHY THIS EXISTS
 *   On 2026-12-09 `git push origin main` was rejected with
 *       ! [rejected]  main -> main (fetch first)
 *   i.e. GitHub's main has commits this machine does not have - Lovable commits to the
 *   same branch. Every push helper in this repo runs a bare `git push`, so none of them
 *   can get past that. What is needed is: bring the remote commits in, keep OUR version
 *   wherever both sides edited the same file (the Dec 8-9 audit work is the newer work),
 *   record what that overrode, and only then push.
 *
 *   "Ours wins" is a blunt instrument, so this tool makes the damage visible: Lovable's
 *   side of every touched file is snapshotted BEFORE anything is merged, and the final
 *   report splits the remote's changes into ACCEPTED (kept) and OVERRIDDEN (dropped).
 *   Nothing disappears without being written down.
 *
 * SUBCOMMANDS
 *   prepare <repo> <outDir>   READ-ONLY preview. No index, no working-tree change.
 *       ahead/behind, the incoming commits, the files they touched, and - via
 *       `git merge-tree <base> <ours> <theirs>` - exactly which paths will conflict.
 *       Snapshots both sides into <outDir>\incoming and <outDir>\ours, plus
 *       <outDir>\CONFLICTS_PREVIEW.txt.
 *   resolve <repo>            Run AFTER `git merge --no-commit -X ours origin/main`.
 *       -X ours settles content conflicts but leaves modify/delete conflicts sitting in
 *       the index, and `git commit` then refuses. This finishes it the way "ours wins"
 *       means: keep our modified version, keep our deletion.
 *   report <repo> <outDir>    Run after the merge commit. ACCEPTED vs OVERRIDDEN.
 *
 * GIT SAFETY (this folder is a Windows mount the sandbox cannot clean)
 *   `prepare` and `report` use only read-only git: show-ref, rev-parse, merge-base,
 *   rev-list, log, diff between two commits, merge-tree, show. Each was verified not to
 *   create .git\index.lock. `git status` and `git add/commit/merge` are index commands;
 *   they appear only in `resolve`, which is meant for the user's own cmd.exe.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const [, , mode, repoArg, outArg] = process.argv;
if (!mode || !repoArg) {
  console.error(
    "usage: node resolve-remote-changes.mjs prepare|resolve|report <repoRoot> [outDir]",
  );
  process.exit(2);
}
const repo = resolve(repoArg);

/**
 * Always returns { ok, out }. Returning a bare string on success is what broke the first
 * version: callers wrote `git([...], true).out`, which is undefined on success, so a
 * merge git had openly declared failed was reported as "UNMERGED 0" and the script
 * approved a commit that git then refused.
 */
function git(args, allowFail = false) {
  try {
    const out = execFileSync("git", args, {
      cwd: repo,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    return { ok: true, out: typeof out === "string" ? out : "" };
  } catch (e) {
    if (!allowFail) throw e;
    const text = [e.stdout, e.stderr, e.message]
      .map((x) => (Buffer.isBuffer(x) ? x.toString("utf8") : typeof x === "string" ? x : ""))
      .join(" ")
      .trim();
    return { ok: false, out: text };
  }
}
function lines(s) {
  return String(s || "")
    .split(/\r?\n/)
    .filter((l) => l.trim() !== "");
}
function unmergedPaths() {
  // `git ls-files -u` is the authoritative list of unmerged index entries. An earlier
  // version used `git diff --diff-filter=U`, which returned nothing on a real conflicted
  // merge - so the conflicts were left in place. Do not switch back to diff for this.
  const r = git(["ls-files", "-u"], true);
  const map = new Map();
  for (const l of lines(r.out)) {
    // <mode> <sha> <stage>\t<path>   stage: 1 base, 2 ours, 3 theirs
    const m = /^(\S+) ([0-9a-f]{40}) (\d)\t([\s\S]*)$/.exec(l);
    if (!m) continue;
    if (!map.has(m[4])) map.set(m[4], new Set());
    map.get(m[4]).add(Number(m[3]));
  }
  return map;
}

// ---------------------------------------------------------------- prepare
if (mode === "prepare") {
  const outDir = outArg ? resolve(outArg) : null;
  if (outDir) {
    mkdirSync(join(outDir, "incoming"), { recursive: true });
    mkdirSync(join(outDir, "ours"), { recursive: true });
  }

  const ref = git(["show-ref", "--verify", "refs/remotes/origin/main"], true);
  if (!ref.ok) {
    // STATE lines are machine-readable on purpose: PULL_REBASE_PUSH.bat reads them with
    // findstr/for /f to decide which stage to run next. The human lines are for you.
    console.log("STATE NO_REMOTE_REF");
    console.log("NO_REMOTE_REF  refs/remotes/origin/main is not known yet - run: git fetch origin");
    process.exit(0);
  }

  const ours = git(["rev-parse", "HEAD"]).out.trim();
  const theirs = git(["rev-parse", "refs/remotes/origin/main"]).out.trim();
  const baseRes = git(["merge-base", "HEAD", "refs/remotes/origin/main"], true);
  if (!baseRes.ok) {
    console.log("STATE NO_COMMON_BASE");
    console.log("NO_COMMON_BASE  HEAD and origin/main share no history - do NOT auto-merge.");
    process.exit(1);
  }
  const base = baseRes.out.trim();

  const ahead = Number(git(["rev-list", "--count", "refs/remotes/origin/main..HEAD"]).out.trim());
  const behind = Number(git(["rev-list", "--count", "HEAD..refs/remotes/origin/main"]).out.trim());

  console.log(`OUR_HEAD    ${ours}`);
  console.log(`THEIRS      ${theirs}`);
  console.log(`MERGE_BASE  ${base}`);
  console.log(`AHEAD       ${ahead}  (local commits GitHub does not have)`);
  console.log(`BEHIND      ${behind}  (GitHub commits we do not have)`);

  // STATE is written for EVERY outcome, including behind=0. An earlier version
  // returned early here, so PULL_PUSH.bat read the STATE.txt left over from the
  // PREVIOUS run - a stale behind=2 - and ran a merge that git answered
  // "Already up to date". That is a success, but the script had no way to know.
  const state = { ourHead: ours, theirHead: theirs, mergeBase: base, ahead, behind };

  if (behind === 0) {
    console.log(
      "INCOMING    none - origin/main is already inside our history, a plain push is enough.",
    );
    state.conflicts = 0;
    state.autoAccepted = 0;
    console.log(
      "STATE " +
        Object.entries(state)
          .map(([k, v]) => `${k}=${v}`)
          .join(" "),
    );
    if (outDir) {
      mkdirSync(outDir, { recursive: true });
      writeFileSync(
        join(outDir, "STATE.txt"),
        Object.entries(state)
          .map(([k, v]) => `${k}=${v}`)
          .join("\r\n") + "\r\n",
      );
      // Replace any preview from an earlier run so it cannot be mistaken for this one.
      writeFileSync(
        join(outDir, "CONFLICTS_PREVIEW.txt"),
        `merge base      ${base}\r\nour HEAD        ${ours}\r\norigin/main     ${theirs}\r\n\r\nNothing to merge - origin/main is already an ancestor of our HEAD.\r\n`,
      );
    }
    process.exit(0);
  }

  console.log("INCOMING_COMMITS");
  for (const l of lines(
    git(["log", "--oneline", "--no-merges", "HEAD..refs/remotes/origin/main"]).out,
  )) {
    console.log(`  ${l}`);
  }
  console.log("INCOMING_FILES");
  for (const l of lines(git(["diff", "--name-status", base, "refs/remotes/origin/main"]).out)) {
    console.log(`  ${l}`);
  }

  // Conflict preview. The pre-2.19 `git merge-tree <base> <ours> <theirs>` form writes
  // to stdout only - no index, no working tree, no objects. Entry headers start at
  // column 0; the indented lines underneath name each side's blob and the path.
  const mt = git(["merge-tree", base, "HEAD", "refs/remotes/origin/main"]).out;
  const entries = [];
  let cur = null;
  for (const l of mt.split(/\r?\n/)) {
    const head =
      /^(changed in both|removed in local|removed in remote|added in both|added in remote|added in local|simple merge)\b/.exec(
        l,
      );
    if (head) {
      cur = { kind: head[1], path: null };
      entries.push(cur);
      continue;
    }
    const d = /^\s+(base|our|their)\s+\S+\s+([0-9a-f]{40})\s+(\S+)$/.exec(l);
    if (d && cur && !cur.path) cur.path = d[3];
  }
  // "added in remote" with no overlap on our side is not a conflict - merge takes it.
  const conflicts = entries.filter(
    (e) =>
      e.path &&
      (e.kind === "changed in both" ||
        e.kind === "added in both" ||
        e.kind === "removed in local" ||
        e.kind === "removed in remote"),
  );
  const autoAccepted = entries.filter((e) => e.path && e.kind === "added in remote");

  console.log(`CONFLICTS   ${conflicts.length}`);
  for (const c of conflicts) console.log(`  ${c.kind.padEnd(18)} ${c.path}`);
  if (autoAccepted.length) {
    console.log(`AUTO_ACCEPTED_FROM_REMOTE ${autoAccepted.length}`);
    for (const c of autoAccepted) console.log(`  added  ${c.path}`);
  }

  // Machine-readable state, consumed by PULL_REBASE_PUSH.bat stage by stage. Written to
  // stdout as well so a human running this by hand sees the same numbers.
  //
  // Named `finalState`, not `state`. The `const state` declared earlier in this function
  // (the behind==0 path) made this a SyntaxError - "Identifier 'state' has already been
  // declared" - which kills the WHOLE file at parse time, so the helper produced no output
  // at all and PULL_PUSH.bat fell back to whatever STATE.txt the previous run left behind.
  // The duplicate was introduced by the very fix meant to stop that: the behind==0 path
  // gained its own state object and nobody re-checked that the name was already taken.
  // A syntax error is invisible to a .bat wrapper, which only sees "no STATE file".
  const finalState = {
    ourHead: ours,
    theirHead: theirs,
    mergeBase: base,
    ahead,
    behind,
    conflicts: conflicts.length,
    autoAccepted: autoAccepted.length,
  };
  console.log(
    "STATE " +
      Object.entries(finalState)
        .map(([k, v]) => `${k}=${v}`)
        .join(" "),
  );
  if (outDir) {
    writeFileSync(
      join(outDir, "STATE.txt"),
      Object.entries(finalState)
        .map(([k, v]) => `${k}=${v}`)
        .join("\r\n") + "\r\n",
    );
  }

  if (outDir) {
    const safeName = (p) => p.replace(/[\\/]/g, "__");
    const rows = [];
    for (const c of conflicts) {
      const t = git(["show", `refs/remotes/origin/main:${c.path}`], true);
      const o = git(["show", `HEAD:${c.path}`], true);
      // A modify/delete conflict legitimately has a side with no blob; that is not an error.
      if (t.ok) writeFileSync(join(outDir, "incoming", safeName(c.path)), t.out);
      else
        writeFileSync(
          join(outDir, "incoming", safeName(c.path) + ".DELETED-BY-REMOTE.txt"),
          `origin/main does not contain ${c.path}\n`,
        );
      if (o.ok) writeFileSync(join(outDir, "ours", safeName(c.path)), o.out);
      else
        writeFileSync(
          join(outDir, "ours", safeName(c.path) + ".DELETED-BY-US.txt"),
          `our HEAD does not contain ${c.path}\n`,
        );
      rows.push(`  ${c.kind}  ${c.path}`);
    }
    // Snapshot every remote-only change too, so a Lovable feature is always retrievable.
    for (const l of lines(git(["diff", "--name-status", base, "refs/remotes/origin/main"]).out)) {
      const p = l.split("\t").pop();
      const t = git(["show", `refs/remotes/origin/main:${p}`], true);
      if (t.ok) writeFileSync(join(outDir, "incoming", safeName(p)), t.out);
    }
    writeFileSync(
      join(outDir, "CONFLICTS_PREVIEW.txt"),
      [
        `merge base      ${base}`,
        `our HEAD        ${ours}`,
        `origin/main     ${theirs}`,
        `ahead ${ahead} / behind ${behind}`,
        ``,
        `Edited on BOTH sides - the merge keeps OUR version of each:`,
        ...(rows.length ? rows : ["  (none)"]),
        ``,
        `incoming\\  Lovable's version of every file it touched`,
        `ours\\      our version of the conflicted files, so you can diff them by hand`,
        ``,
        `If something you expected Lovable to have fixed is missing from the app after this,`,
        `it is in incoming\\ - copy the part you want back into the real file.`,
      ].join("\r\n"),
    );
    console.log(`REPORT_DIR  ${outDir}`);
  }
  process.exit(0);
}

// ---------------------------------------------------------------- resolve
if (mode === "resolve") {
  const map = unmergedPaths();
  const paths = [...map.keys()];
  console.log(`UNMERGED ${paths.length}`);
  const stuck = [];
  for (const p of paths) {
    const stages = [...map.get(p)].sort().join(",");
    if (map.get(p).has(2)) {
      // Stage 2 = our version is in the index. Take it, whatever the remote did.
      const r = git(["checkout", "--ours", "--", p], true);
      if (!r.ok) {
        stuck.push(`${p} :: checkout --ours failed: ${r.out}`);
        continue;
      }
      const a = git(["add", "--", p], true);
      if (!a.ok) {
        stuck.push(`${p} :: git add failed: ${a.out}`);
        continue;
      }
      console.log(`  kept our content   ${p}   (stages ${stages})`);
    } else {
      // Only the remote's version exists: we deleted the file, or only they edited it
      // after a delete. "Ours wins" means our deletion stands; the remote edit is
      // reported by `report` as overridden.
      const r = git(["rm", "-q", "--ignore-unmatch", "--", p], true);
      if (!r.ok) {
        stuck.push(`${p} :: git rm failed: ${r.out}`);
        continue;
      }
      console.log(`  kept our deletion  ${p}   (stages ${stages})`);
    }
  }
  const still = [...unmergedPaths().keys()];
  console.log(`STILL_UNMERGED ${still.length}`);
  for (const s of stuck) console.log(`  FAILED ${s}`);
  for (const p of still) console.log(`  UNRESOLVED ${p}`);
  process.exit(still.length || stuck.length ? 1 : 0);
}

// ---------------------------------------------------------------- report
if (mode === "report") {
  const outDir = outArg ? resolve(outArg) : null;
  const head = git(["rev-parse", "HEAD"]).out.trim();
  const parents = lines(git(["rev-list", "--parents", "-n", "1", head]).out)[0].split(/\s+/);
  const p1 = parents[1]; // our side, before the merge
  const p2 = parents[2]; // origin/main
  if (!p1 || !p2) {
    console.log(
      `NOT_A_MERGE_COMMIT  ${head} has ${Math.max(parents.length - 1, 0)} parent(s) - nothing to report.`,
    );
    process.exit(0);
  }
  const accepted = lines(git(["diff", "--name-status", p1, head]).out);
  const overridden = lines(git(["diff", "--name-status", head, p2]).out);
  const report = [
    `Merge commit   ${head}`,
    `  parent 1 (our work)     ${p1}`,
    `  parent 2 (origin/main)  ${p2}`,
    ``,
    `ACCEPTED FROM LOVABLE - ${accepted.length} file(s) that are now in our tree because we had not touched them:`,
    ...(accepted.length ? accepted.map((l) => `  ${l}`) : ["  (none)"]),
    ``,
    `OVERRIDDEN - ${overridden.length} file(s) where GitHub still holds text we did not take.`,
    `Every Lovable edit you expected to see is in this list. Recover it with:`,
    `    git show ${p2.slice(0, 9)}:<path>`,
    `or open the snapshot in CONFLICTS_PREVIEW.txt\\incoming.`,
    ...(overridden.length ? overridden.map((l) => `  ${l}`) : ["  (none)"]),
  ].join("\r\n");
  console.log(report);
  if (outDir) {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, "PULL_RESULT.txt"), report);
    console.log(`WROTE ${join(outDir, "PULL_RESULT.txt")}`);
  }
  process.exit(0);
}

console.error(`unknown mode "${mode}"`);
process.exit(2);
