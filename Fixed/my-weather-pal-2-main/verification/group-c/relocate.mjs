// verification/group-c/relocate.mjs
//
// Rewrites the absolute output paths that verification/rewrite.mjs baked into
// verification/out/**.mjs so the compiled tree keeps working after it is copied
// somewhere else (run-group-c.sh copies it next to a Linux node_modules).
//
//   node relocate.mjs <old-prefix> <new-prefix> <dir>
//
// The prefixes are absolute and unique, so a textual replace is safe. Verified by
// counting replacements and failing if the old prefix is still present afterwards.
import fs from "node:fs";
import path from "node:path";

const [oldPrefix, newPrefix, dir] = process.argv.slice(2);
if (!oldPrefix || !newPrefix || !dir) {
  console.error("usage: node relocate.mjs <old-prefix> <new-prefix> <dir>");
  process.exit(2);
}

let changed = 0;
let files = 0;
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".mjs")) {
      files++;
      const src = fs.readFileSync(p, "utf8");
      if (!src.includes(oldPrefix)) continue;
      const next = src.split(oldPrefix).join(newPrefix);
      if (next.includes(oldPrefix)) {
        console.error(`relocate: incomplete rewrite in ${p}`);
        process.exit(1);
      }
      fs.writeFileSync(p, next);
      changed++;
    }
  }
}
walk(dir);
console.log(`relocate: ${changed}/${files} files moved ${oldPrefix} -> ${newPrefix}`);
