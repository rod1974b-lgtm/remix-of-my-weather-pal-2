# Verification steps — 2026-12-09

Run these in order. Each step says what you type, what **PASS** looks like, and what a **FAIL** means.
Everything is in the root tree (`My weather pal\`) unless stated — root is the tree Lovable builds.

Baseline from my own run just now (Linux mirror of the same commands, same files): **every stage PASS**,
including the negative control. So if a step fails on your machine, it is a real difference, not a guess.

---

## Step 0 — make sure nothing is locked

A stale `.git\index.lock` makes every git command fail with
`fatal: Unable to create '.../index.lock': File exists.` My sandbox created one three times on 2026-12-07.

In **cmd**:

```
dir /a "C:\Users\LENOVO\Downloads\My Projects\My weather pal\.git\index.lock"
```

PASS: `File Not Found`. If it exists: `del "C:\Users\LENOVO\Downloads\My Projects\My weather pal\.git\index.lock"`.
I checked from the sandbox just now — **no index.lock exists**.

---

## Step 1 — verify root with one command

New tool I wrote for this: `Fixed\root-tools\VERIFY_ROOT.bat`. Double-click it, or:

```
"C:\Users\LENOVO\Downloads\My Projects\My weather pal\Fixed\root-tools\VERIFY_ROOT.bat"
```

Why it exists: `RUN_ALL_CHECKS.bat` only verifies `Fixed\my-weather-pal-2-main`, and root has **no
`node_modules` of its own**, so nothing you had could typecheck or lint the tree you actually see in Lovable.
`VERIFY_ROOT.bat` borrows Fixed's toolchain through a junction (`mklink /J`, no admin rights needed), works in
`%TEMP%`, and commits/installs/deletes nothing.

Expected output:

```
[2/8] Root typecheck            [PASS] 0 type errors
[3/8] Root lint - eslint .      [PASS] 0 problems
[4/8] Root formatting           [PASS] src / [PASS] public\sw.js
[5/8] PWA harnesses             [PASS] manifest / [PASS] service worker behaviour
[6/8] Negative control          [PASS] harness genuinely fails on the old single-cache worker
[7/8] Config guard              [PASS] nested Fixed\ is excluded from eslint
RESULT: ROOT PASSES EVERY CHECK. Commit it, then check Lovable.
```

If stage 2 gives you ~82 errors **all in `*.test.ts`** files, that is not a code fault — it means root's
`tsconfig.json` `exclude` line has not been committed yet, and CI's `bunx tsc --noEmit` will fail on a fresh
clone. Same for stage 3 if it reports thousands of `prettier/prettier` problems: your working tree, not HEAD.

**Safety note on the junction:** the script removes it with plain `rmdir` *before* removing the scratch folder.
`rmdir /s` on a junction would follow it into `Fixed\node_modules` and destroy the install. Stage 8 re-checks
that `Fixed\node_modules\typescript\bin\tsc` still exists and prints `[ALARM]` if it does not. If you hand-edit
this script, keep that ordering.

---

## Step 2 — verify the Fixed tree

```
"C:\Users\LENOVO\Downloads\My Projects\My weather pal\Fixed\my-weather-pal-2-main\RUN_ALL_CHECKS.bat"
```

Expected: all 9 stages PASS except it reports lint as advisory. Two corrections to that script's own
self-description, because both are now stale:

- Its header says *"this tree carries thousands of pre-existing eslint problems, so a lint pass here is not
  currently achievable."* **That is no longer true** — `eslint src` in Fixed is 0/0.
- Its stage 4 (`storage-security.check.mjs`) has a negative control 2 that copies a sabotaged tree to `%TEMP%`.
  In my sandbox that copy has no `node_modules` and reports
  `NOT RUN - sabotaged tree could not be imported: Cannot find package 'clsx'`, which forces the stage to FAIL.
  On your machine, if the sabotaged copy inherits node_modules it should run fully. **Negative control 1 does
  confirm here** ("old logic spread 57 keys, notifyThunderstorm=true"). So a FAIL in that stage in the sandbox
  is a harness-environment problem, not a security regression — but please run it where it can fully run.

---

## Step 3 — verify your own `.bat` tooling

You said "I have tools everywhere", so here is the full inventory plus two defects I found in them today.

```
cd "C:\Users\LENOVO\Downloads\My Projects\My weather pal"
node Fixed\tools\sim_bat_selftest.mjs %TEMP%\simtest %CD%\Fixed\tools\sim_bat.mjs
node Fixed\tools\audit_bats.mjs
```

Expected: `sim harness self-test: 16 passed, 0 failed`, and `audited 8 file(s), 1 missing or empty`.

**Defect A I fixed:** `audit_bats.mjs` had every path hardcoded to
`/sessions/serene-sweet-lamporta93305/mnt/` — one sandbox session's mount from a previous conversation, which no
longer exists. It crashed with `EACCES` instead of auditing anything. It now resolves paths relative to itself
and reports missing files clearly instead of crashing. It also now covers `VERIFY_ROOT.bat`.

**Defect B I fixed:** `sim_bat_selftest.mjs` crashed with `ENOENT` if its fixture directory did not already
exist, and two of its fixtures assert the **positive** branch of `if exist %~dp0known.txt` without ever creating
`known.txt` — so those two cases failed forever, on real cmd.exe too. It now creates the fixture. That's why the
count reads 16/16 instead of the "14 passed, 2 failed" you would have seen before.

**Still broken and I did not guess at a fix:** `Fixed\my-weather-pal-2-main\predeploy-simple.bat` is a **0-byte
file**. cmd.exe opens it, runs nothing, and exits 0 — a script that silently does nothing looks exactly like a
script that succeeded. `audit_bats.mjs` now reports it as a problem. Decide whether it should contain the simple
predeploy steps or be deleted; do not leave it empty.

Also stale, harmless: root's `tsc-check.bat` runs `npx tsc --noEmit` **in root**, and root has no
`node_modules`, so `npx` will try to fetch TypeScript from the npm registry. Use `VERIFY_ROOT.bat` instead.
And `PUSH_TO_GITHUB.sh` does `cd /c/Users/LENOVO/...` — that is Git-Bash syntax; it will not work in WSL
(`/mnt/c/...`).

---

## Step 4 — see what would actually be committed

Nothing is committed yet. 136 paths in the commit tree differ from HEAD: **119 modified, 15 new, 2 deleted**.

In Git Bash or PowerShell from the repo root:

```
git status
```

Expected new files (need `git add`): `src/lib/inputGuards.ts`, `radarDict.ts`, `securityHeaders.ts`,
`skyTheme.ts`, `storageSchema.ts`, `weatherIconHelpers.ts`, `src/test-globals.d.ts`,
`public/icons/any-192.png`, `any-512.png`, `maskable-192.png`, `maskable-512.png`, and three
`public/phone_screenshot_*.png`.
Expected deletions: `src/components/LazyModal.tsx`, `src/components/LazyModal.example.tsx` (dead code you
approved removing — nothing imported them, and Fixed has no LazyModal at all).

**Before you `git add -A`, look at what it will sweep in.** Root's `.gitignore` does **not** mention `Fixed`,
backups, or zip files, and `Fixed\backups-2026-12-08` is 113 MB with 38 MB more in `backups-2026-12-09`.
HEAD already tracks 32 `Fixed/backups*` files and a 5 MB `backups-2026-12-06.zip`. So `git add -A` pushes
backup archives to GitHub and to Lovable. Prefer either adding an ignore rule for `Fixed/backups*/` and
`Fixed/*.zip`, or committing a path list. That is a decision for you, not something I changed.

---

## Step 5 — commit and push (you must do this)

I cannot run `git add` / `commit` / `status` in the mounted repo — they take `.git\index.lock` and the mount
denies the unlink, so the lock survives and your own git then fails.

```
git add <the paths above>
git status            (read it: confirm no backup archives or .env snuck in)
git commit -m "Root lint/format clean, revert 2 sync-damaged files, ignore nested Fixed in eslint"
git push origin main
```

`.gitignore` already covers `.env`, `.env.*` (keeping `.env.example`), `node_modules`, `.output`, `dist`.
`git push` only sends what was staged, so a careless `git add` is the only way to leak the big archives.

`origin/main` is currently at the same commit as local HEAD (`bb1fb04`), so `git log --oneline origin/main..HEAD`
after your commit should show exactly your new commit.

---

## Step 6 — check Lovable itself

GitHub is not Lovable. Pushing does not make anything visible; Lovable builds the root tree from the connected
branch. After the push, wait a minute, reload the editor, and confirm:

1. **Gallery opens.** `useGallerySlots.ts` was reverted to your committed version, which already had the
   temporal-dead-zone fix (the callback is declared before the `useState` that calls it). A TDZ bug would show as
   a crash the moment the gallery opens.
2. **Gallery/payment modals still behave.** Root's `FocusTrap` now restores focus to a target captured when the
   trap activated, instead of reading the ref during cleanup. Tab through a modal, press Escape, and confirm focus
   returns to the button you opened it from.
3. **PWA is installable.** `manifest.check.mjs` (20 checks) and `sw-behaviour.check.mjs` (36 checks) both pass
   against root's own `public/`. In Lovable's preview: install the app, then reload with the network offline and
   confirm the shell still renders and the stale/offline banner appears.
4. **`dark:` is still inert** — an open item, not a regression. `src/styles.css` declares
   `@custom-variant dark (&:is(.dark *))` but nothing anywhere adds a `dark` class, so the 64 `dark:` utilities
   never render. Two options were offered on 2026-12-06 and neither was chosen.

---

## Step 7 — the two things I cannot verify here

`node_modules` in these trees is Windows-installed (only `win32` native binaries for rollup/esbuild), and the
sandbox has no npm egress. So `vite build` and `vitest` cannot run here. Run them yourself:

```
cd "C:\Users\LENOVO\Downloads\My Projects\My weather pal"
npm run test:run
```

and the Fixed tree's build stage (`RUN_ALL_CHECKS.bat` stage 8, or `npm run build` inside
`Fixed\my-weather-pal-2-main`).

**CI caveat you should know before reading a red CI run.** `bun.lock` has **zero** entries for `vitest`,
`axe-core`, `jsdom` and `rollup-plugin-visualizer`, all four declared in `package.json`, and every URL in it
points at Lovable's private npm proxy. So CI's install step is broken independently of anything in this round.
It needs `bun.lock` regenerated **inside Lovable** — do not `npm install` in these trees; that rewrites
`package-lock.json` against public npm and widens the drift.

---

## What changed in this round (so a FAIL is interpretable)

Root tree: `prettier --write` over 66 files and `public\sw.js`; `FocusTrap.tsx` and `useGallerySlots.ts` reverted
to HEAD (the Dec 8 sync had overwritten both and created 7 type errors I wrongly called "pre-existing");
`PaymentModal.tsx` lost a dead no-op effect; `i18n.test.ts` lost two meaningless `as any`; `LazyModal.tsx` and
`LazyModal.example.tsx` deleted; `eslint.config.js` now ignores `Fixed`.

Fixed tree: `verification\pwa\sw-behaviour.check.mjs` cache-name regexes made quote-agnostic (they were
single-quote-only and my formatting pass turned a correct service worker into a "FAIL"); `public\sw.js`
formatted; `tools\audit_bats.mjs` and `tools\sim_bat_selftest.mjs` fixed as described above.

Formatting safety was measured, not assumed: every `src` file was compared before and after with whitespace
stripped and string literals extracted. 27 changed whitespace only; the 19 that looked "semantic" differ only by
prettier rewriting `'x'` → `"x"`. No logic changed.

Backups: `Fixed\backups-2026-12-09\root-src-public.PRE-LINTFIX.2026-12-09.tar.gz` (39 MB).
