/**
 * audit_bats.mjs — structural audit of every .bat in the project.
 * Checks line endings (cmd.exe needs CRLF), BOM, non-ASCII, label/goto
 * resolution, paren balance, paren POSITION inside blocks, and tool flags that
 * current tooling rejects. Exit code 1 if any audited file has a structural issue.
 *
 * 2026-12-11: the paren POSITION check was added, and it is the important one.
 * The user ran VERIFY_ROOT.bat and cmd.exe stopped at stage [1b/8] with
 *   "would was unexpected at this time."
 * Stages 2-8 never ran. This audit had reported that exact file as
 *   "no structural issues detected"
 * because it only looked at TOTAL paren balance. Line 139's echo carried a self-balanced
 * "(what CI and Lovable build)", so the totals were 0 while cmd mis-closed the block and
 * handed the leftover word back to the parser. Balance is necessary, not sufficient.
 * See paren_check.mjs for the full explanation and its own self-test.
 */
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/* paren_check.mjs carries the paren-POSITION detector. Imported defensively: this audit has a
 * history of crashing (a hardcoded mount path) instead of reporting, and a missing sibling must
 * not turn a working audit into a stack trace. If it is gone, the audit says so and exits 1. */
let parenAnalyse = null;
let discoverBats = null;
let EXPECTED_BATS = null;
try {
  ({
    analyse: parenAnalyse,
    discoverBats,
    EXPECTED_BATS,
  } = await import("./paren_check.mjs"));
} catch (e) {
  console.log("ERROR: could not load paren_check.mjs - " + e.message);
  console.log("       Without it this audit cannot see paren-in-block defects, which is the class");
  console.log(
    "       of bug that made cmd.exe abort VERIFY_ROOT.bat at stage [1b/8] on 2026-12-11.",
  );
  console.log("       It also cannot discover which .bat files exist, so nothing gets audited.");
  process.exit(1);
}

/* Paths were previously hardcoded to one sandbox session's mount
 * (/sessions/serene-sweet-lamporta93305/mnt/...), which no longer exists, so this
 * audit crashed with EACCES/ENOENT instead of auditing anything.
 *
 * The layouts genuinely differ, so resolve each entry against every plausible base
 * and use the one that exists:
 *   Windows : <repo>\Fixed\tools\audit_bats.mjs -> repo = Fixed's parent, and both
 *             "Fixed/..." and "My weather pal/..." resolve under that repo... except
 *             "My weather pal" IS the repo, so it also resolves one level up.
 *   sandbox : /mnt/Fixed/tools/audit_bats.mjs  -> "My weather pal/..." hangs off /mnt.
 * Trying every base and taking the first hit removes the guesswork. */
const TOOLS = dirname(fileURLToPath(import.meta.url));
const BASES = [resolve(TOOLS, "..", ".."), resolve(TOOLS, ".."), TOOLS];

// Every .bat in the project is listed, so one added later shows up as a MISSING line
// here instead of quietly never being audited.
//
// The root .bat files needed TWO candidate forms each. "My weather pal/..." means
// different things depending on which mount the script ran from, and only the prefixed
// form was ever tried:
//   run from /mnt/Fixed/tools   -> bases are /mnt, /mnt/Fixed   -> hit at /mnt/My weather pal/
//   run from /mnt/My weather pal/Fixed/tools -> bases are /mnt/My weather pal/Fixed,
//          /mnt/My weather pal  -> "My weather pal/BUILD_CHECK.bat" becomes the doubled
//          /mnt/My weather pal/My weather pal/BUILD_CHECK.bat, which does not exist.
// So the exact outcome depended on the cwd you happened to launch from, and the second
// launch mode reported the three real, CRLF-clean root files as MISSING. The summary
// line read "3 missing or empty, 3 with problems" on a tree where nothing was wrong -
// indistinguishable from a genuine defect, which trains you to ignore the tool.
// Strip the repo-name prefix as a fallback and the answer stops depending on cwd.
const REPO = "My weather pal/";

/* 2026-12-17: the hardcoded list is gone. It had 16 entries while the tree shipped
 * 19 live .bat tools, and the three it missed were PUSH_CI_P3.bat,
 * PUSH_WEATHER_DATA.bat and PUSH_I18N_TEST.bat - all three of which turned out to have
 * real defects (hardcoded absolute repo paths, and exit 0 after a refusal). A missing
 * file is invisible to a tool that only looks where someone wrote down to look.
 *
 * The set is now DISCOVERED from disk by paren_check.mjs (shared, so both tools cover
 * identical ground and cannot drift). The EXPECTED list is still consulted, for the
 * opposite job: naming a tool that has disappeared. Discovery finds what is there;
 * EXPECTED proves nothing was lost. */
