# CI lint keeps failing — root causes, what was fixed, what is verified

Date: 2026-12-16. Repo: `My weather pal` (root = the tree Lovable builds).
HEAD before this work: `e9b32d9` (= `origin/main`). **Nothing was committed.**

---

## 1. The log you pasted, read correctly

```
$ eslint .
✖ 493 problems (492 errors, 1 warning)
  492 errors and 0 warnings potentially fixable with the `--fix` option.
error: script "lint" exited with code 1
```

Only 8 files are involved, and all 492 errors are `prettier/prettier` — i.e. line-wrapping
of long translated strings. They are *not* code errors. `eslint.config.js` loads
`eslint-plugin-prettier/recommended`, so formatting counts as lint, and `bun run lint`
is literally `eslint .`.

The 1 warning is pre-existing and harmless: `src/components/OutfitRecommendation.tsx:582`
`react-refresh/only-export-components`. Warnings do not fail CI.

---

## 2. Root cause A — the working tree was mid-edit and BROKEN (fixed)

The files in `My weather pal/src/` at 15:45 today were produced by a hand-written
line-number patcher, **`tmp_apply_prettier.py`** (tracked since `4cd2189`, 13:47 today).
Its `break_object_entry()` captures the trailing comma as part of the value and then adds
another comma after moving the string — so an entry became:

```ts
    wear_biz_mild:
      "Structured blazer or cardigan, breathable dress shirt, and lightweight trousers.""
```

That is an **extra closing quote and a missing comma**: a syntax error.

Measured in the working tree before this fix:

| check | result |
|---|---|
| lines ending `""` across `src` | 438 (419 real corruption in 8 i18n files; 3 legitimate: `WeatherRadar.tsx` `alt=""` ×2, `monetization.ts` `\|\| ""`) |
| `tsc --noEmit` | **1,921 errors** (`TS1002 Unterminated string literal` + `TS1005`) |
| `eslint src` | 8 × `Parsing error: Unterminated string literal` |
| `prettier --check` | `SyntaxError` in each of the 8 files |

So it was not only CI: **root would not have built in Lovable.** GitHub was fine — HEAD's
committed blobs contain zero of these (verified with `git show HEAD:<file>`).

