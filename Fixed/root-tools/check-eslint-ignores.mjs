/**
 * check-eslint-ignores.mjs - assert that eslint.config.js excludes the nested
 * private working copy, then report what the ignores list actually contains.
 *
 * Why this is a separate file instead of a `node -e "..."` line inside a .bat:
 * with `setlocal enabledelayedexpansion` active, cmd.exe expands !var! pairs even
 * inside double quotes. A JS body containing negations - `if (!m)`, `!/Fixed/.test()`
 * - has bare `!` characters, and cmd can pair them across the string and delete
 * everything between them. The script then fails for a reason that has nothing to do
 * with the check. Keeping the logic in a file avoids the hazard completely.
 *
 * Exit 0 = nested working copy is ignored. Exit 1 = it is not.
 */
import { readFileSync } from "node:fs";

const target = process.argv[2];
if (!target) {
  console.log("usage: node check-eslint-ignores.mjs <path/to/eslint.config.js> [substring]");
  process.exit(2);
}
const needle = process.argv[3] || "Fixed";

let src;
try {
  src = readFileSync(target, "utf8");
} catch (e) {
  console.log(`   cannot read ${target}: ${e.code || e.message}`);
  process.exit(1);
}

const m = /ignores:\s*\[([^\]]*)\]/.exec(src);
if (m === null) {
  console.log("   no ignores array found in eslint.config.js");
  process.exit(1);
}

const list = m[1].trim();
console.log(`   ignores = [${list}]`);

const hasNeedle = new RegExp(needle, "i").test(list);
if (hasNeedle === false) {
  console.log(`   "${needle}" is NOT in the ignores list`);
  process.exit(1);
}
console.log(`   "${needle}" is excluded from linting`);
process.exit(0);
