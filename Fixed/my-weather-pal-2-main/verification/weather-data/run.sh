#!/usr/bin/env bash
# verification/weather-data/run.sh
#
# Builds TWO trees into a Linux scratch dir and runs the harness against both:
#   out-current  ← src/ as it is now
#   out-prefix   ← src/ with the round's files replaced by fixtures/*.prefix.bak
#
# out-prefix is the negative control: the same payload runs through the REAL pre-fix code,
# so a PASS in current mode and a FAIL in prefix mode proves the fix is what made the
# difference, not that the test was written to agree with itself.
#
# Everything is staged under $WD_RUNDIR (default /tmp/weather-data-run) because tsc reading
# the Windows mount of src/ is slow enough to exceed a 120 s tool timeout, and jsdom reached
# through that mount hangs outright (measured 2026-12-12).
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VDIR="$(cd "$HERE/.." && pwd)"
PROJ="$(cd "$VDIR/.." && pwd)"
NM="$PROJ/node_modules"
RUNDIR="${WD_RUNDIR:-/tmp/weather-data-run}"

if [ ! -d "$NM/typescript" ]; then
  echo "[STOP] no node_modules/typescript under $PROJ"
  exit 2
fi

echo "[1/6] staging src/ into $RUNDIR"
rm -rf "$RUNDIR"
mkdir -p "$RUNDIR/current" "$RUNDIR/prefix"
cp -r "$PROJ/src" "$RUNDIR/current/src"
cp -r "$PROJ/src" "$RUNDIR/prefix/src"

echo "[2/6] overwriting the prefix tree with pre-fix fixtures"
# These fixtures were extracted with `git show <ref>:<path>` and are byte-identical to
# those git objects. See README.md for which commit each one came from.
cp "$HERE/fixtures/weather.ts.prefix.bak"               "$RUNDIR/prefix/src/lib/weather.ts"
cp "$HERE/fixtures/weatherSafe.ts.prefix.bak"           "$RUNDIR/prefix/src/lib/weatherSafe.ts"
cp "$HERE/fixtures/astronomy.ts.prefix.bak"             "$RUNDIR/prefix/src/lib/astronomy.ts"
cp "$HERE/fixtures/DailyForecast.tsx.prefix.bak"        "$RUNDIR/prefix/src/components/DailyForecast.tsx"
cp "$HERE/fixtures/OutdoorActivityPlanner.tsx.prefix.bak" "$RUNDIR/prefix/src/components/OutdoorActivityPlanner.tsx"
cp "$HERE/fixtures/AlertHazardDetection.tsx.prefix.bak" "$RUNDIR/prefix/src/components/AlertHazardDetection.tsx"
cp "$HERE/fixtures/OutfitRecommendation.wind-before-heat.synthetic.tsx" \
   "$RUNDIR/prefix/src/components/OutfitRecommendation.tsx"

# 2026-12-18: computeOutfitRecommendation, the chip vocabulary and the outfit table were
# moved out of the component into src/lib/outfitData.ts. The prefix tree is built by copying
# CURRENT src/ and overwriting the files below - so if outfitData.ts is not overwritten too,
# the "pre-fix" tree silently imports the FIXED data table and Item 5 passes in both modes.
# That is exactly what happened on 2026-12-18: prefix reported "hot" instead of "wind".
# The guard makes the omission loud instead of silent.
if [ ! -f "$HERE/fixtures/OutfitRecommendationData.ts.wind-before-heat.synthetic.ts" ]; then
  echo "[STOP] missing fixtures/OutfitRecommendationData.ts.wind-before-heat.synthetic.ts"
  echo "       Item 5 would run its negative control against the FIXED table and pass for the"
  echo "       wrong reason. Restore the fixture before trusting this suite."
  exit 2
fi
cp "$HERE/fixtures/OutfitRecommendationData.ts.wind-before-heat.synthetic.ts" \
   "$RUNDIR/prefix/src/lib/outfitData.ts"

TS_CONFIG='{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "skipLibCheck": true,
    "strict": false,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "resolveJsonModule": true,
    "baseUrl": "./src",
    "paths": { "@/*": ["*"] },
    "outDir": "./out",
    "rootDir": "./src",
    "verbatimModuleSyntax": false
  },
  "include": ["src/**/*.ts", "src/**/*.tsx"]
}'
# One tsconfig per tree: outDir/rootDir are relative to the config file, so a shared config
# would compile both trees into the same out/ directory.
echo "$TS_CONFIG" > "$RUNDIR/current/tsconfig.wd.json"
echo "$TS_CONFIG" > "$RUNDIR/prefix/tsconfig.wd.json"
cp "$VDIR/rewrite.mjs"  "$RUNDIR/current/rewrite.mjs"  2>/dev/null || true
cp "$VDIR/rewrite2.mjs" "$RUNDIR/current/rewrite2.mjs" 2>/dev/null || true

