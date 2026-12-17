# My Weather Pal — Complete Tool Guide
**Written 2026-12-17. Every number below was measured on this tree today, not copied from an earlier report.**

Repo root: `C:\Users\LENOVO\Downloads\My Weather Pal`
HEAD at time of writing: `bff9e43` (pushed, CI green)

---

## 0. The one thing to understand before using any of this

There are **two copies of your app** in this folder, and they are not the same thing:

| Tree | Path | What it is | Who builds it |
|---|---|---|---|
| **root** | `My Weather Pal\` | The tree Lovable and GitHub Actions actually build | Lovable preview, CI, deploy |
| **Fixed** | `My Weather Pal\Fixed\my-weather-pal-2-main\` | A private working copy inside the repo | Nobody. It is where edits get made and checked first |

`Fixed` is **inside** root. That single fact causes most of the confusion in this project:

- A fix written only into `Fixed` is **invisible in the Lovable preview**, because Lovable builds root.
- `Fixed\..\..` from `Fixed\root-tools\` is the repo root. `Fixed\..` is `Fixed`'s parent. The same-looking relative path means different things depending on which folder a script sits in — which is why every tool here resolves paths from its own location (`%~dp0`) instead of a typed-out path.
- root's `eslint.config.js` deliberately ignores `Fixed` (`{ ignores: ["dist", ".output", ".vinxi", "Fixed"] }`). Without that entry, `eslint .` in root counts `Fixed` too — and `Fixed` contributed 17,244 of root's 17,268 problems once, making CI's lint step unpassable no matter what was done to `src`.

**The rule that keeps you safe:** edit in `Fixed`, verify `Fixed`, then copy the verified files into **root**, then verify root, then commit and push. If you skip "verify root", you have verified a tree nothing builds.

---

## 1. The tool map

### 19 live `.bat` tools

| # | Tool | What it is for |
|---|---|---|
| 1 | `Fixed\RUN_ALL.bat` | One entry point for everything. Modes: `CHECKS` (default), `ROOT`, `FIXED`, `TOOLS`, `COMMIT`, `ALL` |
| 2 | `Fixed\root-tools\VERIFY_ROOT.bat` | **The important one.** 8-stage verification of the tree Lovable builds |
| 3 | `Fixed\my-weather-pal-2-main\RUN_ALL_CHECKS.bat` | 9-stage verification of the **Fixed** tree |
| 4 | `Fixed\root-tools\PUSH_CI_PRETTIER_FIX.bat` | Commit + push with a real "is anything actually staged?" gate |
| 5 | `Fixed\root-tools\PULL_PUSH.bat` | When GitHub is ahead (Lovable pushed): merge keeping our version, then push |
| 6 | `Fixed\root-tools\PUSH_WEATHER_DATA.bat` | Commit + push the 2026-12-16 weather-data round |
| 7 | `Fixed\root-tools\PUSH_CI_P3.bat` | Commit + push the 2026-12-15 CI/infra round |
| 8 | `Fixed\root-tools\BUILD_CHECK.bat` | Run whatever `typecheck` / `test` / `build` scripts package.json declares |
| 9 | `BUILD_CHECK.bat` (root) | Same as #8, byte-identical |
| 10 | `Fixed\root-tools\RUN_DEV.bat` | Start the dev server with the right package manager |
| 11 | `RUN_DEV.bat` (root) | Same as #10, byte-identical |
| 12 | `Fixed\root-tools\tsc-check.bat` | Fast typecheck of root |
| 13 | `tsc-check.bat` (root) | Same as #12 |
| 14 | `Fixed\my-weather-pal-2-main\tsc-check.bat` | Fast typecheck of Fixed |
| 15 | `Fixed\my-weather-pal-2-main\predeploy.bat` | 7-stage pre-deploy (prereqs → install → typecheck → lint → test → build → bundle analysis) |
| 16 | `Fixed\my-weather-pal-2-main\predeploy-simple.bat` | 5-stage short version |
| 17 | `Fixed\PUSH_NOW.bat` | **Superseded / stale** — pushes a specific 2026-12-06 commit |
| 18 | `Fixed\push-ci-cd.bat` | **Superseded** — bare `git push`, adds nothing, checks nothing |
| 19 | `Fixed\PUSH_I18N_TEST.bat` | **RETIRED today** — refuses to run; its job is already committed |

Plus `Fixed\my-weather-pal-2-main\predeploy.ps1` (PowerShell variant) and two shell scripts: root's `PUSH_TO_GITHUB.sh` (the current one) and `Fixed\root-tools\PUSH_TO_GITHUB.sh` (the stale 797-byte one — use root's).

### `.mjs` tools that check the tools themselves — `Fixed\tools\`

These live **outside** the app project on purpose so `eslint .`, `tsc` and vitest's include globs never pick them up.

| Tool | What it proves | Today's result |
|---|---|---|
| `paren_check.mjs` | Finds `.bat` lines cmd.exe cannot read | 19 files, 0 defects |
| `paren_check.mjs --selftest` | Proves the detector works | 14/0 |
| `audit_bats.mjs` | Structural audit of every `.bat` | 19 audited, 0 problems |
| `sim_bat.mjs` | Runs a `.bat`'s control flow in a Linux sandbox | — |
| `sim_bat_selftest.mjs` | Proves the simulator is trustworthy | 22/0 |
| `check-tools.mjs` | `node --check` on every tool script | 67 files, all parse |
| `deploy_gate_test.mjs` | Negative control for the deploy.yml CI gate | 10/0 |

### `.mjs` helpers the `.bat` scripts call — `Fixed\root-tools\`

| Tool | Used by | What it does |
|---|---|---|
| `normalize-eol.mjs` | `VERIFY_ROOT.bat` | Normalises line endings, or `--check` report-only. Never touches `.bat`/`.cmd`/`.ps1` |
| `commit-preview.mjs` | `PULL_PUSH.bat`, `RUN_ALL.bat COMMIT` | Shows exactly what a commit would contain, without touching git's index |
| `resolve-remote-changes.mjs` | `PULL_PUSH.bat` | Decides merge-vs-push by comparing HEAD to origin/main |
| `check-eslint-ignores.mjs` | `VERIFY_ROOT.bat` stage 7 | Proves root's `eslint.config.js` ignores `Fixed` |
| `assert-scratch.mjs` | `VERIFY_ROOT.bat` | Asserts the scratch tree is where it should be before anything is deleted |

---

## 2. Four rules that prevent most of the pain

**Rule 1 — cmd.exe needs CRLF and ASCII in a `.bat`.**
An LF-only batch file gets chopped into fragments. The classic symptom:

```
'IFICATION' is not recognized as an internal or external command
```

That is `rem  ...VERIFICATION...` being cut mid-word. After **any** `.bat` edit:

```
node Fixed\tools\paren_check.mjs Fixed\root-tools\VERIFY_ROOT.bat
node Fixed\tools\audit_bats.mjs
```

**Rule 2 — a guard written on one line cannot be proven.**
`if errorlevel 1 goto :fail` is legal cmd. But `sim_bat.mjs` cannot execute that shape — it lists it under `UNHANDLED constructs` and **silently skips it**, so the simulated script sails past a guard that would have stopped the real one. Write guards as blocks so they can be proven:

```bat
if errorlevel 1 (
  goto :fail
)
```

Three of today's fixes were unprovable until they were rewritten in block form.

**Rule 3 — never run git that touches the index from a script you did not write.**
`git status`, `git add`, `git commit`, `git checkout`, `git stash`, `git tag` all create `.git\index.lock`. In a mounted folder that lock sometimes cannot be deleted automatically, and then **your own** git commands fail with:

```
fatal: Unable to create '.../index.lock': File exists.
```

Fix, in cmd:

```bat
cd /d "C:\Users\LENOVO\Downloads\My Weather Pal"
del ".git\index.lock"
```

`RUN_ALL.bat` deliberately never runs index-writing git — its `COMMIT` mode prints the same information with `git ls-tree` and local hashing.

**Rule 4 — a check that cannot fail is not a check.**
Every verification script here should have a **negative control**: a known-bad input it is required to reject. If the control passes, the good result means nothing. `VERIFY_ROOT.bat` stage 6 does exactly this, and today one of them had quietly stopped working (see §7).

---

## 3. Daily workflow — the commands, in order

### A. You changed app code (in Fixed)

```bat
:: 1. Verify the tree you edited
Fixed\my-weather-pal-2-main\RUN_ALL_CHECKS.bat

