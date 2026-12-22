#!/usr/bin/env bash
# verification/wallpaper-2026-12-21/run.sh
#
# Item 4 (wallpaper not full-screen) end to end:
#   1. compile src -> verification/out          (verification/build.sh)
#   2. compile the frozen pre-fix fixture       (negative control)
#   3. copy the harness's pure-JS dependencies onto a Linux filesystem
#   4. run wallpaper-fullscreen.check.mjs under plain Node + jsdom
#
# Step 3 exists because `new JSDOM()` hangs forever when jsdom is reached through
# the Windows mount of this repo (measured 2026-12-12; the same constructor returned
# in 1.8 s from /tmp). See verification/group-c/run-group-c.sh.
#
# Nothing here writes into the repo except verification/out and
# verification/wallpaper-2026-12-21/build, both generated and safe to delete.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VDIR="$(cd "$HERE/.." && pwd)"
PROJ="$(cd "$VDIR/.." && pwd)"
NM="$PROJ/node_modules"
RUNDIR="${WALLPAPER_RUNDIR:-/tmp/wallpaper-run}"

echo "[1/4] compiling src -> verification/out"
bash "$VDIR/build.sh" | tail -2

echo "[2/4] compiling the negative-control fixture"
node "$NM/typescript/bin/tsc" -p "$VDIR/wallpaper-2026-12-21/tsconfig.wallpaper.json" || true
find "$HERE/build" -name '*.js' -exec sh -c 'mv "$1" "${1%.js}.mjs"' _ {} \; 2>/dev/null || true

echo "[3/4] staging pure-JS dependencies into $RUNDIR (jsdom cannot load through the Windows mount)"
rm -rf "$RUNDIR"
mkdir -p "$RUNDIR/node_modules"
node "$VDIR/group-c/collect-deps.mjs" "$NM" "$HERE" "$VDIR/out" > "$RUNDIR/deps.txt"
echo "      packages: $(wc -l < "$RUNDIR/deps.txt")"
while read -r pkg; do
  [ -z "$pkg" ] && continue
  mkdir -p "$RUNDIR/node_modules/$(dirname "$pkg")"
  cp -r "$NM/$pkg" "$RUNDIR/node_modules/$pkg" 2>/dev/null || echo "      (skip $pkg)"
done < "$RUNDIR/deps.txt"

# The harness resolves ../out and build/ relative to itself, so keep the tree shape.
mkdir -p "$RUNDIR/verification"
cp -r "$VDIR/out" "$RUNDIR/verification/out"
cp -r "$VDIR/group-c" "$RUNDIR/verification/group-c"
cp -r "$HERE" "$RUNDIR/verification/wallpaper-2026-12-21"
# The check reads src/styles.css and src/components/WeatherWallpaper.tsx DIRECTLY
# (PROJ = the check's ../..) — postcss for the former, comment-stripped text for the
# latter — so those two must sit at the same relative position in the copy. They are
# copied individually rather than as a tree: the check inspects exactly these files.
mkdir -p "$RUNDIR/src/components"
cp "$PROJ/src/styles.css" "$RUNDIR/src/styles.css"
cp "$PROJ/src/components/WeatherWallpaper.tsx" "$RUNDIR/src/components/WeatherWallpaper.tsx"

# verification/build.sh baked the build directory's ABSOLUTE paths into every
# compiled module. They must be rewritten or every import points back at the
# Windows-mounted tree. relocate.mjs fails loudly if any survive.
node "$VDIR/group-c/relocate.mjs" "$VDIR/out" "$RUNDIR/verification/out" "$RUNDIR/verification/out"

echo "[4/4] running item-4 wallpaper checks"
set +e
node "$RUNDIR/verification/wallpaper-2026-12-21/wallpaper-fullscreen.check.mjs"
EXIT=$?
set -e
echo
exit $EXIT