# rewrite.mjs resolves "./out" relative to itself, so it must sit in the tree it rewrites.
if [ ! -f "$RUNDIR/current/rewrite.mjs" ] || [ ! -f "$RUNDIR/current/rewrite2.mjs" ]; then
  echo "[STOP] verification/rewrite.mjs and rewrite2.mjs are required"
  exit 2
fi
cp "$RUNDIR/current/rewrite.mjs"  "$RUNDIR/prefix/rewrite.mjs"
cp "$RUNDIR/current/rewrite2.mjs" "$RUNDIR/prefix/rewrite2.mjs"

prepare_tree() {
  local tree="$1"
  cd "$tree" || return 1
  # TS1343 (import.meta under a non-ESM module setting) is expected; test files reference
  # vitest-only globals and are not part of this harness.
  node "$NM/typescript/bin/tsc" -p tsconfig.wd.json 2>&1 \
    | grep -v "TS1343" | grep -vE "\.test\.(ts|tsx)\(" | head -5 || true
  find out -name '*.js' -exec sh -c 'mv "$1" "${1%.js}.mjs"' _ {} \; 2>/dev/null || true
  node rewrite.mjs  >/dev/null
  node rewrite2.mjs >/dev/null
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
print("      env-patched:", n)
PY
  echo '{"type":"module"}' > out/package.json
  echo "      modules: $(find out -name '*.mjs' | wc -l)"
}

echo "[3/6] compiling CURRENT tree"
prepare_tree "$RUNDIR/current"

echo "[4/6] compiling PREFIX tree (pre-fix code)"
prepare_tree "$RUNDIR/prefix"

echo "[5/6] linking node_modules + copying the harness"
# The compiled modules import react / react-i18next / clsx at runtime. A symlink keeps the
# scratch tree small; if a run ever hits a jsdom stall through the mount, switch to the
# collect-deps.mjs copy approach used by verification/group-c/run-group-c.sh.
# node resolves bare imports by walking UP from the importing file. The harness lives at
# $RUNDIR/verification/weather-data/ and the compiled modules at $RUNDIR/<tree>/out/, so the
# link has to sit at $RUNDIR — linking it inside the tree dirs is not an ancestor of the harness.
ln -s "$NM" "$RUNDIR/node_modules"
mkdir -p "$RUNDIR/verification/weather-data"
cp "$HERE/weather-data.check.mjs" "$RUNDIR/verification/weather-data/"
cp -r "$HERE/fixtures" "$RUNDIR/verification/weather-data/fixtures"
cp "$HERE/README.md" "$RUNDIR/verification/weather-data/README.md"

echo "[6/6] running"
echo
# set -e would abort on a non-zero exit, so capture it through a condition instead.
if WD_OUT="$RUNDIR/current/out" WD_SRC="$RUNDIR/current/src" \
     node "$RUNDIR/verification/weather-data/weather-data.check.mjs" --mode=current; then
  CURRENT_RC=0
else
  CURRENT_RC=$?
fi
echo
if WD_OUT="$RUNDIR/prefix/out" WD_SRC="$RUNDIR/prefix/src" \
     node "$RUNDIR/verification/weather-data/weather-data.check.mjs" --mode=prefix; then
  PREFIX_RC=0
else
  PREFIX_RC=$?
fi

echo
echo "===================================================="
echo " current mode exit : $CURRENT_RC   (expected 0: shipped code behaves correctly)"
echo " prefix  mode exit : $PREFIX_RC   (expected 0: the pre-fix code still misbehaves as audited)"
echo "===================================================="

if [ "$CURRENT_RC" -ne 0 ]; then
  echo "[FAIL] the shipped code does not pass its own checks."
  exit 1
fi
if [ "$PREFIX_RC" -ne 0 ]; then
  echo "[FAIL] a negative-control assertion did not fire. Either a fixture no longer reproduces"
  echo "       the defect it was extracted for, or the matching current-mode check is too loose"
  echo "       to notice a regression. Investigate before trusting the green run above."
  exit 1
fi
echo "[OK] shipped code behaves correctly AND the pre-fix code still fails, as required."