:: 2. Copy the verified files into ROOT (see COPY_FIXED_VERSION.md)

:: 3. Verify the tree Lovable actually builds
Fixed\root-tools\VERIFY_ROOT.bat

:: 4. Open Lovable and LOOK at it. Nothing below proves the app renders.
```

### B. You want one command for all of it

```bat
Fixed\RUN_ALL.bat ALL
```

`ALL` = `CHECKS` (root then Fixed) + `TOOLS` (the `.bat` helpers themselves) + `COMMIT` (what would be committed). Note that `RUN_ALL.bat` with **no** argument defaults to `CHECKS`, which never touches the tools. A `RUN_ALL` PASS does not by itself mean the `.bat` files were audited — run the `TOOLS` mode or `node Fixed\tools\audit_bats.mjs`.

### C. Before committing

```bat
Fixed\root-tools\VERIFY_ROOT.bat
Fixed\RUN_ALL.bat COMMIT
```

`COMMIT` shows what would go in. **Read it.** `git add -A` in this repo once committed ~196 MB of backup archives; `.gitignore` now covers `Fixed\backups-*/` and `Fixed\tools-fix*/`, but files git *already tracks* are not hidden by those rules.

### D. Committing and pushing

GitHub is not reachable from my sandbox, so **you** run these on Windows.

Normal case (nothing on GitHub that you lack):

```bat
Fixed\root-tools\PUSH_CI_PRETTIER_FIX.bat --yes
```

Rejected case — `! [rejected] main -> main (fetch first)`, meaning Lovable pushed to main:

```bat
Fixed\root-tools\PULL_PUSH.bat
```

Never force-push in this project. `PULL_PUSH.bat` tags your pre-pull state, merges with our version winning on conflicts, verifies, then pushes — and `git reset --hard pre-pull-<date>` gets you back exactly where you started.

**If a push says `Everything up-to-date`, nothing was staged.** That is not success; that is an empty commit attempt. `git commit` commits only what `git add` put in the index. This exact mistake happened twice (a dropped `g` in `it add`, then a commit with an empty index) and both times the message read like success. `PUSH_CI_PRETTIER_FIX.bat` exists to make that impossible: its stage 3 runs `git diff --cached --quiet`, which exits 1 when the index differs from HEAD, and it **refuses to run `git commit`** if nothing is staged.

### E. After pushing

Check GitHub Actions → workflow **CI** → jobs `Lint & Type Check`, `Tests`, `Build`. Then **Deploy** — which only runs if CI passed. One quirk to expect: the push that *installs* a new `deploy.yml` does not itself trigger a deploy, because GitHub reads the copy on the default branch. The gate takes effect from the push *after*.

### F. You edited a `.bat` file

```bat
node Fixed\tools\paren_check.mjs <that .bat>
node Fixed\tools\audit_bats.mjs
node Fixed\tools\sim_bat.mjs <that .bat>
```

Or `Fixed\RUN_ALL.bat TOOLS`, which runs the audit pair for you.

---

## 4. Each `.bat` tool in detail

### `Fixed\root-tools\VERIFY_ROOT.bat` — the main verification tool

Eight stages against a scratch copy of root:

| Stage | What it does |
|---|---|
| 1/8 | Builds scratch copies in `%TEMP%` (root copy, excluding nested `Fixed`) + `mklink /J` to Fixed's `node_modules` |
| 1b/8 | Reports line endings actually on disk (report only, writes nothing) |
| 2/8 | `tsc --noEmit -p tsconfig.json` |
| 3/8 | `eslint .` |
| 4/8 | `prettier --check` on `src/**/*.{ts,tsx}` and `public/sw.js` |
| 5/8 | PWA harnesses against **root's own** `public\` (manifest 20 checks, sw-behaviour 39 checks) |
| 6/8 | **Negative control** — the known-bad worker must FAIL |
| 6b/8 | The tool scripts themselves — syntax and usability |
| 7/8 | Config guard — root's `eslint.config.js` ignores `Fixed` |
| 8/8 | Cleans scratch, then re-checks the toolchain still exists |

Prerequisite: `Fixed\my-weather-pal-2-main\node_modules` must exist. If no toolchain exists anywhere, stages report **SKIP, not PASS**.

**Junction safety, which matters:** stage 8 `rmdir`s the junction **before** `rmdir /s` the scratch folder. Running `/s` on a junction follows it into `Fixed\node_modules` and destroys the install. That is why stage 8 re-checks the toolchain afterwards.

What a PASS means: the root tree compiles, lints, formats, and passes the PWA harnesses.
What it does NOT mean: the app works in Lovable. Open the Gallery and load a forecast yourself.

### `Fixed\my-weather-pal-2-main\RUN_ALL_CHECKS.bat` — Fixed-tree verification

Nine stages: node present → scanner self-test → compile src to runnable `.mjs` → static i18n scan → security validators + CSP → `tsc --noEmit` → vitest render/axe → lint report (advisory) → `vite build`.

Known sandbox-only limitation, not a defect: stage 4's *second* negative control can't run where a sabotaged copy has no `node_modules` (`Cannot find package 'clsx'`). Control 1 does run.

Its header claim "this tree carries thousands of pre-existing eslint problems, so a lint pass is not achievable" was **corrected today** — `eslint src` in Fixed is 0 errors, and a stage-8 PASS is real signal, not noise.

### `Fixed\root-tools\PUSH_CI_PRETTIER_FIX.bat` — the safe commit/push script

Six stages. Preflight refuses to run while `.git\index.lock` exists. Stages the paths **one `git add` per file** (13 of them) so a failure names the file. Stage 3 asks git directly whether the index differs from HEAD and refuses to commit if it doesn't. Stage 5 checks there is something to push and that GitHub is inside our history. No `--force`, no rebase, no history rewrite. Tags the pre-script HEAD as `pre-push-2026-12-17`, so `git reset --hard pre-push-2026-12-17` undoes everything.

Run with `--yes` to skip the confirmation prompt.

### `Fixed\root-tools\PULL_PUSH.bat` — when GitHub is ahead

For `! [rejected] main -> main (fetch first)`. Semantics of "keep our version", exactly:

- both sides edited a file → **our** version wins; Lovable's version is parked in `%TEMP%\mwp-pull-report\incoming`, not deleted
- only Lovable edited → kept
- only we edited → kept as-is
- we edited, Lovable deleted → our version stays
- we deleted, Lovable edited → our deletion stands, the edit is listed in `PULL_RESULT.txt`

**Read `PULL_RESULT.txt`.** If something you expected Lovable to have fixed is missing afterwards, it is named there. Merge rather than rebase, because a rebase rewrites published commits.

### `Fixed\my-weather-pal-2-main\predeploy.bat` — 7-stage pre-deploy

Prereqs (node, npm, package.json) → `npm ci --legacy-peer-deps` → typecheck → lint → tests → build → optional bundle analysis. Every stage is followed by `if errorlevel 1 goto :fail`. This one was already correct.

### `Fixed\my-weather-pal-2-main\predeploy-simple.bat` — 5-stage short version

Install → typecheck → lint → tests → build. **Broken until today**: a failed stage printed `[X] FAILED: ESLint + Prettier` and then the script carried on to print **"ALL ESSENTIAL CHECKS PASSED — Ready to deploy."** and exit 0. See §7 fix 11.

Uses **npm** while CI and `bun.lock` use **bun**, so it can install a different dependency tree than CI tests. Left as npm deliberately — switching package managers re-resolves everything and that is your decision.

### `Fixed\root-tools\BUILD_CHECK.bat` and root's copy

Detects the package manager from the lockfile (`bun.lock` → bun, `pnpm-lock.yaml` → pnpm, `yarn.lock` → yarn, else npm), then runs `typecheck`, `test` (or `test:run`), and `build` — skipping any that package.json doesn't declare. Note: this repo's package.json has **no `typecheck` script**; it has `lint`, `test`, `test:run`, `build`, so typecheck is skipped here and covered by the `tsc-check` tools instead.

### `Fixed\root-tools\tsc-check.bat`, root's `tsc-check.bat`, Fixed's `tsc-check.bat`

Fast one-command typecheck. All three were rewritten today (see §7 fix 4). Exit codes now: `0` no type errors, `1` type errors, `2` cannot run.

### `Fixed\RUN_DEV.bat`… `RUN_DEV.bat` (root and root-tools, identical)

Starts `vite dev` via the detected package manager. Detects bun and confirms `node_modules` before starting.

### Superseded — keep for history, don't run

- **`Fixed\PUSH_NOW.bat`** — hardcoded `cd /d "C:\Users\LENOVO\Downloads\My Projects\My weather pal"`, runs `git status` (index.lock hazard), pushes a specific 2026-12-06 commit (`4e9d0b2`) that was pushed long ago. Its own header says it should build first; it does build, with a gate.
- **`Fixed\push-ci-cd.bat`** — bare `git push`, stages nothing, checks nothing. Also runs `git status`.
- **`Fixed\PUSH_I18N_TEST.bat`** — **retired today**. Running it with no argument prints a retirement notice and exits 2 without touching git. If you genuinely want the old body, run `Fixed\PUSH_I18N_TEST.bat RUN-ANYWAY`. Why it was retired is in §7 fix 6.
- **`Fixed\root-tools\PUSH_TO_GITHUB.sh`** — the stale 797-byte version. Root's `PUSH_TO_GITHUB.sh` (2,462 bytes) is the current one and handles the `fetch first` rejection. Both use Git-Bash paths (`/c/Users/...`), not WSL.

---

## 5. The tool-checking `.mjs` scripts

All of these are run from the repo root with `node`.

### `node Fixed\tools\paren_check.mjs`

Finds `.bat` lines cmd.exe cannot read. Why it exists: on 2026-12-11 you ran `VERIFY_ROOT.bat`, it printed stages 1 and 1b, then

```
would was unexpected at this time.
```

and stopped. Stages 2–8 never ran. The cause was line 139:

```bat
echo   so a fresh checkout (what CI and Lovable build) would not show them.
```

cmd.exe finds the end of a `( )` block by **counting parentheses across physical lines**. It does not know the text is a message. `(what CI and Lovable build)` read as an opener then a closer moved the block boundary onto that line, and the leftover words — `would not show them.` — were parsed as a command. Inside a block, parentheses in echoed text must be escaped as `^(` and `^)`.

Usage:

```
node Fixed\tools\paren_check.mjs                       # every live .bat
node Fixed\tools\paren_check.mjs <file-or-folder> ...  # your own set
node Fixed\tools\paren_check.mjs --fix                 # escape them, CRLF preserved
node Fixed\tools\paren_check.mjs --selftest            # prove the detector works
PAREN_CHECK_STYLES=1 node Fixed\tools\paren_check.mjs  # also list comment-line parens
```

Exit: `0` clean, `1` defects or a missing expected tool, `2` nothing to check.

### `node Fixed\tools\audit_bats.mjs`

Structural audit of every `.bat`: line endings, BOM, non-ASCII characters, label/goto resolution, paren balance, paren **position** inside blocks, and tool flags current tooling rejects (e.g. `--no-warn`, which is invalid on eslint 9). It imports `paren_check.mjs`'s detector — without it the audit cannot see paren-in-block defects, which is the class of bug that aborted `VERIFY_ROOT.bat`.

### `node Fixed\tools\sim_bat.mjs <path.bat>`

Runs a `.bat`'s control flow in a Linux sandbox by emulating cmd semantics: `@echo off/on`, `setlocal`/`endlocal`, `set "K=V"`, `if [not] errorlevel N`, `if [not] exist`, `if A==B`, `for /f "tokens=*" %v in ('cmd') do`, `>` / `>>` / `2>&1`, `del`, `type`, `echo`, `findstr /i /c:`, `pushd`/`popd`, `cd /d`, `call other.bat`, labels + `goto` (forward and back). `node <args>` runs for real. `SIM_STUB_NATIVE=1` substitutes a synthetic exit 0 for vitest/vite/eslint so PASS branches can be exercised.

It **refuses** any file that is not CRLF-clean, and refuses any file whose blocks don't parse the way cmd reads them — because a PASS from a mismatched model is exactly the false assurance that cost a wasted run before.

**What it does NOT model** (listed as `UNHANDLED constructs`, skipped silently → false green risk): single-line `if cond goto :label`, `fc`, `where <anything but node>`, `%CD%`, `2>nul` on some commands, `for` without `/f`, some `if defined` variants.

**What it deliberately refuses**: git subcommands that write the index or refs — `add`, `commit`, `status`, `checkout`, `stash`, `tag`, `push`, `fetch`, `rm`, `reset`. It allows read-only ones: `--version`, `log`, `show`, `diff`, `ls-files`, `ls-tree`, `cat-file`, `rev-parse`, `rev-list`, `show-ref`, `branch`, `remote`. `git status` is refused on purpose: it refreshes the index and therefore creates `index.lock`.

`del` executes its branch but does not delete. `set /p` is answered empty, so a confirmation prompt cannot block a simulated flow.

**Sandbox recipe that matters:** simulate against a **space-free path**. `sim_bat` cannot resolve `..\..\` through a folder name containing spaces, so running it directly against `My weather pal\` makes every stage fail on the toolchain path and the whole result is meaningless. Copy the repo to `/tmp/batsim` first. And use `tar -cf - . | tar -xf -` rather than `cp -a` — a truncated copy produced a false "2 parse defects" today.

### `node Fixed\tools\sim_bat_selftest.mjs`

Validates the simulator itself against cmd semantics with known answers, including negative controls: an LF-only file must be refused, `goto` to an unknown label must error, an inline `( ... ) else ( ... )` must be refused rather than silently skipped. **22 checks today.** Run it before believing anything `sim_bat.mjs` says.

### `node Fixed\tools\check-tools.mjs`

`node --check` on every `.mjs`/`.js`/`.cjs` under the tool folders (67 files today), plus: each `.bat`-wrapped helper must at least reach its own usage line when called bare. A helper that dies before printing usage is not fit to be wrapped by a batch file.

Why it exists: on 2026-12-10 `resolve-remote-changes.mjs` — the helper `PULL_PUSH.bat` uses to decide merge-vs-push — contained `SyntaxError: Identifier 'state' has already been declared`. A parse error produces **no output at all**, so the `.bat` wrapper only noticed that `STATE.txt` was missing and fell back to whatever the previous run had left there. Nobody could see the real cause. The duplicate `const state` was introduced *by the fix meant to stop a stale STATE.txt being read*.

Usage: `node check-tools.mjs` (default folders), `node check-tools.mjs <folder> ...`, `--list`. Exit `0`/`1`/`2`.

### `node Fixed\tools\deploy_gate_test.mjs`

Negative control for the deploy.yml CI gate. Re-implements only the expression in `jobs['ci-gate'].if` and checks it BLOCKS the cases it should block: CI failure, cancelled, timed out, a `pull_request` event, a push to a non-main branch. Also checks the checkout `ref` pins the SHA CI tested, and that the `needs:` DAG is valid. **10 passed / 0 failed today.**

Why the gate is written that way: `needs:` cannot cross workflow files (GitHub validates `needs` only within one file), so deploy is gated with `on: workflow_run: workflows: ["CI"], branches: [main]` plus a `ci-gate` job holding the condition. Three non-obvious holes were closed: ci.yml also fires on `pull_request` (so the gate needs `event == 'push'` and `head_branch == 'main'`); on a `workflow_run` event `GITHUB_SHA` is the default branch's newest commit (so checkout needs `ref: ${{ github.event.workflow_run.head_sha || github.ref }}`); and `environment.url` read a step output with no `id:` on the step, so it was always blank.

**Sandbox-only caveat:** this harness re-implements the expression in JavaScript; it is not GitHub's own evaluator. Worth one glance at Actions settings on the first real run.

---

## 6. The app harnesses — `Fixed\my-weather-pal-2-main\verification\`

| Command | What it checks | Today / last measured |
|---|---|---|
| `node verification\pwa\manifest.check.mjs` | manifest fields, icons resolve against **its own** tree | 20/20 |
| `node verification\pwa\sw-behaviour.check.mjs` | service-worker caching and eviction | 36/36 good worker; **15 failures / 39** on the known-bad fixture |
| `node verification\pwa\ios-background.check.mjs` | iOS standalone background/colour handling | 21/21 |
| `node verification\pwa\css-touch-targets.check.mjs` | 44px touch targets in the stylesheet | 16/16 |
| `node verification\pwa\css-parse.check.mjs` | touch-target rules present + the non-Tailwind CSS parses | 8/8 assertions pass; parse step is platform-dependent (see §7 fix 10) |
| `node verification\radar-i18n.check.mjs` | radar labels translated, no untranslated leakage | 42 renders, 924 assertions, 0 leaks |
| `node verification\radar-axe.check.mjs` | axe accessibility violations on the radar | 0 violations × 5 languages |
| `node verification\security\storage-security.check.mjs` | localStorage handling + CSP | 120 assertions, 0 failures |
| `node verification\selfcheck\selftest.mjs` | the i18n scanner's own logic (canary, no deps) | PASSED |
| `node verification\selfcheck\build.mjs` | compiles `src` to runnable `.mjs` for the harnesses | 160 modules |
| `node verification\selfcheck\scan.test.mjs` | static i18n scan across the compiled output | 577 sites, 471 keys, 0 raw leaks |
| `bash verification\build.sh` | compile step used by `RUN_ALL_CHECKS.bat` | 172 modules |
| `bash verification\run-all.sh` | every compiled lib test suite, one process per suite | **11 suites discovered** (was a hardcoded 7) |
| `bash verification\group-c\run-group-c.sh` | Gallery/focus/tab DOM suite | **74/0** (was 71/1) |
| `bash verification\weather-data\run.sh` | weather-data round checks | green |
| `node scripts\check-env-docs.mjs` | `.env` / `.env.example` / docs agree on `VITE_` names | 10/10/10 aligned |

`run.mjs` needs an **absolute** path to the target file — `Cannot find package 'verification'` otherwise.

---

## 7. What was broken, and what was fixed today

Everything here was found by **running** the tools, not by reading them. Each fix has a positive run and a negative control.

### First, a fix that broke three tools — mine

While fixing the `.bat` auditors I wrote `backups-*/` inside a block comment. The `*/` **closed the comment early** and turned the following prose into code:

```
paren_check.mjs:250   SyntaxError: Unexpected identifier 'frozen'
```

That one character cascaded: `audit_bats.mjs` exited 1 with *"could not load paren_check.mjs"*, and `sim_bat.mjs` printed `REFUSING TO SIMULATE` and **exited 9 for every `.bat` in the project** — because it imports `paren_check` defensively and refuses to certify a file it cannot parse. So `RUN_ALL.bat TOOLS` would have died at stage 1 on your machine too, and 19 scripts went unverified. Reworded; all three tools green again.

**Lesson worth keeping:** a syntax error in a shared helper is not a local bug. Both other tools imported it, and both chose to fail loudly rather than guess — which is the right choice, but it means one bad character in one comment silences the whole toolchain.

### Fix 1 — both `.bat` auditors were blind to 3–4 of your tools

`paren_check.mjs` checked a hardcoded list of **15** files. `audit_bats.mjs` checked **16**. The tree shipped **19** live tools. Missing from both:

- `Fixed/root-tools/PUSH_CI_P3.bat`
- `Fixed/root-tools/PUSH_WEATHER_DATA.bat`
- `Fixed/PUSH_I18N_TEST.bat`
- and from `paren_check` also `PUSH_CI_PRETTIER_FIX.bat` — the newest and most safety-critical script in the repo, which is precisely the file a parse check exists for.

All four turned out to have real defects. A hand-maintained list can only check what someone remembered to add to it.

**Fix:** both tools now **discover** `.bat` files from disk (shared code, so they cover identical ground and cannot drift), skip the frozen archives (`backups-*`, `tools-fix-*`, `tools-zip` — reported as a count), and still consult an `EXPECTED_BATS` list for the opposite job: naming a tool that has **gone missing**. Discovery finds what is there; EXPECTED proves nothing was lost.

Two subtleties that had to be solved:
- **Dedupe by device+inode, not by path.** Your folder is mounted twice (`Fixed` and `My weather pal\Fixed` are the same directory) and `realpath` does not know that, so every file came back twice and the count read **35 for 19 real tools**. dev+ino is physical identity: the mount duplicate collapses, while root's `BUILD_CHECK.bat` and `Fixed\root-tools\BUILD_CHECK.bat` — genuinely different files that can and do drift — stay separate and both get audited.
- **Repo detection can't short-circuit.** Written as one `||` chain inside a single `try`, the first missing marker throws and the other two are never tested, so a folder with no `package.json` but a `.git` was judged "not a repo", discovery found **0** files, and the audit printed `audited 0 file(s)` for a folder that plainly contained `.bat` files. Each marker now gets its own guard.

**Negative control proven:** in a copy, `Fixed\root-tools\VERIFY_ROOT.bat` was deleted. Both tools printed `MISSING` and **exited 1**. (That control also exposed a defect in my own change: `paren_check` printed the MISSING line and *still exited 0*. Fixed — a missing expected tool now fails the exit code in both tools, so they agree.)

Current output:

```
checked 19 .bat file(s): 0 with parse defects, 0 expected tool(s) absent.
discovered 19 live .bat(s), audited 19, 0 empty or unreadable, 0 expected tool(s) absent, 0 with structural problems (38 archived folder(s) skipped)
```

### Fix 2 — `deploy_gate_test.mjs` could not run at all

It carried two hardcoded absolute paths from one dead sandbox session:

```
/sessions/dazzling-funny-euler1de243/mnt/My weather pal/node_modules/js-yaml/...
/sessions/dazzling-funny-euler1de243/mnt/My weather pal/.github/workflows/deploy.yml
```

That mount name is generated per session and dies with it, so the import threw `ERR_MODULE_NOT_FOUND` **before a single check ran**. A harness that cannot run is worse than one that fails: it looks like "no problem found".

**Fix:** resolve both relative to `Fixed/tools`, and exit **2 with an explanation** (including the paths it looked in) if either is missing. Verified 10/0, and the exit-2 path fires when the workflow file is renamed away.

### Fix 3 — the simulator blocked a safe command and hid the two gates that matter

`sim_bat.mjs`'s read-only git allow-list did not include `--version`. `PUSH_CI_PRETTIER_FIX.bat` opens with:

```bat
git --version
if errorlevel 1 (
  echo [FAIL] git is not installed or not on PATH.
```

The refusal set errorlevel 1, so the simulated script exited at stage 0 **believing git was missing** — and never reached its index.lock guard or its `git diff --cached --quiet` "is anything actually staged?" gate. Those two stages are the entire reason the script exists. It read as a defect in the push script and was really a defect in the harness.

**Fix:** `--version` and `rev-list` added (both read-only). Now the simulation gets past stage 0, runs stages 1–2, and is correctly refused at `git status` / `git add` with exit 1 — **safety did not loosen**. The staging gate was proven separately with a probe script.

### Fix 4 — three `tsc-check.bat` files that could not fail

All three were:

```bat
cd /d "C:\Users\LENOVO\Downloads\My Projects\My weather pal"
npx tsc --noEmit
pause
```

Four problems, together making them worthless:
1. **Hardcoded absolute path.** Rename the folder, different drive, fresh clone elsewhere → the `cd` fails and `npx` runs in whatever directory cmd happened to be in, typechecking nothing.
2. **The `cd` failure was never checked**, so the script carried on.
3. **`npx tsc`** can fetch a *different* TypeScript from npm if the project's isn't resolvable, and masks a missing install.
4. **No errorlevel check, no RESULT line.** Normal output is silence plus "Press any key" — identical whether the tree has 0 errors or 1,900. That is exactly how the corrupted i18n files (1,921 `TS1002` errors, caused by `tmp_apply_prettier.py`) sat unnoticed.

**Fix:** all three rewritten to resolve the tree from `%~dp0` (with candidate parents, so a moved folder is reported instead of mis-targeted), call the tree's **own** `node_modules\typescript\bin\tsc`, and print PASS or FAIL with the exit code. Exit `0` clean, `1` type errors, `2` cannot run.

**Proven:** all three printed `[PASS] tsc --noEmit - no type errors.` (exit 0) against the real trees. Injecting `export const sabotage: number = "not a number"` produced `src/__sabotage.ts(1,14): error TS2322` → `[FAIL] tsc --noEmit exited with code 2.` → **exit 1**. Missing `node_modules\typescript` → `[ERROR]` + exit 2. No `package.json` at all → `[ERROR] could not find the root tree from ...` + exit 2.

### Fix 5 — `RUN_ALL.bat`'s negative control had quietly become decorative

Its ROOT-mode control used `git show HEAD:public\sw.js` as the known-bad service worker. That stopped being a bad sample the day the **fixed** worker was committed. Root's `public\sw.js` now declares four caches (`weather-pal-shell/images/api/static-v3`), so the "bad" input was good code, the harness passed it, and the stage printed:

```
[FAIL] NEGATIVE CONTROL BROKE - the harness passed broken code
```

blaming a healthy harness for a stale input. `VERIFY_ROOT.bat` moved to a checked-in fixture on 2026-12-10; `RUN_ALL.bat` was never updated and silently drifted behind it.

**Fix:** `RUN_ALL.bat` now uses the frozen fixture `Fixed\my-weather-pal-2-main\verification\pwa\negative-control\sw-single-cache.js` (declares one `weather-pal-v1` cache). A fixture cannot be "repaired into passing" by a later commit, which is the entire point.

**Proven, side by side:** the harness against **HEAD's committed `sw.js`** → `ALL 36 SW CHECKS PASSED`, exit 0 (the control could not fail). Against the **fixture** → `15 FAILURE(S) / 39 checks`, exit **1**. `RUN_ALL.bat ROOT` now reports 8/8 PASS with the control genuinely failing.

### Fix 6 — `PUSH_I18N_TEST.bat` retired behind a guard

Checked against HEAD with read-only git:
- Its two target files, `src\lib\i18n.test.ts` and the Fixed copy, are **both tracked at HEAD and identical at 644 lines**. Nothing left to stage.
- The scratch files it deletes (`AUDIT_tsconfig*.json`, `tsconfig.testcheck2.json`, `__OLD_i18n_audit.test.ts`) are gone, and the two it `git rm`s (`Fixed\.probe-del`, `verification\tsconfig.testcheck.json`) are **not tracked**.

So its only remaining visible effect was stage 2's `git checkout -- "Fixed\backups-2026-12-06"`, overwriting your working copies of **27 tracked backup files** with HEAD's versions. The only thing it could still do was not something worth doing.

**Fix:** running it with no argument prints a retirement notice pointing at the current tools and exits **2**, touching nothing. Proven: zero git commands appear in the trace. `Fixed\PUSH_I18N_TEST.bat RUN-ANYWAY` reaches the old body.

Also fixed on the way: its failure path was `:end`, which paused and fell off the end of the file — **exit 0** — so `[FAIL] git add failed. Nothing committed.` and a successful push were the same number. And its guard was a single-line `if ... goto :legacy`, which the simulator cannot execute (it reported `UNHANDLED constructs: goto :legacy`); rewritten as a block so the escape hatch is provable.

Its commit message still says "11 namespaces, 14 languages and 1033 keys". i18n is **1,136 keys per language** now. That message is history and would need a rewrite to change, so it is left alone — but **do not quote 1033 as a current number**.

### Fix 7 & 8 — exit 0 after a refusal, in two push scripts

`PUSH_WEATHER_DATA.bat` and `PUSH_CI_P3.bat` both began with `set "REPO=C:\Users\LENOVO\Downloads\My Projects\My weather pal"` and both routed every `[STOP]` to a label that paused and fell off the end of the file. A refusal exited **0**, indistinguishable from a successful commit-and-push. That is the same false green as an empty `.bat`, and it is the failure mode this whole toolset exists to prevent.

**Fix:** hardcoded repo path replaced with `%~dp0` resolution (like `VERIFY_ROOT.bat` and `PULL_PUSH.bat`); every failure routed to a new `:bail` label that announces the stop and exits 1; only the path that actually pushed exits 0.

**Proven:** with `.git\index.lock` present, both print `[STOP] .git\index.lock exists…` then `[STOPPED] … Exit code 1` → exit **1** (was 0). Run from a copy at a path nothing in the scripts knows, neither prints "no .git folder" — both resolved the repo and ran their real stages (`root has all 14 changed files`, `all gates passed`) before being correctly refused at git.

### Fix 9 — `run-all.sh` counted 7 suites and called a silent suite a pass

Two independent defects, both producing a green that meant nothing:

1. **Suites were a hardcoded list of seven names** — weather, weatherSafe, monetization, promoCodes, astronomy, alertTranslations, accessibility — while the Fixed tree actually has **11** test files in `src\lib`. `i18n`, `slotLayout`, `aiWatercolor.guard` and `weatherSafe.behavioural` were **never run**, so `TOTAL: N passed, 0 failed` described seven suites and read as the whole project.
2. **A suite with no summary was not counted as a failure.** When a run produced no `N passed` line — a crash, or a suite that collected **zero** tests — the script printed `(no summary — run failed)` and then added **0** to the failure count. It ended with `TOTAL: 227 passed, 0 failed` and exited 0. `weatherSafe.behavioural` collects 0 tests today, and the old script called that a pass.

**Fix:** suites are **discovered** from `out/lib/*.test.mjs`, so a new test file is included the moment it compiles. Both "no summary" and "0 passed, 0 failed" count as failures. Timeouts count as failures too (`SUITE_TIMEOUT=`, default 180s) so one hung suite can't freeze the report. Exit 2 if `out/lib` is missing or empty — *nothing ran* is never reported as a pass.

**Proven** against synthetic fixtures (a failing suite, a hung suite, a no-summary suite, and a 0-of-0 suite all counted → exit 1; only-green fixtures → exit 0) and against the real tree: **11 suites discovered** instead of 7.

Honest scope limit, now printed by the script itself: `out/lib` is built from the tree the script stands in (Fixed), which has no `contentSecurityPolicy.test.ts` — root does. A green here means "every suite this tree compiles", not "every test in the project".

### Fix 10 — `css-parse.check.mjs` could never pass, and hid a broken assertion

Two separate reasons, both reported as one unreadable failure:

1. **It fed Tailwind v4 syntax to a plain CSS parser.** `styles.css` starts with `@import "tailwindcss" source(none);`, `@source "../src";`, `@custom-variant dark (&:is(.dark *));`. Those are Tailwind at-rules, not CSS; `lightningcss` standalone rejects them. Only Tailwind's own compiler understands them — which is what vite actually runs via `@tailwindcss/vite`. The harness asserted something false **by construction**, on any machine.
2. **The native binding is platform-specific.** An install made on Windows has `lightningcss.win32-x64-msvc.node`; Linux needs `lightningcss.linux-x64-gnu.node`. The wrong one throws — neither a pass nor a defect in `styles.css`.

**Fix:** the 8 assertions now run against the real file and need no parser at all; the Tailwind-only at-rules are stripped before parsing (the count is printed, not hidden); a missing binding is an honest **exit 2 SKIP** with an explanation, and the output says `exit 2 means NOT VERIFIED, not passed`.

**And it immediately caught a real bug it had been hiding:** the assertion was written `/label:has\(input\[type=checkbox\]\)/` while `styles.css` line 185 actually says `label:has(input[type="checkbox"])` — **with quotes**. The assertion was false against correct CSS. It never showed up because the parse crashed before the assertion could run. A harness that dies early can carry a broken assertion indefinitely.

**Proven:** 8/8 against the real `styles.css`; changing `min-height: 44px` → `20px` gives `FAIL 44px min-height on buttons`, exit **1**. Synced into **root** (`verification\pwa\css-parse.check.mjs`), byte-identical to the Fixed copy.

### Fix 11 — `predeploy-simple.bat` reported success after a failed check

The subroutine ended every failure with `exit /b 1`, but inside a `CALL` that only returns from the **subroutine**. The five `call :run` lines checked nothing, so a failed stage returned errorlevel 1 and execution carried on to the bottom. Proven live under `sim_bat.mjs` with a stage wired to a script that exits 1:

```
[X] FAILED: ESLint + Prettier
...
ALL ESSENTIAL CHECKS PASSED [OK]
Ready to deploy.        SIM EXIT=0
```

A pre-deploy gate that green-lights a failure is worse than no gate. (Its sibling `predeploy.bat` was already correct — it checks errorlevel after each call and jumps to `:fail`.)

**Fix:** each stage followed by its own guard, written in **block form** rather than `if errorlevel 1 goto :fail`, plus a `:fail` block that prints the stop and exits 1. The block form is required for provability — the first version, written single-line, was reported by the simulator as `UNHANDLED constructs: goto :fail`, meaning the fix could not be proven at all.

**Proven:** failing stage → `[X] FAILED: ESLint + Prettier` → `PRE-DEPLOY STOPPED [X]` → **exit 1**. All five stages passing → `ALL ESSENTIAL CHECKS PASSED` → exit 0. Also converted its `::` header comments to `rem`: `::` is a legal cmd comment, but `paren_check` and `audit_bats` only treat `rem` as a comment, so `::` lines in a header are invisible to the tools that audit them.

### Fix 12 — `verification/tsconfig.selfcheck.json` pointed at a dead sandbox

Its `outDir`, `rootDir`, `baseUrl`, `include` and `exclude` were absolute paths under `/sessions/epic-dreamy-johnsonc3c412/mnt/...` — a mount from a session that no longer exists. Running `tsc -p` against it printed `error TS18003: No inputs were found in config file` and compiled **1 file**. It found nothing, quietly.

**Fix:** relative paths (`./out`, `../src`). **Proven:** `tsc -p verification/tsconfig.selfcheck.json --listFilesOnly` now resolves **629 files** including real sources, and **0** test files (so the `exclude` works). Note `selfcheck\build.mjs` regenerates this file with correct absolute paths on every run — what matters is that the checked-in one is valid on its own.

### Fix 13 — the group-c tab test was counting the wrong thing

It counted **every** `[role="tab"]` in the document and asserted 3, failing with `found 5`. But GalleryTabs has not gained tabs — the gallery host also renders **GalleryCityTab**, which has its own inner tablist. Document-wide counting conflated the two, so the number moved for reasons the test was never about.

**Fix:** query the tablist specifically and assert the ids. This is **tighter**, not looser.

**Proven:** `run-group-c.sh` is now **74 passed / 0 failed** (was 71/1), with `OK GalleryTabs renders exactly 3 tabs` and `OK the three tabs are city, slots and studio`. Negative control: injecting a 4th tab into the staged component → `FAIL ... found 4 in the GalleryTabs tablist: gallery-tab-bogus,gallery-tab-city,gallery-tab-slots,gallery-tab-studio`, exit 1.

### Fix 14 — `audit_bats.mjs` invented a defect from a comment

It reported `unresolved goto: :label` on `PUSH_I18N_TEST.bat`, which has no such goto. Its label/goto scan read **comment lines**, and the file's header quotes the shape it avoids:

```bat
rem ... cannot execute the single-line "if cond goto :label"
```

So a quoted example became a phantom defect while the real counts (3 labels, 11 gotos) were right. A report that invents problems is how you learn to ignore the report.

**Fix:** labels, gotos and `call :label` counts now come from **executable lines only** — the same rule the tool-flag check already used. **Proven:** a `goto` quoted in a `rem` is ignored; a real `goto :trulymissing` in code is caught.

### Fix 15 — stale headers that were training you to ignore output

- `RUN_ALL_CHECKS.bat` still claimed "this tree carries thousands of pre-existing eslint problems, so a lint pass is not achievable and would be noise rather than signal." Left over from before the 2026-12-09 cleanup. `eslint src` in Fixed is **0 errors**; stage 8 is real signal.
- `PULL_PUSH.bat` told you to run `node Fixed\tools\pull_push_mirror_test.mjs` — **a file that does not exist** in this repo. A header instructing you to run a tool that isn't there reads as "this script has a test" when nothing tests it. Replaced with the two checks that do exist.
- `BUILD_CHECK.bat` (both copies): the `No package.json found` guard jumped to `:end`, which paused and exited **0** — "this tree is not a project" and "every check passed" were the same number. Now routed to `:bail` → exit 1.

### Fix 16 — root and Fixed had drifted on tools, and root is what CI lints

`verification\pwa\css-parse.check.mjs` exists in **both** trees. Only the Fixed copy was repaired, which would have left root running the broken version — and root is what CI lints and Lovable builds. Copied, now byte-identical. Same for `BUILD_CHECK.bat` (root ↔ `Fixed\root-tools`), which now match byte-for-byte.

One trap this surfaced: the repaired harness introduced a 104-character line, over `printWidth: 100`, so `eslint .` in root flagged it (`eslint-plugin-prettier` runs prettier **as a lint rule**). But *where* prettier wraps a long line is exactly what **3.9.9** (CI, from `bun.lock`) and **3.10.1** (this machine's `node_modules`) disagree about — the same skew that made three "apply prettier formatting" commits all leave CI red on 2026-12-16. Rather than chase a layout, the code was restructured into short lines that **neither version can object to**. Verified: `eslint .` exit 0, `prettier --check` clean.

### Also today: `sim_bat_selftest` count corrected

The README says 16 checks; it is **22**. Self-test now includes negative controls for LF-only refusal, unknown `goto`, inline blocks, balanced-paren-in-block, escaped parens, unbalanced echo parens, log writing, `findstr` presence *and* absence, and `mklink` targets containing spaces.

---

## 8. Exit codes — the cheat sheet

Because another script or a CI step can only read the number, "exit 0" must always mean "this actually succeeded".

| Tool | 0 | 1 | 2 | 9 |
|---|---|---|---|---|
| `paren_check.mjs` | clean | parse defects **or a missing expected tool** | nothing to check | — |
| `audit_bats.mjs` | clean | defects / empty file / missing expected tool | — | — |
| `check-tools.mjs` | all parse | something broken | bad usage / no files found | — |
| `sim_bat.mjs` | script completed | script hit a failure branch | — | **refused to simulate** (line endings, or unparseable blocks, or `paren_check` unavailable) |
| `sim_bat_selftest.mjs` | 22/0 | a check failed | — | — |
| `deploy_gate_test.mjs` | 10/0 | a gate case wrong | cannot find workflow or js-yaml | — |
| `css-parse.check.mjs` | assertions + parse pass | an assertion failed / CSS invalid | **SKIP — not verified** (no binding, no file) | — |
| `run-all.sh` | every suite ran with 0 failures | any failure, silent suite, or timeout | no `out/lib`, no suites | — |
| `tsc-check.bat` (×3) | no type errors | type errors | cannot run | — |
| `predeploy.bat` / `predeploy-simple.bat` | all stages passed | a stage failed | — | — |
| `BUILD_CHECK.bat` (×2) | available checks passed | a check failed, or no `package.json` | — | — |
| `PUSH_*.bat` | committed and pushed | **refused / stopped** | — | — |
| `PUSH_I18N_TEST.bat` | (legacy success) | refusal | **retired — refuses by design** | — |
| `VERIFY_ROOT.bat` / `RUN_ALL.bat` | all hard stages passed | any hard stage failed | — | — |

Two of these deserve emphasis: **exit 9 from `sim_bat` is not a failure of your script** — it means the harness declined to judge it, and you get no verdict at all. And **exit 2 from `css-parse` is not a pass** — the assertions ran, the parse did not.

---

## 9. What a PASS here does not prove

Say these out loud rather than discover them the hard way:

1. **Nothing here proves the app works in Lovable.** The strongest verification in this project proves the code compiles, formats, lints, and passes the PWA harnesses. Opening the Gallery, loading a forecast, and clicking through the payment flow is still something you look at in the Preview yourself.
2. **`vitest` and `vite build` do not run in root mode.** They need the Windows install, so they live in `RUN_ALL_CHECKS.bat` stages 7 and 9, which `FIXED` mode delegates to. `VERIFY_ROOT.bat` cannot prove the root tree builds — only that it compiles, lints and passes the harnesses.
3. **CI lints root, not Fixed.** 59 of 61 sampled CI insertion positions land on HEAD's layout. A green `eslint src` in Fixed says nothing about CI.
4. **A SKIP is not a PASS.** When no toolchain exists, or a harness needs a native binding, or a sabotaged copy needs `node_modules`, the honest answer is SKIP. Scripts here report SKIP rather than PASS — read which one you got.
5. **The prettier version skew is structural, not fixed.** `package.json` asks for `^3.7.3`; `bun.lock` pins **3.9.9**; local `node_modules` has **3.10.1**. CI runs plain `bun install` in all five jobs, so CI may rewrite the lockfile. Data tables are in `.prettierignore` in **both** trees, which is version-independent. Do not "fix" this by reformatting the translation tables — that has been tried three times and each commit left CI red.
6. **A green `run-all.sh` covers the suites of the tree it stands in.** Its own output now says so.

---

## 10. Known gaps left open — these are your decisions

Not fixed, because each is a judgement call rather than a bug:

1. **`tmp_apply_prettier.py` is still tracked** in root. Its `break_object_entry()` regex captures the trailing comma inside the value group and then appends another comma, producing `key: "…troubleships.""` — an extra quote and a missing comma, i.e. a **syntax error**. It corrupted 419 lines and produced 1,921 `TS1002` errors on 2026-12-16. It is a live landmine for anyone who runs it. Recommend deleting it. (Restoring the 8 corrupted files was lossless: 8,102 leaf values compared after compiling both versions, 0 differing.)
2. **`src/locales/th.ts.test-pv`** — 664 lines of junk, tracked since `4cd2189`. A filename matching vitest's include pattern. Recommend `git rm`.
3. **`verification\out\` — 180 tracked build-output files** that should be gitignored. They get pushed to GitHub and pulled into Lovable on every commit. Recommend gitignoring and removing.
4. **Deploy target mismatch.** `.output/nitro.json` and `.output/server/wrangler.json` (preset `cloudflare-module`, `main: index.mjs`, `no_bundle`) mean Nitro wants `npx wrangler --cwd ./ deploy` against `.output/server`. `deploy.yml` uploads only `.output/public`, which has no `_worker.js` or `functions/` — so it deploys **static assets only**, dropping the SSR that `aiWatercolor.functions.ts` and `tmdAlerts.functions.ts` need. A `.output/public` existence check was added so it fails loudly instead of deploying nothing, but which strategy you want is your call.
5. **`useWeatherView.ts` has a real divergence.** Root has the guarded `Weather | null` + optional chaining; Fixed has `weather!`. Root is the safer one, so this is one of the few cases where the sync direction should be **root → Fixed**.
6. **`Fixed\my-weather-pal-2-main\src\lib\weatherSafe.test.ts` asserts `toBe(1)`** where both trees' `weatherSafe.ts` are identical and return `null` for a missing `is_day`. Root's copy asserts `toBeNull()` and is correct. Sync root → Fixed.
7. **`weatherSafe.behavioural.test.ts` collects 0 tests.** It exists and runs green-shaped output while asserting nothing. Now at least reported as a failure by `run-all.sh`, but the file itself needs attention or removal.
8. **`unlockTierDirectly` writes the grant, then a throwing `window.dispatchEvent` is caught and returns `false`** — the "Could not apply this code, try again" message — **after** localStorage was already written. The user is told it failed when it succeeded. Worth a look at the ordering.
9. **Pin prettier to 3.9.9?** Doing so would end the skew at the source, but it changes what Lovable installs. Currently avoided on purpose.
10. **`predeploy-simple.bat` uses npm** while CI uses bun. Switching re-resolves every dependency — your decision.
11. **`Fixed\root-tools\PUSH_TO_GITHUB.sh` is stale** (797 bytes, no `fetch first` handling) while root's copy is current. The backups run backwards here. Recommend deleting the Fixed copy or replacing it with root's.
12. **A stale remote ref** `refs/remotes/origin/master` (27142c0) still exists locally. Harmless, but it makes "what is the remote?" ambiguous.
13. **Superseded scripts still sit double-clickable**: `Fixed\PUSH_NOW.bat`, `Fixed\push-ci-cd.bat`. They run `git status` (index.lock hazard) and do a bare push. Left in place as history; candidates for deletion.
14. **The two trees' test sets are not identical.** Both have 11 tests in `src\lib`, but they are not the same 11: root has `contentSecurityPolicy.test.ts`, Fixed has `weatherSafe.behavioural.test.ts`. So `run-all.sh` (which reads `out/lib` built from Fixed) can never cover `contentSecurityPolicy`, and nothing in the root tree runs `weatherSafe.behavioural`. Each tree is missing one of the other's tests.

---

## 11. Suggestions

### The one habit worth adopting: verify with a control, not a green

The pattern behind almost every problem in §7 is the same: a check that was *present* but could no longer fail. The 24-hour-strip control, the single-cache `sw.js` control in `RUN_ALL.bat`, the `predeploy-simple` gate, `tsc-check.bat`'s missing errorlevel, `run-all.sh`'s 0-of-0 suite, `PUSH_I18N_TEST`'s exit 0, `tsconfig.selfcheck.json` finding 1 file. Each looked fine until something deliberately broke it.

So when you run any verification here, ask one question: **what is the input this tool is required to reject?** If a tool has no answer to that, its PASS is information about the tool, not about your code. Three commands give you that proof on demand:

```
node Fixed\tools\paren_check.mjs --selftest     # 14/0
node Fixed\tools\sim_bat_selftest.mjs           # 22/0
node Fixed\tools\deploy_gate_test.mjs           # 10/0
```

Plus the built-in one inside `VERIFY_ROOT.bat` stage 6, which is the best-designed check in the project: a frozen known-bad worker that a future commit cannot repair into passing.

### Suggest a standing "tool health" run

Right now nothing runs the tools on a schedule, and that is how a broken `deploy_gate_test` went unnoticed across sessions and how `RUN_ALL.bat`'s control drifted from `VERIFY_ROOT.bat`'s. One command after any tool edit — or once a week regardless:

```bat
Fixed\RUN_ALL.bat TOOLS
node Fixed\tools\check-tools.mjs
node Fixed\tools\deploy_gate_test.mjs
```

`check-tools.mjs` is the cheapest insurance in the repo: 67 files parsed in seconds, and it is the only thing that catches a tool dying at **load** time — the failure mode that hides itself, because a tool that produces no output makes its `.bat` wrapper report a missing file or a stale value from the last run instead of the real cause.

### Suggest retiring the superseded push scripts

`PUSH_NOW.bat` and `push-ci-cd.bat` both run `git status` (an index.lock hazard in this mounted folder) and do a bare push that cannot work once Lovable has committed to main. They are the scripts a person reaches for when a push fails, and they are the wrong ones. `PUSH_I18N_TEST.bat` is now behind a guard; doing the same to these two — a header that says "superseded, use PUSH_CI_PRETTIER_FIX / PULL_PUSH" and an exit 2 refusal — keeps them for history without leaving them double-clickable.

### Suggest one commit per round, and commit the tools with the code

The tooling fixes today sit in the working tree, uncommitted, alongside 4 `src` edits that exist **only in Fixed** and are therefore invisible in the Lovable preview. Keeping tools uncommitted is how a fixed tool becomes unfixed by the next `git reset`. Note that `git add -A` is *currently* safe on this tree (`.gitignore` covers `Fixed\backups-*/`, `Fixed\tools-fix*/`, `Fixed\tools-*.zip`, `.axeprobe*.mjs`, `cd`) — but that safety depends entirely on those `.gitignore` lines, so check `RUN_ALL.bat COMMIT`'s output before using it.

### Suggest moving `Fixed` out of the repo root, eventually

Almost every confusing defect in this project's history is downstream of `Fixed` living inside root: the double mount, the relative-path ambiguity, `eslint .` needing a special ignore, `git add -A` once pulling 196 MB of backups, and tools resolving the same relative path to different folders depending on where they were launched. A sibling folder, or a separate branch, would remove a whole category of bug. It is a larger change than today's work and it would need the `.bat` path resolution re-verified, so it is a decision for a quiet week rather than now — but it is the single highest-leverage structural change available.

### If you want any of the above done

I can, in a follow-up: delete the tracked junk (items 1–3 of §10), gitignore `verification\out`, unify the `useWeatherView.ts` / `weatherSafe.test.ts` divergences root → Fixed, write a `pull_push_mirror_test.mjs` that actually exists, or put refusal guards on the two superseded push scripts. Tell me which and I will do it with the same positive-run-plus-negative-control standard used in §7.

