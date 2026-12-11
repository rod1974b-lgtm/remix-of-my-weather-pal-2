#!/usr/bin/env node
/*
 * normalize-eol.mjs - make a tree's line endings match what git stores and what
 * prettier expects, or report the ones that do not.
 *
 * WHY THIS EXISTS
 *   On 2026-12-10 VERIFY_ROOT.bat reported "2577 eslint errors" in root. 2,570 of
 *   them were a single rule, prettier/prettier, and the entire cause was CRLF: ten
 *   files on disk ended lines with CR+LF while prettier wants LF, so it demanded an
 *   "Insert \n" at the end of every single line. The git blobs for those same files
 *   were already LF - `git show HEAD:src/server.ts` is clean - so CI on a fresh
 *   checkout never saw a single one of those errors, and Lovable never saw them
 *   either. Three rounds of "lint is clean" had been measured three different ways
 *   (Fixed's tree, a scratch copy, the working copy) and none of them agreed, because
 *   nobody had normalised the input first. This file makes all three agree.
 *
 * WHAT IT DOES NOT DO
 *   It does not touch .bat/.cmd/.ps1 - cmd.exe cannot parse an LF-only batch file, so
 *   those stay CRLF (see .gitattributes). It does not rewrite anything outside the
 *   folder you pass, and --check mode writes nothing at all.
 *
 * Usage
 *   node normalize-eol.mjs <folder>            # normalise (writes)
 *   node normalize-eol.mjs <folder> --check    # report only, exit 1 if any CR found
 *   node normalize-eol.mjs <folder> --quiet    # normalise, print one summary line
 *
 * Exit: 0 = nothing to fix (or fixed), 1 = --check found CRLF, 2 = bad usage.
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const SKIP_DIRS = new Set(["node_modules", ".git", "dist", ".output", ".vinxi"]);
const EXTS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".mjs",
  ".cjs",
  ".jsx",
  ".json",
  ".css",
  ".md",
  ".yml",
  ".yaml",
  ".svg",
]);
// Kept CRLF on purpose: cmd.exe needs it.
const KEEP_CRLF = new Set([".bat", ".cmd", ".ps1"]);

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const dir = args.find((a) => !a.startsWith("--"));
const checkMode = flags.includes("--check");
const quiet = flags.includes("--quiet");

if (!dir) {
  console.log("usage: node normalize-eol.mjs <folder> [--check] [--quiet]");
  process.exit(2);
}

const files = [];
(function walk(d) {
  let entries;
  try {
    entries = readdirSync(d, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      walk(join(d, e.name));
    } else if (e.isFile()) {
      const dot = e.name.lastIndexOf(".");
      if (dot < 0) continue;
      const ext = e.name.slice(dot).toLowerCase();
      if (KEEP_CRLF.has(ext) || !EXTS.has(ext)) continue;
      files.push(join(d, e.name));
    }
  }
})(dir);

let changed = 0;
const offenders = []; // carries CR
const noFinalNewline = []; // LF-only but ends without a newline
for (const f of files) {
  let text;
  try {
    text = readFileSync(f, "latin1");
  } catch {
    continue;
  }
  const crs = (text.match(/\r/g) || []).length;
  if (crs === 0 && text.endsWith("\n")) continue;
  if (crs > 0) offenders.push([f, crs]);
  else noFinalNewline.push(f);
  if (checkMode) continue;
  // Strip CR only where it is a line ending. A lone CR mid-line is legal but rare;
  // replacing \r\n -> \n leaves it alone, which is the safe reading of "line endings".
  let fixed = text.replace(/\r\n/g, "\n").replace(/\r(?!\n)/g, "\n");
  if (!fixed.endsWith("\n")) fixed += "\n";
  if (fixed !== text) {
    writeFileSync(f, fixed, "latin1");
    changed++;
  }
}

const rel = (f) => f.replace(dir.replace(/[\\/]$/, ""), "").replace(/^[\\/]/, "");
const limit = 20;
if (!quiet) {
  if (offenders.length === 0 && noFinalNewline.length === 0) {
    console.log(
      `   ${files.length} file(s) scanned, line endings already consistent (LF, final newline present).`,
    );
  } else {
    for (const [f, crs] of offenders.slice(0, limit))
      console.log(`   ${String(crs).padStart(6)} CR  ${rel(f)}`);
    if (offenders.length > limit)
      console.log(`   ... and ${offenders.length - limit} more with CR`);
    // Reported separately on purpose. "0 CR" printed next to a FAIL reads as a broken
    // tool: these files are already LF and only lack the last newline. Prettier would
    // rewrite them, but eslint never scans them (it lints .ts/.tsx, not public/*.json).
    if (noFinalNewline.length > 0) {
      console.log(
        `   note: ${noFinalNewline.length} already-LF file(s) end without a final newline (not a CRLF issue):`,
      );
      for (const f of noFinalNewline.slice(0, limit)) console.log(`          ${rel(f)}`);
      if (noFinalNewline.length > limit)
        console.log(`          ... and ${noFinalNewline.length - limit} more`);
    }
    if (checkMode) {
      console.log(
        offenders.length > 0
          ? `   ${offenders.length} file(s) carry CRLF on disk. Their git blobs may already be LF - ` +
              `a fresh clone (what CI and Lovable see) would not show these. Run this without --check, ` +
              `or once at the repo root: git add --renormalize .`
          : `   no CRLF found. Only missing final newlines, which is not a lint problem.`,
      );
    } else {
      console.log(`   normalised ${changed} file(s) so prettier, CI and this check agree.`);
    }
  }
} else {
  console.log(
    `   eol: ${changed} written, ${offenders.length} with CR, ${noFinalNewline.length} without final newline, ${files.length} scanned`,
  );
}

// Only a real CRLF mismatch fails. A missing final newline is reported, not failed.
process.exit(checkMode && offenders.length > 0 ? 1 : 0);
