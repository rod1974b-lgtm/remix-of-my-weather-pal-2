#!/usr/bin/env node
/*
 * paren_check.mjs - find the .bat lines cmd.exe cannot read.
 *
 * WHY THIS EXISTS (found 2026-12-11)
 *   The user ran Fixed\root-tools\VERIFY_ROOT.bat. It printed stages [1/8] and [1b/8],
 *   then this, and stopped:
 *
 *       [1b/8] Line endings actually on disk in root (report only, nothing written)
 *       would was unexpected at this time.
 *
 *   Nothing after [1b/8] ran. Stages 2-8 - typecheck, lint, prettier, the PWA harnesses,
 *   the negative control, the config guard - produced nothing, and no RESULT line printed.
 *   That run proved nothing about the tree.
 *
 *   Cause: line 139.
 *
 *       if errorlevel 1 (
 *         echo   NOTE - these root files carry CRLF on disk. Their git blobs may already be LF,
 *         echo   so a fresh checkout (what CI and Lovable build) would not show them.
 *         type "%TEMP%\mwp-eol.txt"
 *       ) else (
 *
 *   cmd.exe finds the end of a ( ) block by COUNTING PARENTHESES ACROSS PHYSICAL LINES.
 *   It does not know the text is meant to be a message. "(what CI and Lovable build)" is
 *   read as an opener then a closer, which moves the block boundary onto that line; the
 *   words left over - "would not show them." - are then parsed as a command. "X was
 *   unexpected at this time." is cmd's message for exactly that.
 *
 *   Inside a block, parentheses in echoed text must be escaped: ^( and ^). Outside a block
 *   they are harmless, which is why the same wording in a top-level echo caused no trouble.
 *
 * WHAT COUNTS AS A DEFECT
 *   1. Any unescaped paren that is part of a line's TEXT while a block is open. The block's
 *      own delimiters are excluded: a line whose first non-space character is ')' closes a
 *      block, a command line whose last non-space character is '(' opens one, and ") else ("
 *      does both. Everything else on such a line is text, and text parens inside a block are
 *      what broke this run.
 *   2. An echo line at top level whose text parens are individually unbalanced - e.g. the
 *      trailing "stage 4 (its negative control 2 ... exists)" help text, where the '(' is on
 *      one line and the ')' on another. Whether cmd opens a block there depends on the line,
 *      and the outcome is garbled output either way. Escaping removes the ambiguity.
 *   Parens inside double quotes are not counted - cmd treats a quoted string as one token.
 *   A "for ... in (...) do" clause is structural, not text.
 *   A paren on a rem / :: line is style only: cmd does not treat comment lines as block
 *   delimiters, so it cannot break a run today. It is reported with PAREN_CHECK_STYLES=1.
 *
 * WHY THE EXISTING TOOLS COULD NOT SEE IT
 *   audit_bats.mjs checks only TOTAL paren balance per file and whether depth goes negative.
 *   Line 139 is self-balanced - one '(' and one ')' - so the totals stay 0 and the audit
 *   printed "no structural issues detected" for a file cmd.exe aborts halfway through.
 *   Balance is necessary but not sufficient; POSITION is what matters.
 *
 *   sim_bat.mjs has an echoParenImbalance check (~line 123) but it only reports echoes whose
 *   parens are UNBALANCED, and its block model closes a block at the matching statement, not
 *   at paren depth. A balanced pair inside a block - the case that actually broke - passes
 *   both. That is how "all stages PASS, SIM_EXIT=0" coexisted with a script that dies on a
 *   real PC. Reproduced 2026-12-11: a synthetic file containing exactly the stage 1b shape
 *   ran end to end under sim_bat and printed the offending echo as text.
 *
 * Usage
 *   node paren_check.mjs                       # every .bat this repo ships
 *   node paren_check.mjs <file-or-folder> ...  # your own set
 *   node paren_check.mjs --fix                 # escape them (CRLF preserved)
 *   node paren_check.mjs --selftest            # prove the detector catches the real case
 *   PAREN_CHECK_STYLES=1 node paren_check.mjs  # also list comment-line parens
 *
 * Exit: 0 clean, 1 defects found, 2 nothing to check.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TOOLS = dirname(fileURLToPath(import.meta.url));
// Same multi-base rule as audit_bats.mjs: "Fixed/..." resolves differently depending on which
// folder the script was launched from, and a single hard-coded base made that audit crash.
const BASES = [resolve(TOOLS, "..", ".."), resolve(TOOLS, ".."), TOOLS];
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", ".output", ".vinxi"]);
const REPO = "My weather pal/";

const isComment = (t) => /^rem\b/i.test(t) || t.startsWith("::");
const isEcho = (t) => /^@?echo\b/i.test(t);
const isFor = (t) => /^for\b/i.test(t);

/* Every unescaped ( or ) that is NOT inside double quotes. An odd run of ^ escapes the
 * character after it. Returns [{i, ch}]. */
