#!/usr/bin/env bash
# Run every compiled test suite through the shim, one process per suite
# (matches vitest's per-file isolation, so mocks cannot leak between files).
#
# 2026-12-17 REWRITE. Two defects in the old version, both of which produced a
# green that meant nothing:
#
#  1. SUITES WERE A HARD-CODED LIST of seven names - weather weatherSafe
#     monetization promoCodes astronomy alertTranslations accessibility - while
#     src/lib actually carries twelve test files. i18n, slotLayout,
#     aiWatercolor.guard, weatherSafe.behavioural and contentSecurityPolicy were
#     never run by this script, so "TOTAL: N passed, 0 failed" described seven
#     suites and read as the whole project. The list is now DISCOVERED from
#     out/lib/*.test.mjs, the same directory the harnesses run, so a new test
#     file is included the moment it compiles. A list can only run what someone
#     remembered to add.
#
#  2. A SUITE WITH NO SUMMARY WAS NOT COUNTED AS A FAILURE. When a run produced
#     no "N passed" line - a crash, or a suite that collected zero tests - the
#     script printed "(no summary - run failed)" and then added 0 to total_fail.
#     It ended with "TOTAL: 227 passed, 0 failed" and exit 0. weatherSafe.behavioural
#     collects 0 tests today; the old script reported it and still called the run
#     a pass. A missing summary is now a failure, because "nothing ran" is not
#     evidence that nothing is wrong.
#
# Usage
#   bash verification/run-all.sh            # every compiled suite
#   bash verification/run-all.sh weather    # only suites whose name contains this
#
# Prerequisite: the compiled suites must exist. Build them first -
#   node verification/selfcheck/build.mjs
# Exit: 0 only if every discovered suite ran and reported 0 failures.

set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUTLIB="$HERE/out/lib"
FILTER="${1:-}"

if [ ! -d "$OUTLIB" ]; then
  echo "ERROR: $OUTLIB does not exist."
  echo "Build the compiled suites first:"
  echo "    node verification/selfcheck/build.mjs"
  exit 2
fi

suites=()
while IFS= read -r f; do
  n="$(basename "$f" .test.mjs)"
  [ -n "$FILTER" ] && case "$n" in *"$FILTER"*) : ;; *) continue ;; esac
  suites+=("$n")
done < <(find "$OUTLIB" -maxdepth 1 -name '*.test.mjs' | sort)

if [ "${#suites[@]}" -eq 0 ]; then
  echo "ERROR: no *.test.mjs found in $OUTLIB"
  echo "Nothing was checked. This is not a pass."
  exit 2
fi

total_pass=0
total_fail=0
total_silent=0
total_timeout=0

# Per-suite ceiling. Without it one suite that blocks stops the whole report -
# which is what happened in the sandbox, where node_modules is a symlink into a
# Windows-mounted folder and import('jsdom') through that mount stalls for
# minutes. A hung suite is a timeout, not a pass, and the run continues.
# Override with SUITE_TIMEOUT=NN. (Windows runs with a local node_modules do not
# hit this; the default is generous.)
LIMIT="${SUITE_TIMEOUT:-180}"
if command -v timeout >/dev/null 2>&1; then
  runner=(timeout "$LIMIT")
else
  # No timeout(1) available. Empty array, and the run below uses ${runner[@]+"${runner[@]}"}
  # because under `set -u` an empty array expansion is an error in bash older than 4.4.
  runner=()
fi

