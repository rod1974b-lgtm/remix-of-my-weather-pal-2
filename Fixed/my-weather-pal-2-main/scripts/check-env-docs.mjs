#!/usr/bin/env node
/**
 * check-env-docs.mjs
 *
 * Env-config consistency gate for My Weather Pal (audit item B3).
 *
 * Three checks, all derived from the actual source rather than from docs:
 *   1. Every VITE_* name read anywhere in src/ must appear in .env.example
 *      (so a new env var cannot ship undocumented).
 *   2. Every VITE_* name read anywhere in src/ must be declared in src/env.d.ts
 *      (so TypeScript knows about it). Caveat: src/lib/cdn.ts reads env through
 *      `import.meta.env as Record<string, string | undefined>`, which discards
 *      the interface, so a typo in that one file is NOT caught by tsc. This
 *      script is what catches it there.
 *   3. Every VITE_* name documented in .env.example must actually be read by src/
 *      (so the example file cannot drift into listing vars the app ignores).
 *
 * Usage:
 *   node scripts/check-env-docs.mjs          # human-readable
 *   node scripts/check-env-docs.mjs --json   # machine-readable
 *
 * Exit codes: 0 = consistent, 1 = drift found, 2 = could not read the inputs.
 */

import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = path.resolve(import.meta.dirname, "..");

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".output",
  ".wrangler",
  ".tanstack",
  ".nitro",
  ".vinxi",
  "dist",
  "dist-ssr",
]);

const SOURCE_EXT = /\.(ts|tsx|js|mjs|jsx|css|json|html)$/;

function listFiles(dir) {
  const out = [];
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (SOURCE_EXT.test(entry.name)) out.push(full);
    }
  };
  walk(dir);
  return out;
}

/**
 * Drop comment-only lines and block comments so prose like
 * "Uses VITE_GOOGLE_PAY_* variables" is not mistaken for a real read.
 * Only whole-line comments are removed, which avoids mangling `https://` URLs.
 */
function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ""))
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trimStart();
      if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
        return "";
      }
      return line;
    });
}

/** Collect VITE_* names from every sourced file under a directory. */
function scanDir(dir) {
  const found = new Map(); // varName -> [{file, line}]
  for (const file of listFiles(dir)) {
    let text;
    try {
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    const lines = stripComments(text);
    lines.forEach((line, i) => {
      // Reject wildcard fragments like "VITE_GOOGLE_PAY_*" — a real name must not
      // end in an underscore immediately followed by a non-word character.
      for (const m of line.matchAll(/\bVITE_[A-Z0-9_]*[A-Z0-9](?![A-Z0-9_])/g)) {
        if (!found.has(m[0])) found.set(m[0], []);
        found.get(m[0]).push({ file: path.relative(ROOT, file), line: i + 1 });
      }
    });
  }
  return found;
}

/** VITE_* names in .env.example. Commented-out lines count as documented. */
function readExampleEnv(file) {
  const names = new Map();
  readFileSync(file, "utf8")
    .split(/\r?\n/)
    .forEach((line, i) => {
      const m = line.match(/^\s*#?\s*(VITE_[A-Z0-9_]+)/);
      if (m) names.set(m[1], { line: i + 1, active: !line.trimStart().startsWith("#") });
    });
  return names;
}

/** VITE_* names declared in src/env.d.ts. */
function readTypedEnv(file) {
  const names = new Set();
  for (const m of readFileSync(file, "utf8").matchAll(/^\s*readonly\s+(VITE_[A-Z0-9_]+)/gm)) {
    names.add(m[1]);
  }
  return names;
}

function main() {
  const asJson = process.argv.includes("--json");
  const usedPath = path.join(ROOT, "src");
  const examplePath = path.join(ROOT, ".env.example");
  const typesPath = path.join(ROOT, "src", "env.d.ts");

  let example, typed, used;
  try {
    example = readExampleEnv(examplePath);
    typed = readTypedEnv(typesPath);
    used = scanDir(usedPath);
  } catch (err) {
    console.error(`could not read inputs: ${err.message}`);
    process.exit(2);
  }

  const usedNames = [...used.keys()].sort();
  const exampleNames = [...example.keys()].sort();
  const typedNames = [...typed].sort();

  const missingFromExample = usedNames.filter((n) => !example.has(n));
  const missingFromTypes = usedNames.filter((n) => !typed.has(n));
  const documentedButUnused = exampleNames.filter((n) => !used.has(n));

  if (asJson) {
    console.log(
      JSON.stringify(
        {
          usedInSrc: usedNames,
          documentedInExample: exampleNames,
          declaredInEnvDts: typedNames,
          missingFromExample,
          missingFromTypes,
          documentedButUnused,
        },
        null,
        2,
      ),
    );
  } else {
    console.log(`VITE_* names read in src/     : ${usedNames.length}`);
    console.log(`VITE_* names in .env.example  : ${exampleNames.length}`);
    console.log(`VITE_* names in src/env.d.ts  : ${typedNames.length}`);
    console.log("");

    const report = (label, list) => {
      if (list.length === 0) {
        console.log(`OK   ${label}: none`);
        return;
      }
      console.log(`FAIL ${label}: ${list.length}`);
      for (const n of list) {
        const hits = used.get(n);
        const where = hits
          ? "  (" +
            hits
              .slice(0, 3)
              .map((h) => `${h.file}:${h.line}`)
              .join(", ") +
            ")"
          : "";
        console.log(`       ${n}${where}`);
      }
    };

    report("used in src but NOT in .env.example", missingFromExample);
    report("used in src but NOT in src/env.d.ts", missingFromTypes);
    report("in .env.example but NOT used in src", documentedButUnused);
  }

  const clean =
    missingFromExample.length === 0 &&
    missingFromTypes.length === 0 &&
    documentedButUnused.length === 0;
  process.exit(clean ? 0 : 1);
}

main();