function bareParens(line) {
  const out = [];
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQ = !inQ;
      continue;
    }
    if (ch !== "(" && ch !== ")") continue;
    if (inQ) continue;
    let n = 0;
    for (let k = i - 1; k >= 0 && line[k] === "^"; k--) n++;
    if (n % 2 === 1) continue;
    out.push({ i, ch });
  }
  return out;
}

/* The paren group right after a for loop's `in` keyword - e.g. in (`dir /b`). Those are part
 * of the command, not text, so they belong in the report only if they are unbalanced. */
function inClauseIndices(line, all) {
  const m = /\bin\b/i.exec(line);
  if (!m) return new Set();
  let j = m.index + 2;
  while (j < line.length && /\s/.test(line[j])) j++;
  const open = all.find((p) => p.i === j && p.ch === "(");
  if (!open) return new Set();
  let d = 0;
  const set = new Set();
  for (const p of all) {
    if (p.i < open.i) continue;
    d += p.ch === "(" ? 1 : -1;
    set.add(p.i);
    if (d === 0) break;
  }
  return d === 0 ? set : new Set();
}

/* Classify one line the way cmd reads it. cmd counts EVERY unquoted, unescaped paren towards
 * the depth of the block it is in - including ones that were meant as message text. That is
 * the whole bug, so depth here uses them all; the report separates them afterwards. */
function classify(line, startDepth) {
  const t = line.trim();
  const all = bareParens(line);
  const comment = isComment(t);
  const echo = isEcho(t);
  const forClause = isFor(t);

  // The block's own delimiters, recognised by position.
  const firstIdx = t ? line.indexOf(t[0]) : -1;
  const lastIdx = t ? line.lastIndexOf(t[t.length - 1]) : -1;
  const structuralClose = all.some((p) => p.i === firstIdx && p.ch === ")");
  // An echo never opens a block - its paren is an argument. cmd and sim_bat agree here.
  const structuralOpen = !echo && all.some((p) => p.i === lastIdx && p.ch === "(");

  // A "for ... in (...) do" group is part of the command, not text.
  const clause = forClause ? inClauseIndices(line, all) : new Set();

  const text = all.filter(
    (p) =>
      !clause.has(p.i) &&
      !(structuralClose && p.i === firstIdx) &&
      !(structuralOpen && p.i === lastIdx),
  );

  const textBalance = text.reduce((d, p) => d + (p.ch === "(" ? 1 : -1), 0);
  let defect = null;
  if (!comment) {
    if (startDepth > 0 && text.length > 0) {
      defect = `${text.length} paren(s) in the text of a line while a block is open (depth ${startDepth}) - cmd counts them and mis-closes the block`;
    } else if (textBalance !== 0 && !structuralOpen && !structuralClose) {
      defect = echo
        ? `unbalanced paren in an echo (${textBalance > 0 ? "opens" : "closes"} a block cmd may or may not honour) - garbled output either way`
        : `paren mid-line in a command - an inline block; cmd's reading depends on the rest of the line. Write one statement per line.`;
    }
  }

  let depth = startDepth;
  if (!comment) for (const p of all) depth += p.ch === "(" ? 1 : -1;
  return { comment, echo, text, defect, depth };
}

export function analyse(lines) {
  const defects = [];
  const styles = [];
  let depth = 0;
  for (let ln = 1; ln <= lines.length; ln++) {
    const line = lines[ln - 1];
    if (!line.trim()) continue;
    const info = classify(line, depth);
    if (info.defect) {
      defects.push({ line: ln, depth, text: line.trim(), note: info.defect });
    } else if (info.comment && info.text.length) {
      styles.push({ line: ln, text: line.trim() });
    }
    if (info.depth < 0) {
      defects.push({
        line: ln,
        depth,
        text: line.trim(),
        note: "closes a block that was never opened - cmd reads this line as unexpected",
      });
      depth = 0;
    } else {
      depth = info.depth;
    }
  }
  return { defects, styles, endDepth: depth };
}