const inodeKey = (p) => {
  try {
    const st = statSync(p);
    return st.dev + ":" + st.ino;
  } catch {
    return p;
  }
};

const { files: discovered, skippedArchives } = discoverBats();
const seen = new Set(discovered.map(inodeKey));
const rel = [...discovered];

let missingExpected = 0;
for (const label of EXPECTED_BATS) {
  const hit = candidatesFor(label).find((p) => existsSync(p));
  if (!hit) {
    console.log(label);
    console.log("   MISSING - this tool is expected but is not on disk");
    missingExpected++;
    continue;
  }
  // Already found by discovery? Skip. Otherwise add it so it still gets audited.
  const k = inodeKey(hit);
  if (seen.has(k)) continue;
  seen.add(k);
  rel.push(hit);
}

// Under the doubled mount, Fixed also appears as "My weather pal/Fixed/...". Accept
// that spelling too, and drop candidates already tried so nothing is audited twice.
function candidatesFor(label) {
  const forms = [label];
  if (label.startsWith(REPO)) forms.push(label.slice(REPO.length));
  const out = [];
  for (const b of BASES) {
    for (const f of forms) {
      const p = resolve(b, f);
      if (!out.includes(p)) out.push(p);
    }
  }
  return out;
}

let problems = 0;
let missing = 0;
let audited = 0;

problems += missingExpected;

