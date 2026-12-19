#!/usr/bin/env bash
# verification/settings-2026-12-18/run.sh
#
# Runs the 2026-12-18 Settings checks end to end:
#   1. compile src -> verification/out            (verification/build.sh in a SCRATCH copy)
#   2. compile the frozen HEAD fixtures           (negative controls)
#   3. stage the harness's pure-JS dependency closure onto a Linux filesystem
#   4. run settings-2026-12-18.check.mjs under plain Node + jsdom
#
# Same staging rule as group-c/run-group-c.sh and forecast/run.sh: `new JSDOM()`
# hangs forever when jsdom is reached through the Windows mount of this repo
# (measured 2026-12-12, reproduced 2026-12-17); the same call returns in ~2 s
# once the closure sits under /tmp. Nothing here writes into the repo except
# verification/out and verification/settings-2026-12-18/build.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VDIR="$(cd "$HERE/.." && pwd)"
PROJ="$(cd "$VDIR/.." && pwd)"
NM="$PROJ/node_modules"
SCRATCH="${SETTINGS_SCRATCH:-/tmp/settings-scratch}"
RUNDIR="${SETTINGS_RUNDIR:-/tmp/settings-run}"

echo "[1/5] staging a scratch copy of the source (build.sh cannot rm -rf out/ on Windows mount)"
rm -rf "$SCRATCH"
mkdir -p "$SCRATCH/verification"
cp -r "$PROJ/src" "$SCRATCH/src"
cp "$PROJ/tsconfig.json" "$PROJ/package.json" "$SCRATCH/"
for entry in "$VDIR"/*; do
  base="$(basename "$entry")"
  [ "$base" = "out" ] && continue
  cp -r "$entry" "$SCRATCH/verification/"
done
# harness tsconfigs need baseUrl/paths so "@/..." resolves; inject them.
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

echo "[2/5] compiling src -> verification/out (in scratch)"
bash "$SCRATCH/verification/build.sh" | tail -3

echo "[3/5] compiling HEAD fixtures (negative controls)"
node "$NM/typescript/bin/tsc" -p "$HERE/tsconfig.settings.json" || true
find "$HERE/build" -name '*.js' -exec sh -c 'mv "$1" "${1%.js}.mjs"' _ {} \; 2>/dev/null || true

echo "[4/5] staging pure-JS dependencies into $RUNDIR (jsdom cannot load through the Windows mount)"
rm -rf "$RUNDIR"
mkdir -p "$RUNDIR/node_modules"
# Scan the harness AND the compiled app modules: the app components are what import
# i18next / react-i18next / clsx, and those packages have to be staged too.
node "$VDIR/group-c/collect-deps.mjs" "$NM" "$HERE" "$SCRATCH/verification/out" > "$RUNDIR/deps.txt"
echo "      packages: $(wc -l < "$RUNDIR/deps.txt")"
while read -r pkg; do
  [ -z "$pkg" ] && continue
  mkdir -p "$RUNDIR/node_modules/$(dirname "$pkg")"
  cp -r "$NM/$pkg" "$RUNDIR/node_modules/$pkg" 2>/dev/null || echo "      (skip $pkg)"
done < "$RUNDIR/deps.txt"

# The harness resolves ../out and build/ relative to itself, so keep the tree shape.
mkdir -p "$RUNDIR/verification"
cp -r "$SCRATCH/verification/out" "$RUNDIR/verification/out"
cp -r "$HERE" "$RUNDIR/verification/settings-2026-12-18"
mkdir -p "$RUNDIR/verification/group-c"
cp "$VDIR/group-c/dom-env.mjs" "$RUNDIR/verification/group-c/dom-env.mjs"

# verification/rewrite.mjs baked ABSOLUTE paths of the build directory into every
# compiled module. They must be rewritten to the copy's location or every import
# points back at the Windows-mounted tree. relocate.mjs fails if any survive.
node "$VDIR/group-c/relocate.mjs" "$SCRATCH/verification/out" "$RUNDIR/verification/out" "$RUNDIR/verification/out"
node "$VDIR/group-c/relocate.mjs" "$HERE/build" "$RUNDIR/verification/settings-2026-12-18/build" "$RUNDIR/verification/settings-2026-12-18/build" || true

echo "[5/5] running the 2026-12-18 Settings checks"
set +e
node "$RUNDIR/verification/settings-2026-12-18/settings-2026-12-18.check.mjs"
EXIT=$?
set -e
echo
echo "settings-2026-12-18 exit: $EXIT"
exit $EXIT