export function fixLines(lines) {
  const out = [];
  let depth = 0;
  let changed = 0;
  for (const line of lines) {
    const info = classify(line, depth);
    if (info.defect && !info.comment && info.text.length) {
      const at = new Set(info.text.map((p) => p.i));
      let next = "";
      for (let i = 0; i < line.length; i++) next += at.has(i) ? "^" + line[i] : line[i];
      if (next !== line) changed++;
      // Re-classify the escaped line so the depth we carry forward is the depth cmd would
      // actually have. Escaped parens count for nothing, so only the real delimiters remain.
      const after = classify(next, depth);
      depth = Math.max(0, after.depth);
      out.push(next);
      continue;
    }
    depth = Math.max(0, info.depth);
    out.push(line);
  }
  return { lines: out, changed };
}

function findFile(label) {
  const forms = [label, ...(label.startsWith(REPO) ? [label.slice(REPO.length)] : [])];
  for (const b of BASES)
    for (const f of forms) {
      const p = resolve(b, f);
      try {
        if (statSync(p).isFile()) return p;
      } catch {
        /* not here */
      }
    }
  return null;
}

/* ---- discovery ------------------------------------------------------------
 * 2026-12-17: both this tool and audit_bats.mjs used to work from a hand-maintained
 * list of .bat paths. That list is how they went blind. The tree shipped 19 current
 * .bat tools; paren_check's list had 15 and audit_bats' had 16. Missing from both:
 *   Fixed/root-tools/PUSH_CI_P3.bat
 *   Fixed/root-tools/PUSH_WEATHER_DATA.bat
 *   Fixed/PUSH_I18N_TEST.bat
 * and paren_check also missed PUSH_CI_PRETTIER_FIX.bat - the newest, most
 * safety-critical script in the repo, which is exactly the file a parse check exists
 * for. A list can only check what someone remembered to add to it, so the default set
 * is now DISCOVERED from disk. The EXPECTED list below is kept for the opposite job:
 * naming a tool that has gone missing, which discovery alone would also hide.
 *
 * Archives are skipped and reported as a count. The frozen tool folders - the
 * tools-fix archives and the dated backup folders - hold copies of older tools;
 * a defect in a frozen copy is not actionable, and mixing their numbers into the
 * summary makes the real count unreadable. */
const ARCHIVE = /^(backups|tools-fix-|tools-zip)/i;

const isDir = (p) => {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
};
const isFile = (p) => {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
};

function repoCandidates() {
  const out = [];
  for (const b of BASES) {
    for (const c of [b, join(b, REPO.replace(/\/$/, ""))]) {
      if (!isDir(c)) continue;
      /* A repo looks like a repo: package.json, or .git, or the Fixed folder.
       * Each marker is tested on its own. Written as one `||` chain inside a single
       * try, the FIRST missing marker throws and the remaining two are never tested -
       * a tree with no package.json but a .git was reported as "not a repo", discovery
       * found 0 files, and audit_bats printed "audited 0 file(s)" for a folder that
       * plainly contained .bat files. Found 2026-12-17 while testing this tool against
       * a two-file fixture. A tool that finds nothing and says nothing is the failure
       * mode this whole toolset exists to avoid. */
      if (!(isFile(join(c, "package.json")) || isDir(join(c, ".git")) || isDir(join(c, "Fixed"))))
        continue;
      let key = c;
      try {
        key = realpathSync(c);
      } catch {
        /* keep the literal path */
      }
      if (!out.some((r) => r.key === key)) out.push({ key, path: c });
    }
  }
  return out.map((r) => r.path);
}