printf 'discovered %d suite(s) in out/lib (per-suite limit %ss)\n' "${#suites[@]}" "$LIMIT"
for t in "${suites[@]}"; do
  # ${runner[@]+"..."} rather than "${runner[@]}": this script runs under `set -u`,
  # and expanding an EMPTY array is an unbound-variable error on some bash versions.
  out="$(${runner[@]+"${runner[@]}"} node "$HERE/run.mjs" "$HERE/out/lib/${t}.test.mjs" 2>&1)"
  rc=$?
  if [ "$rc" -eq 124 ]; then
    printf '%-28s TIMED OUT after %ss - counted as a failure\n' "$t" "$LIMIT"
    total_timeout=$((total_timeout + 1))
    total_fail=$((total_fail + 1))
    continue
  fi
  line="$(printf '%s\n' "$out" | grep '=====' | tail -1)"
  p="$(printf '%s' "$line" | sed -n 's/.*[ :]\([0-9]\{1,\}\) passed.*/\1/p')"
  f="$(printf '%s' "$line" | sed -n 's/.*[ :]\([0-9]\{1,\}\) failed.*/\1/p')"

  if [ -z "$line" ]; then
    # No summary at all. This is the false green: it used to print a warning and
    # add nothing to the failure count, so the script could still exit 0.
    printf '%-28s NO SUMMARY - counted as a failure\n' "$t"
    printf '%s\n' "$out" | tail -6 | sed 's/^/      /'
    total_silent=$((total_silent + 1))
    total_fail=$((total_fail + 1))
    continue
  fi

  p="${p:-0}"
  f="${f:-0}"

  # A suite that reports 0 passed and 0 failed has a summary but ran nothing.
  # weatherSafe.behavioural is exactly this today. "0 failed" from zero tests is
  # not a pass - it is the same absence of evidence as no summary at all.
  if [ "$p" -eq 0 ] && [ "$f" -eq 0 ]; then
    printf '%-28s 0 passed, 0 failed - RAN NO TESTS, counted as a failure\n' "$t"
    printf '%s\n' "$out" | tail -4 | sed 's/^/      /'
    total_silent=$((total_silent + 1))
    total_fail=$((total_fail + 1))
    continue
  fi

  printf '%-28s %s passed, %s failed\n' "$t" "$p" "$f"
  if [ "$f" -ne 0 ]; then
    printf '%s\n' "$out" | grep -i -m 8 'FAIL\|Error' | sed 's/^/      /'
  fi
  total_pass=$((total_pass + p))
  total_fail=$((total_fail + f))
done

echo "-------------------------------------------"
printf 'TOTAL: %d passed, %d failed across %d suite(s)\n' \
  "$total_pass" "$total_fail" "${#suites[@]}"
if [ "$total_silent" -ne 0 ]; then
  printf '  of which %d suite(s) ran no tests at all (no summary, or 0 of 0)\n' "$total_silent"
fi
if [ "$total_timeout" -ne 0 ]; then
  printf '  of which %d suite(s) timed out (raise SUITE_TIMEOUT, or run where node_modules is local)\n' \
    "$total_timeout"
fi
# The radar outlook harness is NOT a *.test.mjs suite - it is a standalone
# component-tree render, so the discovery loop above can never pick it up. Run
# it explicitly. Added 2026-12-22 the day a root->Fixed copy silently deleted
# the outlook block from WeatherRadar.tsx and every other stage stayed green.
# --control-out=DIR is optional; supply a SECOND compiled tree if you want the
# "this capability is genuinely new" control too.
if [ -f "$HERE/radar-outlook.check.mjs" ]; then
  echo "-------------------------------------------"
  if [ "${RADAR_SKIP:-0}" = "1" ]; then
    printf '%-28s SKIPPED (RADAR_SKIP=1)\n' "radar-outlook"
  else
    radar="$(${runner[@]+"${runner[@]}"} node "$HERE/radar-outlook.check.mjs" 2>&1)"; rrc=$?
    if [ "$rrc" -eq 124 ]; then
      printf '%-28s TIMED OUT after %ss - counted as a failure\n' "radar-outlook" "$LIMIT"
      total_timeout=$((total_timeout + 1)); total_fail=$((total_fail + 1))
    elif [ "$rrc" -ne 0 ]; then
      printf '%-28s FAILED (exit %s)\n' "radar-outlook" "$rrc"
      printf '%s\n' "$radar" | grep -i -m 8 'FAIL' | sed 's/^/      /'
      total_fail=$((total_fail + 1))
    else
      printf '%-28s %s\n' "radar-outlook" "$(printf '%s\n' "$radar" | grep 'ALL CHECKS' | tail -1)"
      total_pass=$((total_pass + 1))
    fi
  fi
else
  echo "-------------------------------------------"
  printf '%-28s MISSING - counted as a failure\n' "radar-outlook"
  total_fail=$((total_fail + 1))
fi

# What this script CANNOT cover, said out loud instead of being a silent gap.
# It reads out/lib, which is built from THIS tree (the Fixed working copy).
# src/lib in the repo root also carries contentSecurityPolicy.test.ts, which this
# tree does not have, so the highest number this script can ever report is the
# suite count of the tree it is standing in - not the whole project. A green here
# means "every suite this tree compiles", and that is the honest claim.
PROJECT_DIR="$(cd "$HERE/.." 2>/dev/null && pwd || echo "$HERE/..")"
if [ -d "$PROJECT_DIR/src" ]; then
  printf 'scope: suites compiled from %s/src only\n' "$PROJECT_DIR"
else
  printf 'scope: %s (no src/ next to it - this ran against a copied-out tree)\n' "$PROJECT_DIR"
fi
[ "$total_fail" -eq 0 ]
