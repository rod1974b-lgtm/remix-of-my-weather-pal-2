#!/usr/bin/env bash
# verification/group-c/run-group-c.sh
#
# Runs the Group C component checks (Items 3, 11, 12, 14) end to end:
#   1. compile src -> verification/out           (verification/build.sh)
#   2. compile the frozen negative-control fixtures
#   3. copy the harness's pure-JS dependencies onto a Linux filesystem
#   4. run group-c-main.check.mjs under plain Node + jsdom
#
# Step 3 exists because `new JSDOM()` hangs when jsdom is reached through the
# Windows mount of this repo. Measured 2026-12-12: the require returned, the
# constructor never did (500 s timeout, CJS and ESM alike). The same constructor
# finished in 1.8 s once jsdom's closure sat under /tmp.
#
# Nothing here writes into the repo except verification/out and
# verification/group-c/build, both generated and safe to delete.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VDIR="$(cd "$HERE/.." && pwd)"
PROJ="$(cd "$VDIR/.." && pwd)"
NM="$PROJ/node_modules"
RUNDIR="${GROUP_C_RUNDIR:-/tmp/group-c-run}"

echo "[1/4] compiling src -> verification/out"
bash "$VDIR/build.sh" | tail -2

echo "[2/4] compiling negative-control fixtures"
node "$NM/typescript/bin/tsc" -p "$VDIR/group-c/tsconfig.groupc.json" || true
find "$HERE/build" -name '*.js' -exec sh -c 'mv "$1" "${1%.js}.mjs"' _ {} \; 2>/dev/null || true

echo "[3/4] staging pure-JS dependencies into $RUNDIR (jsdom cannot load through the Windows mount)"
rm -rf "$RUNDIR"
mkdir -p "$RUNDIR/node_modules"
# Scan the harness AND the compiled app modules: the app components are what import
# i18next / react-i18next / clsx, and those packages have to be staged too.
node "$HERE/collect-deps.mjs" "$NM" "$HERE" "$VDIR/out" > "$RUNDIR/deps.txt"
echo "      packages: $(wc -l < "$RUNDIR/deps.txt")"
while read -r pkg; do
  [ -z "$pkg" ] && continue
  mkdir -p "$RUNDIR/node_modules/$(dirname "$pkg")"
  cp -r "$NM/$pkg" "$RUNDIR/node_modules/$pkg" 2>/dev/null || echo "      (skip $pkg)"
done < "$RUNDIR/deps.txt"

# The harness resolves ../out and build/ relative to itself, so keep the tree shape.
mkdir -p "$RUNDIR/verification"
cp -r "$VDIR/out" "$RUNDIR/verification/out"
cp -r "$HERE" "$RUNDIR/verification/group-c"

# verification/rewrite.mjs baked ABSOLUTE paths of the build directory into every
# compiled module. They must be rewritten to the copy's location or every import
# points back at the Windows-mounted tree. relocate.mjs fails if any survive.
node "$HERE/relocate.mjs" "$VDIR/out" "$RUNDIR/verification/out" "$RUNDIR/verification/out"

echo "[4/4] running Group C checks"
set +e
node "$RUNDIR/verification/group-c/group-c-main.check.mjs"
EXIT=$?
set -e
echo
echo "group-c exit: $EXIT"
exit $EXIT
