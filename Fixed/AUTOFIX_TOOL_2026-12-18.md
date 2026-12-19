# Autofix tool + RUN_ALL wiring — 2026-12-18

**Snapshot:** working tree at HEAD `bff9e43` (pushed, CI#25 green). Everything in this
round is **UNCOMMITTED**. `tsc` and `eslint` were run in-sandbox; the sandbox cannot
run vite/vitest.

---

## First: what "fix all errors in any code" can honestly mean here

Measured at the start of this round, in fresh copies of both trees:

| Tree | `tsc --noEmit` | `eslint .` | `eslint src` |
|------|----------------|------------|--------------|
| root | 0 errors | 39 problems (37 errors, 2 warnings) | 39 |
| Fixed | 0 errors | 392 problems (389 errors, 3 warnings) | — |

**Every one of root's 37 errors was `prettier/prettier`.** Zero type errors, zero
logic errors. So there was nothing semantic to auto-fix — the fixable class was
formatting, and formatting is the class that already caused CI thrash twice
(`e9b32d9`, `bff9e43`), plus a corrupted-file incident: `bff9e43`'s own message
records that `tmp_apply_prettier.py` **corrupted 8 root i18n files**.

A tool that "fixes all errors" in this repo is therefore mostly a prettier runner
unless it is honest about what it cannot do. That shaped the design.

---

## The hazard that had to be handled first

CI resolves **prettier 3.9.9** (`bun.lock` line 801); local `node_modules` has
**3.10.1** (`package-lock.json`). They disagree on how long translated strings wrap.

21 of root's 37 errors were in `src/locales/*.ts` — the 10 keys added in the
Settings round, in 12 languages. Autofixing those is precisely what reopens the loop.

Per your decision, `.prettierignore` was extended in **both** trees:

```
# Translation payloads - version skew (2026-12-18).
src/locales/*.ts
```

This matches the policy already in force for `hi.ts`, `th.ts`, the `i18nExtra*`
tables and `weather.test.ts`.

**Measured effect:** root `eslint .` 39 → 1 (the 21 locale errors disappear;
`eslint-plugin-prettier` honours `.prettierignore`, confirmed not assumed).

**The check that mattered more than the count:** formatting the locale files must
not change a single translated string. Extracted every key/value pair from all 14
locale modules using the project's own TypeScript transpiler (`as const` included)
and diffed before vs after `eslint --fix`:

> **8,030 keys across 14 files, byte-identical.**

(That check produced two false greens before it worked. The first extractor
reported "15 leaf entries" for 15 files — it had silently failed on every file and
was comparing 15 failure lines. The second used dynamic `import` on `.ts` and died
on `} as const;`, giving 15 `EVAL_FAIL` rows and again printing "IDENTICAL". Both
would have been reported as proof. The third version transpiles first and counts
8,030 keys.)

---

## Tool: `Fixed/tools/autofix.mjs`

```
node Fixed\tools\autofix.mjs                apply eslint --fix to src/ in both trees
node Fixed\tools\autofix.mjs --check        report only, change nothing
node Fixed\tools\autofix.mjs --selftest     run its own negative controls
node Fixed\tools\autofix.mjs --no-rollback  keep changes even if worse
node Fixed\tools\autofix.mjs --scope all    rewrite the whole tree (not recommended)
```

Flow: measure both trees → back up → `eslint --fix` → re-measure → **restore from
backup if anything got worse**.

Honest boundaries, stated in its own output:

- It runs `eslint --fix`. In this project that is prettier formatting plus other
  safe-fixable rules.
- It **cannot** fix type errors. Those are printed with file:line so you can act.
- It does **not** touch `verification/fixtures` or `verification/pwa/negative-control`
  — formatting a frozen known-bad sample repairs the very defect a harness exists
  to catch.
- Verification is `tsc --noEmit` + **`eslint .`**, i.e. the exact pair CI runs
  (`bun run lint` = `eslint .`). Checking only `src` here would pass locally and
  fail on GitHub.
- No git command that writes `.git\index.lock`. `node_modules` never installed into.
- `RESULT: PASS` means "no lint error a tool can fix is left", **not** "the app works".

### Two defects found in the tool while building it

1. **A 400 MB backup at the repo root.** The first version wrote backups to
   `My weather pal\backups-<date>-pre-autofix`, but `.gitignore` only ignores
   `Fixed/backups-*/` — so `git add -A` would have committed it. This is the exact
   trap documented in `.gitignore` lines 38–45. Fixed two ways: backups now go under
   `Fixed/`, and `/backups-*/` was added to root `.gitignore` (verified with
   `git check-ignore`, read-only).

2. **Backups copied `verification/out`.** `copyTree` matched bare entry names, not
   relative paths, so the directory `out` under `verification` slipped through. That
   is tsc output — hundreds of files through the Windows mount — which is why APPLY
   first ran for over 8 minutes. Backups are now scoped to what `eslint --fix` can
   actually change (`src` + the 3 config files): 195 files per tree instead of
   hundreds of thousands.

3. **`measure()` returned the wrong `tsc` value.** `return { tsc, ... }` shadowed the
   count with the raw command result object, so `agg.tsc += m.tsc` added `[object
   Object]`. Caught only because control 2 failed.

### Selftest: 25 assertions, 8 controls

The selftest is what caught items 1–3, and it initially scored **6/3 while
measuring nothing** — the scratch tree had no `eslint.config.js`, so every lint call
returned "couldn't find a config" and every count read 0. Control 1 now exists
specifically to prove eslint is actually running before any other assertion counts.

```
control 1  eslint really runs in the scratch tree
control 2  the measure CAN see a type error  (negative control)
control 3  backup + restore return the pristine bytes
control 4  --fix repairs formatting but NOT types
control 5  frozen negative-control files are never copied
control 6  isWorse() decides correctly (incl. warnings do not trigger rollback)
control 7  guard + rollback end to end: damage → detected → pristine bytes back
control 8  --no-rollback leaves the damage, as asked

selftest: 25 passed, 0 failed
```

---

## Wiring: `Fixed/RUN_ALL.bat`

```
RUN_ALL.bat FIX         autofix CHECK (dry run)
RUN_ALL.bat FIX APPLY   autofix APPLY with backup + verify + rollback
```

Also added to the `ALL` sequence documentation and the usage header.

**Bug caught by the project's own tooling.** The first version dispatched on
`if /i "%MODE%"=="FIX APPLY"`. `%~1` is only `FIX` — a second word is `%~2` — so
APPLY could never fire and `RUN_ALL.bat FIX APPLY` would have silently run the dry
check instead. Rewritten to carry `SUBMODE=%~2` and branch on it.

Verified against the real file (not a hand-typed copy — the dispatch block was
extracted from `Fixed/RUN_ALL.bat` and simulated):

```
args: 'FIX'        → RAN=CHECK
args: 'FIX APPLY'  → RAN=APPLY
args: ''           → neither FIX branch
```

`audit_bats.mjs Fixed/RUN_ALL.bat`: CRLF=482, bareLF=0, **no structural issues**.
`paren_check.mjs`: 0 parse defects. (Two `echo` lines needed `^(` `^)` escaping for
parentheses inside blocks — `audit_bats` flagged that on the first edit.)

---

## The two non-auto-fixable warnings

These needed judgement, so they were fixed by hand with the existing harness
guarding them.

**1. `AppMenu.tsx:165` — `react-hooks/exhaustive-deps`, missing `proStatus`.**
The effect already listed `proStatus.refresh`; eslint wanted `proStatus` itself.
Extracted the method to a local first:

```ts
const refreshProStatus = proStatus.refresh;
useEffect(() => {
  if (!open) return;
  refreshProStatus();
  const tick = setInterval(refreshProStatus, 60_000);
  return () => clearInterval(tick);
}, [open, refreshProStatus]);
```

`refresh` is `useCallback(…, [])` in `proStatus.ts:214`, so it is stable — identical
behaviour, honest dependency list.

**2. `OutfitRecommendation.tsx:582` — `react-refresh/only-export-components`.**
`computeOutfitRecommendation` was exported from a component file. Moved the
condition logic, chip vocabulary and outfit table — 549 lines, unchanged — into
`src/lib/outfitData.ts`. The component now exports only components.

**This one broke a harness, and the way it broke is the useful part.**
`verification/weather-data` Item 5 imports `computeOutfitRecommendation`, so
`current` mode failed. Repointed the harness at `lib/outfitData.mjs` — then prefix
mode **passed**, which should never happen:

```
Item 5 (prefix): 38C/WMO3 -> hot   ← must be "wind"
FAIL  OLD 38 C overcast rendered 'wind' — got hot
```

`run.sh` builds the prefix tree by copying **current** `src/` and overwriting a
list of fixture files. `src/lib/outfitData.ts` was not on that list, so the
"pre-fix" control silently imported the **fixed** table and validated itself. Exactly
the "is a fix wired, not just present" trap.

Fixed by generating a real pre-fix fixture from the frozen
`OutfitRecommendation.wind-before-heat.synthetic.tsx` using the same line ranges as
the extraction (confirmed to contain the `weatherCode === 2 || weatherCode === 3`
cloudy-as-wind proxy), wiring it into `run.sh`, and adding a guard that **stops the
suite** if the fixture is missing rather than letting the control pass for the wrong
reason. Guard tested by moving the fixture away — it prints `[STOP]` as intended.

Restored result:

```
current: 38C/WMO3 -> hot    38C/WMO2 -> hot    38C/WMO3/50kmh -> wind   [OK]
prefix : 38C/WMO3 -> wind   38C/WMO2 -> wind                             [OK]
===== prefix: 35 passed, 0 failed =====
[OK] shipped code behaves correctly AND the pre-fix code still fails, as required.
```

---

## Files changed

App code (byte-identical in both trees, confirmed by md5):

- `src/lib/outfitData.ts` — **new**, 549 lines moved out of the component
- `src/components/OutfitRecommendation.tsx` — data removed, import added, exports only components now
- `src/components/AppMenu.tsx` — refresh extracted to a local

Configuration:

- `.prettierignore` (both trees) — `src/locales/*.ts`
- `eslint.config.js` (root only) — added `"backups-*"` to ignores
- `.gitignore` — added `/backups-*/`

Tools:

- `Fixed/tools/autofix.mjs` — **new**
- `Fixed/RUN_ALL.bat` — FIX / FIX APPLY modes, CRLF preserved

Harness:

- `Fixed/my-weather-pal-2-main/verification/weather-data/weather-data.check.mjs` — Item 5 import repointed
- `Fixed/my-weather-pal-2-main/verification/weather-data/run.sh` — fixture wired + missing-fixture guard
- `Fixed/my-weather-pal-2-main/verification/weather-data/fixtures/OutfitRecommendationData.ts.wind-before-heat.synthetic.ts` — **new** negative-control fixture

---

## Final measured state

| Check | Result |
|-------|--------|
| root `tsc --noEmit` | **0 errors** |
| root `eslint .` (CI's lint) | **exit 0, 0 problems** |
| Fixed `tsc --noEmit` | **0 errors** |
| Fixed `eslint src` (the app code) | **exit 0** |
| Fixed `eslint .` (incl. harness artifacts) | 376 errors — pre-existing |
| outfit negative control (current + prefix) | **[OK] both modes as required** |
| `autofix.mjs --selftest` | **25 passed, 0 failed** |
| `paren_check.mjs` | 0 parse defects across 21 .bat files |
| translation values after formatting | **8,030 keys identical** |

Fixed's 376 are harness artifacts, not app code — generated
`verification/forecast/build/*.js` fixtures, `verification/selfcheck/render.test.ts`,
the settings check file. Its own pristine config already ignores `verification/out`,
`.axeprobe*` and `pwa/negative-control`. Measured on the pre-round snapshot the same
command gave **389**, so the round moved it 389 → 376. **CI runs `eslint .` on the
root tree only, where the count is 0** — so these do not affect CI or Lovable.

---

## Two things you need to do

1. **Delete `My weather pal\backups-2026-12-18-pre-autofix`** (~400 MB). It was
   created by the first version of the tool before the scoping fix, and the sandbox
   cannot delete files from your folder. It is now covered by `.gitignore`, so it is
   not a commit risk — just dead weight. The current backups go to
   `Fixed\backups-<date>-pre-autofix`, which was already ignored.

2. **`audit_bats.mjs` exits 1** because of two **pre-existing** non-ASCII characters
   — an em dash in `Fixed/PUSH_NOW.bat:6` and `Fixed/push-ci-cd.bat:12`
   (`… that lock — only the user can …`). cmd.exe renders those badly. Replacing the
   em dash with a hyphen clears it. Not introduced by this round.

Everything here is **uncommitted**. `git add` / `commit` / `push` remain yours to run.
Note `backups-2026-12-13-groupE` is already tracked in git from an earlier session —
`.gitignore` cannot untrack files git already knows.

---

## What still cannot be proven

Nothing in this round shows the app **works** in Lovable. tsc, eslint and the
harnesses prove it compiles, formats, lints and that the outfit/i18n behaviour
holds. Opening the Gallery, loading a forecast and checking the Settings countdown
in the Preview is still something only you can look at.