**Fix applied:** restored all 8 files from `Fixed/my-weather-pal-2-main/` (byte-identical,
md5-verified). Corrupted copies backed up to `Fixed/backups-2026-12-16-root-i18n-corrupt/`
(matched by `.gitignore`'s `Fixed/*backup*/`, so it is not a commit candidate).

**Proof that no translation was lost.** Both versions were compiled with the TypeScript
API and every leaf string compared:

```
alertTranslations.ts   721 leaf values   differing 0
i18nExtra.ts           948              differing 0
i18nExtraPart2.ts     1264              differing 0
i18nExtraPart4.ts     2146              differing 0
i18nExtraPart5.ts      182              differing 0
i18nExtraPart6.ts     1666              differing 0
hi.ts                  545              differing 0
th.ts                  630              differing 0
TOTAL                 8102              differing 0
```

The 8 files differ from HEAD **only in where lines break.** No key added or removed
(identical key lists), no string changed.

---

## 3. Root cause B — prettier version skew: no layout can ever satisfy CI (fixed, and this is the loop-ender)

| where | prettier |
|---|---|
| CI (`bun install` reads `bun.lock`) | **3.9.9** |
| this machine's `node_modules` (root *and* Fixed) | **3.10.1** |
| `package.json` declares | `^3.7.3` (so any 3.x is legal) |
| `package-lock.json` (npm — CI does not use it) | 3.10.1 |

`bunfig.toml` sets `minimumReleaseAge = 86400`, so CI deliberately skips packages newer
than 24 h — that is why CI sat on 3.9.9 while 3.10.1 was installable locally.

I downloaded the **actual prettier 3.9.9** and ran both versions over the same files:

| layout | 3.10.1 (your machine) | 3.9.9 (CI) |
|---|---|---|
| 3.10.1's own canonical layout | clean, 0 | wants **+406 more breaks** (per file 9 / 9 / 4 / 1 / 2 / 14 / 7 / 17) |
| 3.9.9's own canonical layout | flags **all 8 files** | clean, 0 |

Each version is idempotent on its own output, but **the two never converge.** Formatting
alone therefore cannot end this: commit `4b06303`, `50e8dad` and `e9b32d9` are all
"apply prettier formatting" and CI was red after every one. Your commit message for
`e9b32d9` already named it ("prettier version skew") — the diagnosis was right, the
attempted cure (manually matching 3.9.9's wrapping) cannot work while the local
formatter is 3.10.1, and that attempt is where the corruption in §2 came from.

Position check confirming which tree CI linted: of 61 sampled `Insert` positions in your
log, **59 land exactly on the `key:` ends of HEAD's (`e9b32d9`) layout**; the other 2 are
past end-of-file because HEAD is shorter than the logged file. Against the Fixed tree's
layout only 1 of 61 matches. So CI was linting the pushed root tree — not `Fixed/`
(which `eslint.config.js` already ignores).

Counts differ (log 492 errors vs my 3.10.1 mirror 524) — that difference *is* the version
skew. I could not run 3.9.9 inside eslint: the standalone build I could fetch lacks the
plugin set eslint needs. So the match I verified is of **positions**, not counts.

**Fix applied:** the 8 translation data tables added to `.prettierignore` in **both** trees.
`eslint-plugin-prettier` calls `prettier.getFileInfo(..., ignorePath: ".prettierignore")`
and skips ignored files (`node_modules/eslint-plugin-prettier/worker.mjs` lines 40–52),
so eslint stops applying *either* version's opinion to pure data tables. Real code stays
formatted.

---

## 4. Verified results

Method: a fresh mirror built with `git archive HEAD -- . ':!Fixed'` (so `Fixed/` is absent
exactly as in a real clone), with the working-tree versions substituted for the 9 changed
files, and `node_modules` linked in. Commands are the repo's own, run through Node:

```
node node_modules/eslint/bin/eslint.js .          # = bun run lint
node node_modules/prettier/bin/prettier.cjs --check .
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
```

| check | HEAD alone | HEAD + this fix |
|---|---|---|
| `eslint .` | **exit 1**, 524 errors / 1 warning | **exit 0**, 0 errors / 1 warning |
| `prettier --check .` | 8 files flagged | **exit 0**, clean |
| `tsc --noEmit` | 0 errors | **0 errors** |

Robustness (the point that ends the loop): the same mirror rebuilt with **3.9.9's**
canonical layout instead of 3.10.1's → `eslint .` **still exit 0**. CI is now green
regardless of which formatter version produced the last commit.

Version-skew blast radius, measured: 3.9.9 run over all **165** non-data `src` files found
only `src/routeTree.gen.ts` disagreeing — and that file is already in `.prettierignore`,
so it never reaches eslint. Nothing outside the 8 data tables is exposed.

Negative controls, so the green is not hollow:
- A deliberately unformatted `src/__control.ts` added to the same mirror → eslint caught it
  (`1:23 error Insert`, exit 1) in the same run where the 8 tables were skipped. The rule
  is still live; only data tables are exempt.
- eslint/prettier/tsc against HEAD alone reproduced the red, so the mirror is faithful.

No `git status` / `add` / `commit` was ever run from the sandbox (only `log`, `show`,
`diff`, `ls-files`, `archive`, `ls-remote`) — `.git/index.lock` confirmed absent.

---

## 5. What is uncommitted right now

`git diff --stat HEAD -- . ':(exclude)Fixed'` → 9 files:

```
.prettierignore                  |  19 +
src/lib/alertTranslations.ts     |  48
src/lib/i18nExtra.ts             | 165
src/lib/i18nExtraPart2.ts        | 162
src/lib/i18nExtraPart4.ts        |  51
src/lib/i18nExtraPart5.ts        |  60
src/lib/i18nExtraPart6.ts        | 870
src/locales/hi.ts                | 117
src/locales/th.ts                | 102
```

Committing and pushing these is what turns CI green. `Fixed/my-weather-pal-2-main/.prettierignore`
got the same entries (Fixed is gitignored territory in spirit but tracked — check before
`git add -A`; `.gitignore` covers `Fixed/*backup*/` but not `Fixed/` itself).

---

## 6. Decisions left to you (I did not change these)

1. **Pin prettier** so machine and CI agree: `package.json` `"prettier": "^3.7.3"` →
   `"3.9.9"`. Not required any more (the ignore fix is version-independent) and I avoided
   it because editing `package.json` changes what Lovable's sandbox installs. Do it if you
   want local `bun run format` output to match CI byte-for-byte.
2. **`tmp_apply_prettier.py` should be deleted.** It is tracked, it is what produced §2, and
   it is a footgun: formatting must come from `bun run format` or `eslint --fix`, never from
   hand-patched line numbers.
3. **CI does plain `bun install` in all 5 jobs** — no `--frozen-lockfile` — so CI silently
   rewrites `bun.lock` on every run. Worth pinning, but expect lockfile churn.
4. **4 files still differ between root and Fixed** (I left all 4 alone; root is what Lovable
   builds and it typechecks at 0):
   - `src/components/GuideAstronomySection.tsx` — root keeps long one-liners, Fixed wrapped
     them. Cosmetic, both parse.
   - `src/hooks/useWeatherView.ts` — root: `const w: Weather = weather!` (non-null
     assertion). Fixed: guarded `Weather | null` + optional chaining. **Root is the less
     safe one here**; earlier notes said sync root→Fixed, but this specific line argues the
     opposite. Your call.
   - `src/lib/weather.test.ts`, `src/lib/weatherSafe.test.ts` — root's versions match the
     Dec 16 `is_day` null-unknown decision; Fixed still expects the old behaviour. Tests only.
   - `src/locales/th.ts.test-pv` — stray junk file tracked in root's `src/`, absent from
     Fixed. Not linted (bad extension) but it is committed cruft; suggest deleting it.
5. `src/lib/contentSecurityPolicy.test.ts` exists in root and **not** in Fixed — root is
   ahead there; a Fixed→root copy would not be safe for these 8 files' siblings without
   checking each direction individually.

Note on `AGENTS.md`: it protects translations. What changed here is line breaks only, with
8,102 leaf strings proven identical — but it is still translation files, so it is flagged.


---

## Addendum 2026-12-17 — why the push said "Everything up-to-date", and the helper that prevents it

**Cause.** Two commit attempts sent nothing. `git commit` commits only what `git add`
put in the index; with nothing staged it prints the file list, creates **no commit**, and
`git push` then truthfully answers `Everything up-to-date`.
- attempt 1 ran `it add …` — the `g` was dropped, so nothing was staged.
- attempt 2 ran `git commit` with nothing staged.
Evidence on disk: `.git\COMMIT_EDITMSG` holds the message typed at 06:06 while the index
still holds HEAD's copy of every file and the newest commit is still `e9b32d9`. Verified in a
scratch repo: a no-staged commit exits 1 and writes COMMIT_EDITMSG anyway, which is why the
message looks like a commit happened.

**State confirmed 2026-12-17 (read-only git).** HEAD == origin/main == `e9b32d9`, ahead/behind
`0 0`, no commit anywhere matches the intended message, `.git/index.lock` absent. The 10 tracked
files (the 9 from this round + `Fixed/my-weather-pal-2-main/.prettierignore`) are modified in the
working tree only. The 8 i18n files are md5-identical to their `Fixed/` copies and show 0
corruption signatures.

**Fix re-verified from scratch** (mirror = `git archive HEAD -- . ':!Fixed'` + the working-tree
files overlaid + linked node_modules): `tsc --noEmit` 0 errors · `eslint .` 0 errors + 1
pre-existing warning · `prettier --check .` clean. Negative control (HEAD only): 524 errors, all
524 inside the 8 tables now in `.prettierignore`, 0 elsewhere. Prettier **3.9.9** (re-fetched from
jsDelivr, version reported by the loaded module) flags only `routeTree.gen.ts` across the 165
non-ignored src files, and that file is already ignored → the tree passes CI's lint under both
prettier versions.

**GitHub CI history.** CI#21 (`50e8dad`) is the only green run. #22 `4cd2189`, #23 `12fa1df`,
#24 `e9b32d9` each have exactly one error, on the `Lint & Type Check` job's `bun run lint` step
(CI#24's annotation points at log line 522). **Tests passed** on #23/#24; Build and the two bundle
jobs show 0s because `needs:` blocked them.

**New helper.** `Fixed/root-tools/PUSH_CI_PRETTIER_FIX.bat` — stages 13 named paths one command
at a time, refuses to run `git commit` when `git diff --cached --quiet` reports nothing staged,
refuses to push unless `git merge-base --is-ancestor` shows a fast-forward, tags HEAD as
`pre-push-2026-12-17`, and prints HEAD vs origin/main afterwards. No `--force`, no rebase, no
`git add -A`. Pass `--yes` to skip the confirmation prompt.
Validated: `paren_check.mjs` 0 parse defects (after it caught two real paren-in-block defects of
the 2026-12-11 VERIFY_ROOT class); `audit_bats.mjs` clean, with the script added to its file
list; `sim_bat.mjs` ran it end-to-end against a scratch repo with a bare remote — commit + fast-forward
push succeeded (13 files), and three negative controls all stopped correctly: nothing staged,
already-committed, and remote-ahead (which points at `PULL_PUSH.bat`).

**Harness notes for the next round.** `sim_bat.mjs` must be run from `Fixed/tools` (its selftest
looks for `sim_bat.mjs` next to itself; from the repo root it fails 21/22 for that reason alone).
It refuses `git add`/`commit`/`fetch`/`push` outright, so a push helper's git flow cannot be
exercised in the mounted repo — only in a scratch repo. It also mis-models `if not errorlevel 1`
as a **block** (it takes the else branch when cmd would take the `not` branch); the single-line
form and `if errorlevel 1 (…)` are fine, and the script was written to use only those.
