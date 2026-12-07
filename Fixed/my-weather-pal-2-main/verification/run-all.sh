#!/usr/bin/env bash
# Run all seven test suites through the shim, one process per suite
# (matches vitest's per-file isolation, so mocks cannot leak between files).
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
total_pass=0
total_fail=0
for t in weather weatherSafe monetization promoCodes astronomy alertTranslations accessibility; do
  out="$(node "$HERE/run.mjs" "$HERE/out/lib/${t}.test.mjs" 2>&1)"
  line="$(printf '%s\n' "$out" | grep '=====')"
  p="$(printf '%s' "$line" | sed -n 's/.*[ :]\([0-9]\{1,\}\) passed.*/\1/p')"
  f="$(printf '%s' "$line" | sed -n 's/.*[ :]\([0-9]\{1,\}\) failed.*/\1/p')"
  printf '%-18s %s passed, %s failed\n' "$t" "${p:-?}" "${f:-?}"
  if [ -z "$line" ]; then printf '   (no summary — run failed)\n%s\n' "$(printf '%s\n' "$out" | tail -6)"; fi
  total_pass=$((total_pass + ${p:-0}))
  total_fail=$((total_fail + ${f:-0}))
done
echo "-------------------------------------------"
echo "TOTAL: $total_pass passed, $total_fail failed"
[ "$total_fail" -eq 0 ]
