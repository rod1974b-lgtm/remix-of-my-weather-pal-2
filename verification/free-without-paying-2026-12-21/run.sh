#!/usr/bin/env bash
# verification/free-without-paying-2026-12-21/run.sh
#
# Item 6 ("free without paying") end to end:
#   1. compile src -> /tmp/mwpout (tsconfig.harness.json)
#   2. rewrite @/ imports to absolute .mjs + stand in for import.meta.env,
#      plus a minimal react stub (proStatus imports react for its hooks only)
#   3. run free-without-paying.check.mjs under plain Node (no jsdom needed -
#      the shim below provides an EventTarget window + Map-backed localStorage)
#
# Nothing writes into the repo: the out dir is /tmp by default, so the stale
# verification/out tree is never touched.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VDIR="$(cd "$HERE/.." && pwd)"
PROJ="$(cd "$VDIR/.." && pwd)"
NM="$PROJ/node_modules"
OUT="${FREE_WO_PAYING_OUT:-/tmp/mwpout}"

echo "[1/3] compiling src -> $OUT"
rm -rf "$OUT"
node "$NM/typescript/bin/tsc" -p "$VDIR/tsconfig.harness.json" --outDir "$OUT" 2>&1 \
  | grep -v "TS1343" | grep -v "^$" | head -5 || true
cd "$OUT"
find . -name '*.js' -exec sh -c 'mv "$1" "${1%.js}.mjs"' _ {} \;

echo "[2/3] rewriting imports + staging the react stub"
node "$HERE/rewrite-out.mjs" "$OUT"
mkdir -p "$OUT/node_modules/react"
cat > "$OUT/node_modules/react/package.json" <<'JSON'
{ "name": "react", "version": "0.0.0-stub", "type": "module", "main": "index.mjs" }
JSON
cat > "$OUT/node_modules/react/index.mjs" <<'EOF'
// Minimal react stub: proStatus.ts imports the hooks for its useProStatus
// wrapper only; readProPackage (what this harness exercises) never calls them.
export function useState(init) { return [typeof init === "function" ? init() : init, () => {}]; }
export function useEffect() {}
export function useCallback(fn) { return fn; }
EOF

echo "[3/3] running the item-6 checks"
node "$HERE/free-without-paying.check.mjs" "$OUT"