// Exported so audit_bats.mjs audits the identical set instead of its own list.
export function discoverBats() {
  const files = [];
  let skippedArchives = 0;
  const walk = (dir, depth) => {
    if (depth > 12) return;
    let ents;
    try {
      ents = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of ents) {
      const p = join(dir, e.name);
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(e.name)) continue;
        if (ARCHIVE.test(e.name)) {
          skippedArchives++;
          continue;
        }
        walk(p, depth + 1);
      } else if (e.isFile() && /\.bat$/i.test(e.name)) {
        files.push(p);
      }
    }
  };
  /* Dedupe by device + inode, not by realpath.
   * This folder is mounted twice - /mnt/Fixed and /mnt/My weather pal/Fixed are the same
   * directory - and realpath does not know that: on this mount both spellings resolve to
   * themselves, so every file came back twice and the count read 35 for 19 real tools.
   * dev+ino is physical identity, so the same file reached through two mounts collapses
   * while genuinely separate copies stay separate: root's BUILD_CHECK.bat and
   * Fixed/root-tools/BUILD_CHECK.bat are different files with the same contents, and they
   * SHOULD both be audited because they can and do drift. */
  const seen = new Set();
  for (const root of repoCandidates()) {
    walk(root, 0);
  }
  const uniq = [];
  for (const f of files) {
    let key;
    try {
      const st = statSync(f);
      key = st.dev + ":" + st.ino;
    } catch {
      key = f; // unreadable - keep it so it shows up as a problem rather than vanishing
    }
    if (seen.has(key)) continue;
    seen.add(key);
    uniq.push(f);
  }
  return { files: uniq.sort(), skippedArchives };
}

// Tools that must exist. Discovery proves presence; this proves nothing was lost.
export const EXPECTED_BATS = [
  "Fixed/CHECK_TOOL_HEALTH.bat",
  "Fixed/RUN_ALL.bat",
  "Fixed/PUSH_NOW.bat",
  "Fixed/push-ci-cd.bat",
  "Fixed/PUSH_I18N_TEST.bat",
  "Fixed/my-weather-pal-2-main/RUN_ALL_CHECKS.bat",
  "Fixed/my-weather-pal-2-main/predeploy.bat",
  "Fixed/my-weather-pal-2-main/predeploy-simple.bat",
  "Fixed/my-weather-pal-2-main/tsc-check.bat",
  "Fixed/root-tools/BUILD_CHECK.bat",
  "Fixed/root-tools/RUN_DEV.bat",
  "Fixed/root-tools/VERIFY_ROOT.bat",
  "Fixed/root-tools/PULL_PUSH.bat",
  "Fixed/root-tools/PUSH_CI_P3.bat",
  "Fixed/root-tools/PUSH_CI_PRETTIER_FIX.bat",
  "Fixed/root-tools/PUSH_WEATHER_DATA.bat",
  "Fixed/root-tools/tsc-check.bat",
  REPO + "BUILD_CHECK.bat",
  REPO + "RUN_DEV.bat",
  REPO + "tsc-check.bat",
];

/* Returns { files, missingExpected }. The missing count has to travel with the
 * file list: 2026-12-17 proof run found this tool printing
 *   MISSING  Fixed/root-tools/VERIFY_ROOT.bat
 * and then reporting "checked 18 .bat file(s): 0 with parse defects" with exit 0.
 * Naming a missing tool and still exiting green is the exact false pass this
 * toolset exists to prevent - and audit_bats.mjs, which shares the discovery
 * code, did exit 1. The two tools have to agree. */
function collect(targets) {
  const files = [];
  let missingExpected = 0;
  const walk = (dir) => {
    let ents;
    try {
      ents = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of ents) {
      const p = join(dir, e.name);
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) walk(p);
      } else if (e.isFile() && /\.bat$/i.test(e.name)) files.push(p);
    }
  };
  if (!targets.length) {
    const { files: found, skippedArchives } = discoverBats();
    /* EXPECTED_BATS entries resolve through every base, so on the doubled mount a hit
     * often lands on a second spelling of a file discovery already found. Membership is
     * checked by dev+ino - the same physical identity discovery dedupes with - so the
     * count stays 19 instead of reading 35. A MISSING line still fires when a whole tool
     * is gone, which is the check this loop exists for. */
    const have = new Set();
    for (const f of found) {
      try {
        const st = statSync(f);
        have.add(st.dev + ":" + st.ino);
      } catch {
        have.add(f);
      }
    }
    for (const r of EXPECTED_BATS) {
      const hit = findFile(r);
      if (!hit) {
        console.log(`MISSING  ${r}`);
        missingExpected++;
        continue;
      }
      let key;
      try {
        const st = statSync(hit);
        key = st.dev + ":" + st.ino;
      } catch {
        key = hit;
      }
      if (!have.has(key)) files.push(hit);
    }
    files.push(...found);
    if (skippedArchives)
      console.log(
        `(skipped ${skippedArchives} archived folder(s): the frozen tools-fix and backups folders - not live tools)`,
      );
    return { files, missingExpected };
  }
  for (const t of targets) {
    const p = resolve(t);
    try {
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.bat$/i.test(p)) files.push(p);
      else console.log(`NOT A .BAT  ${p}`);
    } catch {
      console.log(`NOT FOUND  ${p}`);
    }
  }
  return { files, missingExpected };
}