for (const label of rel) {
  /* Discovery hands over absolute paths, which read badly in a report and would be
   * re-resolved against every base. Use them directly; candidatesFor is kept for the
   * EXPECTED labels, which are relative and need the multi-base lookup. */
  const hit = existsSync(label) ? label : candidatesFor(label).find((p) => existsSync(p));

  if (!hit) {
    missing++;
    problems++;
    console.log(label);
    console.log("   MISSING - looked in:");
    for (const c of candidatesFor(label)) console.log(`      ${c}`);
    continue;
  }

  const size = statSync(hit).size;
  if (size === 0) {
    // A zero-byte .bat is the worst failure this audit can find. cmd.exe opens it, runs
    // nothing, and exits 0 - so "the pre-deploy check passed" is indistinguishable from
    // "the pre-deploy check never ran". predeploy-simple.bat sat at 0 bytes from at
    // least 2026-12-06 until it was rewritten on 2026-12-09; the check stays because the
    // same thing can happen again to any file. Reported as a problem, never as "clean".
    missing++;
    problems++;
    console.log(label);
    console.log(`   ZERO BYTES at ${hit}`);
    console.log("   cmd.exe would run nothing and exit 0. Not auditable, and not safe to trust.");
    continue;
  }

  audited++;
  const b = readFileSync(hit);
  const s = b.toString("latin1");
  const crlf = (s.match(/\r\n/g) || []).length;
  const bareLF = (s.match(/(^|[^\r])\n/g) || []).length;
  const bareCR = (s.match(/\r(?!\n)/g) || []).length;
  const bom = b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf;
  const nonAsciiChars = [...new Set(s.match(/[^\x00-\x7F]/g) || [])].map(
    (c) => "U+" + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0"),
  );

  const badFlags = [];
  // Only inspect EXECUTABLE lines - a comment mentioning a removed flag is not a defect.
  const executable = s
    .split(/\r?\n/)
    .filter((l) => {
      const t = l.trim();
      return t && !/^rem\b/i.test(t) && !t.startsWith("::");
    })
    .join("\n");
  if (/--no-warn(?!-ignored)/.test(executable)) badFlags.push("--no-warn (invalid on eslint 9)");
  if (/\beslint\b[^\n]*--no-eslintrc/.test(executable))
    badFlags.push("--no-eslintrc (invalid on eslint 9)");

  /* Labels and gotos come from EXECUTABLE lines only - same rule as the tool-flag
   * check above. Found 2026-12-17: PUSH_I18N_TEST.bat's header explains that the cmd
   * simulator cannot run the single-line form and quotes it:
   *     rem ... cannot execute the single-line "if cond goto :label"
   * Scanning the whole file turned that quoted example into a phantom defect -
   * "unresolved goto: :label" on a script with no such goto - while its real labels
   * were 3 and real gotos 11. A report that invents problems is how you learn to
   * ignore the report, which is the failure mode this whole toolset is fighting. */
  const labels = [...executable.matchAll(/^\s*(:[A-Za-z]\w*)/gm)].map((m) =>
    m[1].toLowerCase(),
  );
  const gotos = [...executable.matchAll(/\bgoto\s+(:[A-Za-z]\w*|[A-Za-z]\w*)/gi)].map((m) =>
    m[1].toLowerCase(),
  );
  // :eof is a cmd builtin (it returns from a CALL), so it needs no label of its own.
  const BUILTIN = [":eof"];
  const unresolved = [...new Set(gotos)].filter((g) => {
    const k = g.startsWith(":") ? g : ":" + g;
    return !labels.includes(k) && !BUILTIN.includes(k);
  });
  const calls = [...executable.matchAll(/\bcall\s+:[A-Za-z]/g)].length;

  // Paren balance, ignoring quoted strings and comment lines.
  let depth = 0;
  let minDepth = 0;
  let badLine = null;
  s.split(/\r\n/).forEach((l, i) => {
    const t = l.trim();
    if (!t || /^rem\b/i.test(t) || t.startsWith("::")) return;
    const u = l.replace(/"[^"]*"/g, '""');
    for (const c of u) {
      if (c === "(") depth++;
      else if (c === ")") depth--;
    }
    if (depth < 0 && !badLine) badLine = `line ${i + 1}: ${t}`;
    minDepth = Math.min(minDepth, depth);
  });

  // Paren POSITION, not just balance. A balanced "( ... )" inside an echo inside an if-block
  // leaves the totals at 0 and is invisible to the balance test above, yet cmd.exe counts those
  // parens and closes the block in the wrong place. That is what aborted VERIFY_ROOT.bat.
  const plines = s.split(/\r\n/);
  const { defects: posDefects, endDepth: posEnd } = parenAnalyse(plines);

  const verdict = [];
  if (bareLF) verdict.push(`BARE-LF x${bareLF} (cmd cannot parse)`);
  if (bareCR) verdict.push(`BARE-CR x${bareCR}`);
  if (bom) verdict.push("UTF-8 BOM");
  if (nonAsciiChars.length) verdict.push("non-ASCII: " + nonAsciiChars.join(" "));
  if (badFlags.length) verdict.push(badFlags.join("; "));
  if (unresolved.length) verdict.push("unresolved goto: " + unresolved.join(","));
  if (depth !== 0) verdict.push(`paren imbalance ${depth}`);
  if (minDepth < 0) verdict.push("paren went negative: " + badLine);
  if (posDefects.length)
    verdict.push(
      `paren-in-block x${posDefects.length} (cmd mis-closes the block; escape as ^( ^)) at line(s) ` +
        posDefects.map((d) => d.line).join(","),
    );
  if (posEnd !== 0) verdict.push(`paren_check: ${posEnd} block(s) left open at end of file`);
  if (verdict.length) problems++;

  console.log(label);
  console.log(`   at ${hit}`);
  console.log(
    `   CRLF=${crlf} bareLF=${bareLF} bareCR=${bareCR} BOM=${bom} labels=${labels.length} gotos=${gotos.length} call:label=${calls}`,
  );
  console.log(
    `   ${verdict.length ? "ISSUES: " + verdict.join(" | ") : "no structural issues detected"}`,
  );
  for (const d of posDefects) {
    console.log(`      line ${d.line}: ${d.note}`);
    console.log(`         ${d.text}`);
  }
}

console.log("---");
/* The counts stay separate on purpose. "N with problems" used to lump together a file
 * that failed a structural check and a file that was simply not there, and after the
 * hardcoded list was replaced by discovery those two have very different meanings:
 * a defect is something to fix in a script you have, a missing EXPECTED entry means a
 * tool is gone from the tree. Keep them apart and the summary stays actionable. */
console.log(
  `discovered ${discovered.length} live .bat(s), audited ${audited}, ` +
    `${missing} empty or unreadable, ${missingExpected} expected tool(s) absent, ` +
    `${problems - missingExpected} with structural problems` +
    (skippedArchives ? ` (${skippedArchives} archived folder(s) skipped)` : ""),
);
process.exit(problems ? 1 : 0);
