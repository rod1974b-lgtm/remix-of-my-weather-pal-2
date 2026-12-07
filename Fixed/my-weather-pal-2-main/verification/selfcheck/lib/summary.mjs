/**
 * selfcheck/lib/summary.mjs  —  batch summary helpers shared by the .bat stages.
 *
 * Each stage writes a line to a per-run log file, and the bat prints the log at the
 * end. This keeps a long suite legible: you see a matrix of "PASS/FAIL/SKIP" for every
 * check instead of a wall of output, and any failure is a single line you can re-run.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
// log path: <project>/verification/selfcheck/.last-run.log (bat truncates it each run)
export const LOG = resolve(here, ".last-run.log");

export function record(status, check, detail = "") {
  const line = `${status.padEnd(4)}  ${check}${detail ? "  — " + detail : ""}\n`;
  try {
    appendFileSync(LOG, line);
  } catch {
    // log file not writable — still print so the check is not silent
    console.log(line.trim());
  }
}

export function readLog() {
  try {
    return readFileSync(LOG, "utf8");
  } catch {
    return "";
  }
}

export function exitWith(status) {
  process.exit(status === 0 ? 0 : 1);
}
