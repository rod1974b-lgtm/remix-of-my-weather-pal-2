/**
 * audit_bats.mjs — structural audit of every .bat in the project.
 * Checks line endings (cmd.exe needs CRLF), BOM, non-ASCII, label/goto
 * resolution, paren balance, and tool flags that current tooling rejects.
 * Exit code 1 if any audited file has a structural issue.
 */
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
const rel = [
  "Fixed/RUN_ALL.bat",
  "Fixed/PUSH_NOW.bat",
  "Fixed/push-ci-cd.bat",
  "Fixed/my-weather-pal-2-main/RUN_ALL_CHECKS.bat",
  "Fixed/my-weather-pal-2-main/predeploy.bat",
  "Fixed/my-weather-pal-2-main/predeploy-simple.bat",
  "Fixed/my-weather-pal-2-main/tsc-check.bat",
  "Fixed/root-tools/BUILD_CHECK.bat",
  "Fixed/root-tools/RUN_DEV.bat",
  "Fixed/root-tools/VERIFY_ROOT.bat",
  "Fixed/root-tools/PULL_PUSH.bat",
  "Fixed/root-tools/tsc-check.bat",
  REPO + "BUILD_CHECK.bat",
  REPO + "RUN_DEV.bat",
  REPO + "tsc-check.bat",
];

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

for (const label of rel) {
  const candidates = candidatesFor(label);
  const hit = candidates.find((p) => existsSync(p));

  if (!hit) {
    missing++;
    problems++;
    console.log(label);
    console.log("   MISSING - looked in:");
    for (const c of candidates) console.log(`      ${c}`);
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

  const labels = [...s.matchAll(/^\s*(:[A-Za-z]\w*)/gm)].map((m) => m[1].toLowerCase());
  const gotos = [...s.matchAll(/\bgoto\s+(:[A-Za-z]\w*|[A-Za-z]\w*)/gi)].map((m) =>
    m[1].toLowerCase(),
  );
  // :eof is a cmd builtin (it returns from a CALL), so it needs no label of its own.
  const BUILTIN = [":eof"];
  const unresolved = [...new Set(gotos)].filter((g) => {
    const k = g.startsWith(":") ? g : ":" + g;
    return !labels.includes(k) && !BUILTIN.includes(k);
  });
  const calls = [...s.matchAll(/\bcall\s+:[A-Za-z]/g)].length;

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

  const verdict = [];
  if (bareLF) verdict.push(`BARE-LF x${bareLF} (cmd cannot parse)`);
  if (bareCR) verdict.push(`BARE-CR x${bareCR}`);
  if (bom) verdict.push("UTF-8 BOM");
  if (nonAsciiChars.length) verdict.push("non-ASCII: " + nonAsciiChars.join(" "));
  if (badFlags.length) verdict.push(badFlags.join("; "));
  if (unresolved.length) verdict.push("unresolved goto: " + unresolved.join(","));
  if (depth !== 0) verdict.push(`paren imbalance ${depth}`);
  if (minDepth < 0) verdict.push("paren went negative: " + badLine);
  if (verdict.length) problems++;

  console.log(label);
  console.log(`   at ${hit}`);
  console.log(
    `   CRLF=${crlf} bareLF=${bareLF} bareCR=${bareCR} BOM=${bom} labels=${labels.length} gotos=${gotos.length} call:label=${calls}`,
  );
  console.log(
    `   ${verdict.length ? "ISSUES: " + verdict.join(" | ") : "no structural issues detected"}`,
  );
}

console.log("---");
console.log(`audited ${audited} file(s), ${missing} missing or empty, ${problems} with problems`);
process.exit(problems ? 1 : 0);
