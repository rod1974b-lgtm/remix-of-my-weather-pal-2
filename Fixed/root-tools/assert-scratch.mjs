/**
 * assert-scratch.mjs - prove the scratch tree is real before any check trusts it.
 *
 * WHY: a verification script that copies files and then runs tsc/eslint/prettier
 * against the copy can report PASS while the copy is empty or partial, because the
 * tools it runs only need the toolchain link to exist. That exact thing happened
 * here: a path bug made every copy fail, tsc and eslint still reported PASS against
 * the borrowed node_modules, and prettier reported "No files matching the pattern
 * were found". If the copy is not verified first, the whole run is theatre.
 *
 * Exit 0 only if every expected part of the tree is present and non-trivial.
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import { resolve, join } from "node:path";

const tree = resolve(process.argv[2] || "");
if (!tree) {
  console.log("   usage: node assert-scratch.mjs <scratch-dir>");
  process.exit(2);
}

const problems = [];

function countFiles(dir, exts) {
  let n = 0;
  let walked;
  try {
    walked = readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    problems.push(`cannot read ${dir}: ${e.code}`);
    return 0;
  }
  for (const e of walked) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      n += countFiles(full, exts);
      continue;
    }
    if (exts.some((x) => e.name.endsWith(x))) n++;
  }
  return n;
}

const srcCount = countFiles(join(tree, "src"), [".ts", ".tsx"]);
if (srcCount < 40) problems.push(`src has only ${srcCount} .ts/.tsx files - the copy did not work`);

for (const f of [
  "tsconfig.json",
  "package.json",
  "eslint.config.js",
  ".prettierrc",
  ".prettierignore",
]) {
  const p = join(tree, f);
  if (!existsSync(p)) {
    problems.push(`missing ${f}`);
    continue;
  }
  if (statSync(p).size === 0) problems.push(`${f} is 0 bytes`);
}

const sw = join(tree, "public/sw.js");
if (!existsSync(sw)) problems.push("missing public/sw.js");
else if (statSync(sw).size < 1000) problems.push(`public/sw.js is only ${statSync(sw).size} bytes`);

if (!existsSync(join(tree, "node_modules/typescript/bin/tsc")))
  problems.push("toolchain link is not usable");

if (problems.length) {
  console.log("   SCRATCH TREE IS INCOMPLETE:");
  for (const p of problems) console.log(`     - ${p}`);
  process.exit(1);
}

console.log(
  `   scratch verified: ${srcCount} source files, configs present, service worker present, toolchain linked`,
);
process.exit(0);
