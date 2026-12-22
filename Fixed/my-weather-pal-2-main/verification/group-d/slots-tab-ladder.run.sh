#!/usr/bin/env bash
# verification/group-d/slots-tab-ladder.run.sh
#
# Check 7 ("GALLERY SLOTS NOT SHOWING", 2026-12-22): the unlimited tier's grid.
# Mounts the REAL compiled GallerySlotsTab + GalleryTabs in a real DOM and asserts
# the 10-slot ladder renders, then runs the same assertions' inputs through the
# frozen pre-fix rules and confirms they produce the old broken numbers.
#
#   1. compile src -> verification/out            (verification/build.sh)
#   2. compile the frozen negative-control fixtures -> group-d/build
#   3. stage the jsdom/react dependency closure on a local filesystem
#   4. run slots-tab-ladder.check.mjs under plain Node
#
# Step 3 exists because `new JSDOM()` hangs when jsdom is reached through the
# Windows mount of this repo (see group-c/run-group-c.sh). Nothing here writes
# into the repo except verification/out and group-d/build, both generated.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VDIR="$(cd "$HERE/.." && pwd)"
PROJ="$(cd "$VDIR/.." && pwd)"
NM="$PROJ/node_modules"
RUNDIR="${GROUP_D_RUNDIR:-/tmp/group-d-run}"

echo "[1/4] compiling src -> verification/out"
bash "$VDIR/build.sh" | tail -2

echo "[2/4] compiling the frozen negative-control fixtures"
node "$NM/typescript/bin/tsc" -p "$VDIR/group-d/tsconfig.groupd.json" || true
find "$HERE/build" -name '*.js' -exec sh -c 'mv "$1" "${1%.js}.mjs"' _ {} \; 2>/dev/null || true

echo "[3/4] staging pure-JS dependencies into $RUNDIR (jsdom cannot load through the Windows mount)"
rm -rf "$RUNDIR"
mkdir -p "$RUNDIR/node_modules"
node "$VDIR/group-c/collect-deps.mjs" "$NM" "$VDIR/group-d/slots-tab-ladder.check.mjs" "$VDIR/group-c/dom-env.mjs" "$VDIR/out" > "$RUNDIR/deps.txt"
echo "      packages: $(grep -c . "$RUNDIR/deps.txt")"
while read -r pkg; do
  [ -z "$pkg" ] && continue
  case "$pkg" in @*) continue;; esac
  mkdir -p "$RUNDIR/node_modules/$(dirname "$pkg")"
  cp -r "$NM/$pkg" "$RUNDIR/node_modules/$pkg" 2>/dev/null || echo "      (skip $pkg)"
done < "$RUNDIR/deps.txt"

mkdir -p "$RUNDIR/verification"
cp -r "$VDIR/out" "$RUNDIR/verification/out"
cp -r "$HERE" "$RUNDIR/verification/group-d"
cp -r "$VDIR/group-c" "$RUNDIR/verification/group-c"

# build.sh bakes absolute paths into every compiled module; rewrite them to the
# staged copy or every import points back at the Windows-mounted tree.
node "$HERE/../group-c/relocate.mjs" "$VDIR/out" "$RUNDIR/verification/out" "$RUNDIR/verification/out"

echo "[4/4] running the check"
cd "$RUNDIR"
set +e
node verification/group-d/slots-tab-ladder.check.mjs
EXIT=$?
set -e
echo
echo "slots-tab-ladder exit: $EXIT"
exit $EXIT
