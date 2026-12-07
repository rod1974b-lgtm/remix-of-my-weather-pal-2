#!/usr/bin/env bash
# Compile src + tests to ESM so they can run under plain Node (no vite/rolldown needed).
# Run from anywhere: all paths resolve relative to this script.
set -e

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJ="$(cd "$HERE/.." && pwd)"

rm -rf "$HERE/out"

# Compile the whole source tree, then the test files.
# TS1343 (import.meta under a non-ESM module setting) is expected and filtered out.
node "$PROJ/node_modules/typescript/bin/tsc" -p "$HERE/tsconfig.harness.json" 2>&1 \
  | grep -v "TS1343" | grep -v "^$" | head -5 || true
node "$PROJ/node_modules/typescript/bin/tsc" -p "$HERE/tsconfig.tests.json" 2>&1 \
  | grep -v "TS1343" | grep -v "^$" | head -5 || true

cd "$HERE"
find out -name '*.js' -exec sh -c 'mv "$1" "${1%.js}.mjs"' _ {} \;

# Rewrite "@/..." and extensionless relative imports to real .mjs paths.
node rewrite.mjs
node rewrite2.mjs

# import.meta.env does not exist under plain Node; stand it in with a global.
python3 - <<'PY'
import os
n = 0
for root, d, files in os.walk("out"):
    for f in files:
        if f.endswith(".mjs"):
            p = os.path.join(root, f)
            s = open(p).read()
            if "import.meta.env" in s:
                open(p, "w").write(s.replace("import.meta.env", "globalThis.__mwpEnv"))
                n += 1
print("env-patched:", n)
PY

echo "compiled modules: $(find out -name '*.mjs' | wc -l)"
