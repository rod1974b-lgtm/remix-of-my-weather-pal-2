#!/usr/bin/env bash
# verification/forecast/run.sh
#
# Audit 2026-12-17 §3 check, end to end:
#   1. compile src -> verification/out                (verification/build.sh)
#   2. compile the frozen pre-fix fixtures            (negative controls)
#   3. stage the harness's pure-JS package closure onto a Linux filesystem
#   4. run forecast-detail.check.mjs under plain Node + jsdom
#
# Step 3 is not optional: `new JSDOM()` hangs forever when jsdom is reached
# through the Windows mount of this repo (measured 2026-12-12, reproduced
# 2026-12-17). Copying the closure under /tmp makes the same call return in
# well under a second.
#
# Also note build.sh's `rm -rf out` cannot run against the Windows mount
# ("Operation not permitted"), which is why this script compiles in a scratch
# copy rather than in place.
#
# Nothing here writes into the repo except verification/out and
# verification/forecast/build, both generated and safe to delete.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VDIR="$(cd "$HERE/.." && pwd)"
PROJ="$(cd "$VDIR/.." && pwd)"
NM="$PROJ/node_modules"
SCRATCH="${FORECAST_SCRATCH:-/tmp/forecast-scratch}"
RUNDIR="${FORECAST_RUNDIR:-/tmp/forecast-run}"

echo "[1/5] staging a scratch copy of the source (build.sh needs to delete its own out/)"
rm -rf "$SCRATCH"
mkdir -p "$SCRATCH/verification"
cp -r "$PROJ/src" "$SCRATCH/src"
cp "$PROJ/tsconfig.json" "$PROJ/package.json" "$SCRATCH/"
# verification/out is generated output, and a stale copy of it cannot be deleted
# through the Windows mount. Copy everything else.
for entry in "$VDIR"/*; do
  base="$(basename "$entry")"
  [ "$base" = "out" ] && continue
  cp -r "$entry" "$SCRATCH/verification/"
done
# verification/build.sh compiles with tsc and has no `paths` mapping, so "@/*"
# imports only resolve when baseUrl/paths are supplied. The project tsconfig has
# them; the harness tsconfigs must too.
node -e '
const fs = require("fs");
for (const p of process.argv.slice(1)) {
  if (!fs.existsSync(p)) continue;
  const j = JSON.parse(fs.readFileSync(p, "utf8"));
  j.compilerOptions.baseUrl = "..";
  j.compilerOptions.paths = { "@/*": ["./src/*"] };
  fs.writeFileSync(p, JSON.stringify(j, null, 2));
}
' "$SCRATCH/verification/tsconfig.harness.json" "$SCRATCH/verification/tsconfig.tests.json"
ln -s "$NM" "$SCRATCH/node_modules"

echo "[2/5] compiling src -> verification/out"
bash "$SCRATCH/verification/build.sh" | tail -3

echo "[3/5] compiling the frozen pre-fix fixtures"
node "$NM/typescript/bin/tsc" -p "$SCRATCH/verification/forecast/tsconfig.fixtures.json" || true
find "$SCRATCH/verification/forecast/build" -name '*.js' -exec sh -c 'mv "$1" "${1%.js}.mjs"' _ {} \; 2>/dev/null || true

echo "[4/5] staging pure-JS dependencies into $RUNDIR"
rm -rf "$RUNDIR"
mkdir -p "$RUNDIR/node_modules" "$RUNDIR/verification"
node "$SCRATCH/verification/group-c/collect-deps.mjs" "$NM" "$SCRATCH/verification/group-c" "$SCRATCH/verification/out" > "$RUNDIR/deps.txt" 2>/dev/null
echo "      packages: $(wc -l < "$RUNDIR/deps.txt")"
while read -r pkg; do
  [ -z "$pkg" ] && continue
  mkdir -p "$RUNDIR/node_modules/$(dirname "$pkg")"
  cp -r "$NM/$pkg" "$RUNDIR/node_modules/$pkg" 2>/dev/null || echo "      (skip $pkg)"
done < "$RUNDIR/deps.txt"

cp -r "$SCRATCH/verification/out" "$RUNDIR/verification/out"
cp -r "$HERE" "$RUNDIR/verification/forecast"
cp "$SCRATCH/verification/group-c/dom-env.mjs" "$RUNDIR/verification/group-c/" 2>/dev/null || true

# verification/rewrite.mjs baked ABSOLUTE scratch paths into every compiled
# module. They have to be rewritten to the copy's location or every import
# points back at the scratch tree (and React ends up loaded twice, which fails
# with "Invalid hook call"). relocate.mjs fails loudly if any survive.
node "$SCRATCH/verification/group-c/relocate.mjs" "$SCRATCH/verification/out" "$RUNDIR/verification/out" "$RUNDIR/verification/out"

echo "[5/5] running the forecast detail checks"
set +e
node "$RUNDIR/verification/forecast/forecast-detail.check.mjs"
EXIT=$?
set -e
echo
echo "forecast-detail exit: $EXIT"
exit $EXIT