/* ---- selftest -------------------------------------------------------------
 * A detector nobody can prove works is a rumour. These fixtures are the exact shapes found
 * in the repo, so a later edit that weakens this tool fails here instead of in the console. */
function selftest() {
  const cases = [
    {
      name: "VERIFY_ROOT.bat stage 1b: balanced parens in an echo inside a block",
      lines: [
        "if errorlevel 1 (",
        "  echo   NOTE - these root files carry CRLF on disk.",
        "  echo   so a fresh checkout (what CI and Lovable build) would not show them.",
        '  type "%TEMP%\\mwp-eol.txt"',
        ") else (",
        "  echo   [PASS] line endings match",
        ")",
      ],
      expect: 1,
    },
    {
      name: "predeploy-simple.bat: echo inside a block",
      lines: [
        "if errorlevel 1 (",
        "    echo [X] Run from project root (package.json not found)",
        "    exit /b 1",
        ")",
      ],
      expect: 1,
    },
    {
      name: "BUILD_CHECK.bat and PUSH_NOW.bat shapes",
      lines: [
        "if errorlevel 1 (",
        "  echo BUILD FAILED. Nothing was pushed.",
        "  echo (that discards commit 4e9d0b2 - edits stay on disk.)",
        ")",
      ],
      expect: 1,
    },
    {
      name: "push-ci-cd.bat shape: paren two levels deep",
      lines: [
        "if exist x (",
        "  if exist y (",
        "    echo GitHub has commits this machine does not have (Lovable pushed to main).",
        "  )",
        ")",
      ],
      expect: 1,
    },
    {
      name: "trailing comma before a block end - not a parse error",
      lines: ["if errorlevel 1 (", "  echo NOTE - this ends with a comma,", "  echo next", ")"],
      expect: 0,
    },
    {
      name: "the same wording at top level is harmless",
      lines: ["echo so a fresh checkout (what CI and Lovable build) would not show them."],
      expect: 0,
    },
    {
      name: "already escaped is clean",
      lines: ["if errorlevel 1 (", "  echo a ^(balanced^) phrase", ")"],
      expect: 0,
    },
    {
      name: "trailing help text: '(' on one line, ')' on another",
      lines: [
        "echo   storage security checks : same script, stage 4 (its negative control 2",
        "echo                             needs node_modules in the sabotaged copy",
        "echo                             only runs where a real install exists)",
      ],
      expect: 2,
    },
    {
      name: "parens inside a quoted path are data",
      lines: ["if exist x (", '  copy /y "a (1).txt" "b.txt"', ")"],
      expect: 0,
    },
    {
      name: "for ... in (...) do is a clause, not text",
      lines: ["if exist x (", "  for /f \"tokens=*\" %%a in ('dir /b') do echo found", ")"],
      expect: 0,
    },
    {
      name: "block closers are not defects",
      lines: ["if exist x (", "  echo one", ") else (", "  echo two", ")", "echo done"],
      expect: 0,
    },
    {
      name: "unbalanced opener inside a block",
      lines: ["if exist x (", "  echo open ( here", ")", "echo after"],
      expect: 1,
    },
  ];
  let pass = 0;
  let fail = 0;
  for (const c of cases) {
    const { defects, endDepth } = analyse(c.lines);
    if (defects.length === c.expect) {
      pass++;
      console.log(`  OK    ${c.name}  (${defects.length} defect(s), endDepth ${endDepth})`);
    } else {
      fail++;
      console.log(`  WRONG ${c.name}  (${defects.length}, expected ${c.expect})`);
      for (const d of defects) console.log(`        line ${d.line}: ${d.text}`);
    }
  }

  // Negative control on the fixer: it must repair the real case, and must not rewrite a
  // single line that was already safe.
  const bad = [
    "if errorlevel 1 (",
    "  echo so a fresh checkout (what CI and Lovable build) would not show them.",
    '  type "%TEMP%\\mwp-eol.txt"',
    ") else (",
    "  echo [PASS] fine",
    ")",
  ];
  const r = fixLines(bad);
  const after = analyse(r.lines);
  const wanted = "  echo so a fresh checkout ^(what CI and Lovable build^) would not show them.";
  if (after.defects.length === 0 && r.lines[1] === wanted && r.changed === 1) {
    pass++;
    console.log("  OK    fixer repairs the stage 1b shape; 0 defects afterwards, 1 line changed");
  } else {
    fail++;
    console.log(
      `  WRONG fixer did not repair the shape (${r.changed} changed, ${after.defects.length} defects after)`,
    );
    for (const l of r.lines) console.log("        " + l);
    for (const d of after.defects) console.log(`        still bad: line ${d.line}: ${d.note}`);
  }
  const safe = [
    "echo top level (phrase) here",
    "if exist x (",
    '  copy "a (1).txt" "b.txt"',
    "  for /f %%a in ('dir /b') do echo found",
    ") else (",
    "  echo other",
    ")",
  ];
  const g = fixLines(safe);
  if (g.changed === 0) {
    pass++;
    console.log("  OK    fixer leaves safe lines untouched");
  } else {
    fail++;
    console.log(`  WRONG fixer rewrote ${g.changed} safe line(s)`);
    for (let i = 0; i < safe.length; i++)
      if (safe[i] !== g.lines[i]) console.log(`        ${safe[i]}  ->  ${g.lines[i]}`);
  }
  console.log(`---\nselftest ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

/* ---- main ---------------------------------------------------------------
 * Guarded so audit_bats.mjs can `import { analyse } from "./paren_check.mjs"`.
 * Without this guard, importing the detector would run a report and call process.exit. */
export function main(argvIn) {
  const argv = argvIn || process.argv.slice(2);
  if (argv.includes("--selftest")) selftest();
  const doFix = argv.includes("--fix");
  const { files, missingExpected } = collect(argv.filter((a) => !a.startsWith("--")));
  if (!files.length) {
    console.log("no .bat files found - nothing checked");
    process.exit(2);
  }

  let bad = 0;
  let escaped = 0;
  for (const f of files) {
    const raw = readFileSync(f);
    if (raw.length === 0) {
      bad++;
      console.log(`\n${f}\n   ZERO BYTES - cmd.exe runs nothing and exits 0.`);
      continue;
    }
    const text = raw.toString("latin1");
    const bareLF = (text.match(/(^|[^\r])\n/g) || []).length;
    const bareCR = (text.match(/\r(?!\n)/g) || []).length;
    const bom = raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf;
    const lines = text.split("\r\n");
    const { defects, styles, endDepth } = analyse(lines);

    if (defects.length || endDepth !== 0 || bareLF || bom) {
      bad++;
      console.log(`\n${f}`);
      if (bareLF) console.log(`   BARE-LF x${bareLF} - cmd.exe cannot parse an LF-only batch file`);
      if (bareCR) console.log(`   bare CR x${bareCR}`);
      if (bom) console.log("   UTF-8 BOM");
      if (endDepth !== 0) console.log(`   file ends with ${endDepth} block(s) still open`);
      for (const d of defects) {
        console.log(`   line ${d.line}: ${d.note}`);
        console.log(`      ${d.text}`);
      }
      if (doFix) {
        const r = fixLines(lines);
        writeFileSync(f, Buffer.from(r.lines.join("\r\n"), "latin1"));
        escaped += r.changed;
        const re = analyse(readFileSync(f).toString("latin1").split("\r\n"));
        const clean = re.defects.length === 0 && re.endDepth === 0;
        console.log(
          `   -> escaped ${r.changed} line(s); re-check: ${re.defects.length} defect(s), endDepth ${re.endDepth} ${clean ? "[OK]" : "[STILL BROKEN]"}`,
        );
        if (!clean) process.exit(1);
      }
    }
    if (styles.length && process.env.PAREN_CHECK_STYLES) {
      console.log(`\n${f}  comment-line parens (style only, cmd ignores these)`);
      for (const s of styles) console.log(`   line ${s.line}: ${s.text}`);
    }
  }

  console.log("---");
  console.log(
    `checked ${files.length} .bat file(s): ${bad} with parse defects, ${missingExpected} expected tool(s) absent${doFix ? `, ${escaped} line(s) escaped` : ""}. Proof: node paren_check.mjs --selftest`,
  );
  // A tool that should be here and is not IS a failure, even though nothing on disk
  // failed to parse. Exit 0 here would let "18 files, all clean" stand for a tree
  // missing one of its scripts.
  process.exit(bad || missingExpected ? 1 : 0);
}

// Only run when executed directly, so audit_bats.mjs can import analyse()/fixLines() safely.
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main();
}
