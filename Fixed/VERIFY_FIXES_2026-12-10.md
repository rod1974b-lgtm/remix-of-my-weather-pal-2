# Verify-round fixes — 2026-12-10

You ran `Fixed\root-tools\VERIFY_ROOT.bat` and it said **2,577 eslint errors** and
**NEGATIVE CONTROL FAILED**. Neither was a defect in your app. Both were defects in the
checking, and each one had already burned a round on an earlier day. This file says what
was really wrong, what I changed, in which tree, and what the numbers mean now.

Which tree a claim applies to is stated every time, because Lovable builds only the root
tree (`My weather pal\`). "Fixed only" means invisible in your preview.

---

## 1. The 2,577 errors: 2,570 of them were line endings, not code

Reproduced in a scratch copy of root and classified by rule:

```
total 2577 errors   all 2,577 = rule `prettier/prettier`   files with problems: 10
  2234  src/lib        279  src/routes       64  src/server.ts
   505 src/lib/weather.test.ts          279 src/routes/__root.tsx
   400 src/lib/astronomy.test.ts         268 src/lib/i18n.test.ts
   369 src/lib/monetization.test.ts       64 src/server.ts
   360 src/lib/alertTranslations.test.ts  23 src/lib/contentSecurityPolicy.test.ts
   289 src/lib/accessibility.test.ts      20 src/lib/contentSecurityPolicy.ts
```

Root has 164 `.ts`/`.tsx` files; exactly **10** carried CR+LF on disk. Prettier wants LF,
so it demanded an `Insert ⏎` at the end of *every line* of those ten files. That is where
2,570 of 2,577 came from.

The part that matters: **their git blobs were already LF.** `git show HEAD:src/server.ts`
is clean; the worktree copy is not. So CI (`bun install` → `eslint .`) on a fresh clone,
and Lovable's build, never saw a single one of those 2,570 errors. They were an artifact of
your Windows working copy, invisible to everything that actually ships.

Proof, run against HEAD's own copies: 6 of those files fail `prettier --check` at HEAD too
(they were genuinely unformatted before), and after stripping CR from the worktree, 7 of the
10 became **byte-for-byte identical to HEAD's blobs** — `cmp` reports no difference at all.
They only *looked* like 2,570 errors because a copy step (or an editor) had put CRLF back.

### Honest note on the numbers: they measure different snapshots

`2,577` is what the script saw in your live working copy at 12:26. An independent
re-measurement from the 07:55 backup
(`Fixed\backups-2026-12-10\root-src-public.PRE-MERGE-2026-12-10.tar.gz`) gives **2,526**,
with `astronomy.test.ts` contributing 326 there and 400 in the live copy. Both are correct
measurements of **different states** — the earlier session in this same day had already
edited those files. The 2,570/7 split on the live copy was measured, not inferred: strip CR
only, re-run eslint, 7 errors remain. On the 07:55 snapshot the same procedure leaves **30
errors in 5 files**.

So treat "2,577 / 2,570 / 7" as a property of the run you pasted, not of the repo. Naming
the snapshot is the habit that would have saved the last three rounds: every "lint is
clean" so far was true of a different tree or a different copy.

What I did:

* Root tree — stripped the CR from those 10 files (`sed 's/\r$//'`, plus a final newline
  where one was missing). Immediately after that, 7 of the 10 matched HEAD byte-for-byte.
  **Today it is 4** (`accessibility.test.ts`, `alertTranslations.test.ts`,
  `monetization.test.ts`, `server.ts`) — because I then reformatted 3 of them and 3 had
  already been changed by the earlier session (§1a).
* Fixed tree — same treatment for the 2 files that had it there
  (`src/lib/contentSecurityPolicy.ts`, `src/lib/weather.test.ts`).
* New: `Fixed/root-tools/normalize-eol.mjs` — normalise, or `--check` to report only. It
  refuses to touch `.bat`/`.cmd`/`.ps1`, because cmd.exe cannot parse an LF-only batch file.
* `VERIFY_ROOT.bat` now normalises its **own scratch copy** before stage 3, and adds
  **stage 1b** which reports CRLF found on your disk as a separate NOTE, never mixed into
  the lint number.

Residual, reported not fixed: 5 files under `public\tier plans\lottie_and_gifs\*.json` are
LF but end without a final newline. Cosmetic; eslint does not lint them at all. The script
now lists them as a note instead of printing "0 CR" next to a FAIL, which read like a
broken tool.

## 1a. Three root files differ from HEAD for reasons that are not mine — read before you commit

Comparing `git show HEAD:<file>` with the file on disk, ignoring my prettier pass:

* `src/routes/__root.tsx` — the PWA guard (`if (FEATURE_FLAGS.ENABLE_PWA) return;`), a
  reindent, and an added comment. This is the service-worker fix; it is wanted. But it is a
  real behaviour change sitting uncommitted in your working copy.
* `src/lib/weather.test.ts` — a 23-line **duplicate** `const mockWeather` block was deleted
  (528 lines at HEAD, 505 now).
* `src/lib/astronomy.test.ts` — a 13-language English-fallback loop was replaced with 14
  language-specific assertions (34 assertion lines changed; 326 lines at the 07:55 backup,
  400 now).

I did not write those in this round — they were already in the tree when it started (mtimes
08:01 and 09:12 today). I am flagging them because "0 type errors, 0 lint errors" says
nothing about whether a test rewrite you have not reviewed is about to go into a commit.

## 2. The 7 errors that were real

Three files were genuinely not in prettier style, in both trees:

* `src/lib/contentSecurityPolicy.ts` — `'; '` should be `"; "` (prettier's
  `singleQuote: false`) and the file had no final newline. Pure style; the CSP header it
  builds is unchanged.
* `src/lib/contentSecurityPolicy.test.ts` — a 180-character line and a 7-host array on one line.
* `src/lib/i18n.test.ts` — a namespace array wrapped by hand instead of one-per-line.

Fixed with `prettier --write` in **both trees**. Verified afterwards in a fresh scratch copy
of root: **tsc 0 errors, `eslint .` exit 0, `prettier --check` clean.**

## 3. Stage 6's negative control had expired — that is why it shouted at you

It ran the SW harness against `git show HEAD:public\sw.js` and demanded that it FAIL. That
worked while HEAD held the broken single-cache worker. On 2026-12-09 you committed the fixed
four-cache worker (`dd39852`), so HEAD became good code, the control could no longer fail,
and the script printed *"NEGATIVE CONTROL FAILED - the harness passed broken code"* at the
exact moment your worker was correct.

You chose a checked-in fixture, so:

* `Fixed/my-weather-pal-2-main/verification/pwa/negative-control/sw-single-cache.js` — the
  real pre-fix worker, extracted from commit `bd13d38` (3,447 bytes, one `CACHE_NAME =
  'weather-pal-v1'`, all-or-nothing `cache.addAll()`). It is git-tracked-able and cannot
  drift with your commits.
* `sw-behaviour.check.mjs` now has a **negative-control mode**: when a worker declares one
  cache it keeps running instead of exiting at the shape check, so the output shows the
  actual damage. Against the fixture: **15 failures / 39 checks**, including
  `image cache trimmed to its ceiling (before 125, after 126)` and
  `all precached shell assets intact (3/5)` — the shell being evicted by images, which is
  the defect the suite exists to catch. Against root's worker: **ALL 36 SW CHECKS PASSED**.
* Stage 6 keeps the `git show HEAD:public\sw.js` probe, but as an **informational line**:
  "HEAD's committed sw.js already declares the four caches" / "still the OLD single-cache
  version". That one is genuinely useful — it tells you whether what Lovable builds has
  actually been committed.

## 4. Stage 7 crashed on a variable that was never defined

`node "%ROOTTOOLS%\check-eslint-ignores.mjs"` — `%ROOTTOOLS%` does not exist in this script.
cmd resolved it to the current drive root, which is why your paste showed
`Cannot find module 'C:\check-eslint-ignores.mjs'`, followed by the false
"[FAIL] eslint.config.js does not ignore the nested Fixed working copy". Root's config does
ignore `Fixed`. Changed to `"%HERE%"`, the variable the rest of the script uses. Now
reports: `ignores = ["dist", ".output", ".vinxi", "Fixed"]` → PASS.

## 5. Three bugs in `Fixed\tools\sim_bat.mjs` that faked a broken tree

While simulating the script in the Linux sandbox the same stages that pass on Windows
reported FAIL. The simulator was wrong, not the tree. Found and fixed:

1. **`mklink /J` regex was `([^"\s]+)`** — it stopped at the first space, so the junction to
   the toolchain pointed at `…/mnt/My` instead of `…/mnt/My weather pal/…`. Every stage that
   borrowed `node_modules` failed. That is a *path containing your folder name*, so it only
   ever broke in this project.
2. **`findstr` flag-stripper was `/[ivbrxlgsdmoun]*\b`** — the `*` matched a bare `/` at a
   word boundary, so `/c:"SHELL_CACHE"` became `:"SHELL_CACHE"` and the quotes stayed inside
   the search term. A quoted term matches nothing → a positive check reported "not found"
   against a file that plainly contained the string. This is what made stage 6 announce
   HEAD's good worker as the old one.
3. **`findstr` ignored its own redirections** — `findstr … "file" >nul 2>&1` parsed the file
   as `2>&1`. With hits printed anyway it also dumped a whole source file into the middle of
   the report.

Self-test went 16/0 → **19/0**: findstr finds a quoted term, findstr still reports absence as
errorlevel 1, and `mklink /J` into a quoted folder containing spaces.

**My first version of that findstr test was itself vacuous**, and an audit caught it. The line
it searched contained quote characters; the buggy flag-stripper left a stray `"` behind as an
extra search term, which matched those very quotes — so the test passed against the broken
simulator too (19/0 even with the bug restored). Fixed by making the searched line
quote-free. Now proven in both directions, against a copy of the simulator so the real one was
never touched:

```
fixed simulator    -> 19 passed, 0 failed
flag-stripper reverted to the buggy `*` form -> 18 passed, 1 failed  (findstr_finds_quoted_term)
```

A guard you have never watched fail is not a guard. That applies to every check in this file.

## 6. A real defect your changelog reported as fixed: the gallery grid

`CHANGES_2026-12-10.md` §3 says the unlimited tier's slot count is now derived from the
entitlement. It is not. `GallerySlotsTab.tsx` computed `tileCount` on line 45 and then
rendered `Array.from({ length: 6 })` on line 80 — **in both trees**. The Party Pack
subscriber still saw six tiles.

Nothing caught it because the config deliberately turns both detectors off:

* `eslint.config.js` → `"@typescript-eslint/no-unused-vars": "off"`
* `tsconfig.json` → `"noUnusedLocals": false`

Fix: line 80 now uses `tileCount`, in **both trees**. `slotLayout.ts` itself is correct —
checked by compiling it and calling it directly (no browser, no vitest needed):

```
PASS  unlimited, 3 saved            -> 4   (one spare tile, not 6)
PASS  unlimited, 11 saved           -> 12  (capped at MAX_TILES)
PASS  free tier keeps slot #2       -> 2   (the "Watch Ad (24h)" button lives there)
PASS  pro tier, 8 entitled          -> 8
PASS  lapsed tier hides no art      -> 5   (5 saved > 2 entitled, all still shown)
PASS  corrupt slotIndex ignored     -> 3
PASS  the rule differs from the old hard-coded 6 on 3 of 3 probe cases
```

`slotLayout.test.ts`'s own negative control is sound — the only thing broken was the wiring.

### The trap, and the one-line guard you can opt into

`no-unused-vars` off means "a value computed and never used" is invisible to every check you
run. I measured what turning it on costs today, in root:

```
eslint with no-unused-vars: ["error", {argsIgnorePattern:"^_", varsIgnorePattern:"^_"}]
→ 93 problems, all of them "assigned a value but never used" / "defined but never used"
   8 of them are `const { t } = useTranslation()` in components that never translate anything
```

93 real dead-code findings, including this one. That is a clean-up project, not a quick flag
flip, so **I did not change your config** — your 0-errors state is preserved. Say the word
and I will either (a) clear the 93 and flip the flag, or (b) leave it off and accept that
this class of defect stays invisible.

I verified the guard rather than asserting it: with the rule on and the buggy file,
eslint names line 45 `'tileCount' is assigned a value but never used`; with the fixed file
the same command does not. A negative control for the guard itself.

## 7. Same class, same component: `aria-controls` pointed at nothing

`ActivityTabs.tsx` exports `ACTIVITY_PANEL_ID = "activity-panel"` and every tab sets
`aria-controls` to it — but no element in the app carried that id. Assitive tech reports a
tab that controls a non-existent element, which is worse than no attribute. The results grid
in `OutdoorActivityPlanner.tsx` now carries `id={ACTIVITY_PANEL_ID}` with `role="tabpanel"`
and `aria-live="polite"` (filtering replaces the grid's contents, so a screen reader is told
about it). Both trees. `t("title")` is genuinely translated — verified by executing root's
own i18n module: `t("title")` = "Outdoor Activity & Lifestyle Planner" in English and
"วางแผนกิจกรรมกลางแจ้งและการใช้ชีวิต" in Thai, filed in the `activity` namespace.

## 8. `src/lib/i18n.test.ts` is a fiction, and CI will run it

This is worth deciding on, not fixing silently. The file asserts the existence of
identifiers that are never imported: `namespaces` (2 bare uses, lines 21 and 271),
`languages` (1, line 44), `SUPPORTED_LANG_CODES` (17 uses). Sharper than I first said:
`SUPPORTED_LANG_CODES` **does exist** at `src/lib/i18n.ts:33` with 14 entries — which is
why the `length === 14` assertion looks plausible — but it is **not exported**, so the test
cannot see it. `tsc` on that one file: 33 errors, all `TS2304 Cannot find name` for those
three names. It also asserts six namespaces that
`i18nNamespaces.ts` never defines — `astronomy`, `outfits`, `activities`, `promo`,
`thankyou`, `comparison` — and asks `resources.en.outfits`, `resources.en.promo` etc. for
keys they cannot have.

I checked this by **running** the real module rather than trusting the type errors: compiled
root's `i18n.ts` and `i18nNamespaces.ts` and inspected the live `resources` object.

```
LANGS(14): en,th,es,ja,zh,hi,fr,de,pt,ru,ar,ko,id,vi
EN NS(11): activity,alerts,common,errors,gallery,guide,outfit,payment,postcard,settings,weather
DEFAULT_NAMESPACES == i18n.options.ns == [common,weather,gallery,guide,payment,settings,alerts,outfit,activity,postcard,errors]
nsMode: "fallback"
langs whose namespace count differs from en: none
```

So the *app* is consistent across all 14 languages — that part of the test's intent is true.
What is false is the file: the 11 real namespaces are named differently from the 11 it
expects, and the six it drills do not exist. Under `bun run test:run` (which is literally
CI's `test` job) vitest would import it, hit `ReferenceError: namespaces is not defined` at
line 21, and fail the job. It survives locally only because `tsconfig.json`'s
`exclude: ["src/**/*.test.ts"]` keeps it out of `tsc`.

Options, your call: delete it, or rewrite it against the real exports (the useful parts —
14 languages, every namespace populated for every language, `nsMode: "fallback"`,
`normalizeLangCode` behaviour — are all assertions I just verified to be **true**, so a
correct version is a small job). I did not rewrite it here because guessing a test's intent
is how a "green" suite stops meaning anything.

## 9. `Fixed\my-weather-pal-2-main` lint: 31,267 problems → 0

The changelog says "Both trees typecheck clean", which is true, but nothing had run
`eslint .` inside Fixed. It reported **31,267 problems**. Counted by path, not estimated:

```
31,266 error messages
  30,630  verification/out   <- generated: 147 .mjs files emitted by tsc, not written by
                               you, not tracked by git (98% of the total)
     624  verification/*     <- Fixed's own hand-written harness scripts
       9  .axeprobe2.mjs     <- leftover probe
       2  convert-locales.js
       1  vite.config.ts
```

98% of it was linting machine output. Root's config already ignores `dist`; Fixed's did not
ignore its own output folder. The 624 in the harness scripts are real and were fixed with
`prettier --write` (that is the 627 → 7 → 0 sequence below).

* `eslint.config.js` in Fixed now ignores `verification/out` and `.axeprobe*.mjs`
  (1 leftover probe script, `.axeprobe2.mjs`), and separately ignores `verification/pwa/negative-control` —
  excluded on purpose, because that file is *deliberately* the old broken worker and you do
  not want anyone "fixing" the defect the harness exists to catch.
* `prettier --write` applied to the verification scripts (627 → 7 problems).
* `verification/selfcheck/render.test.ts` had 7 `@typescript-eslint/no-explicit-any`
  violations: `(globalThis as any)` used to fabricate `localStorage`/`window`/`document`
  (there is no browser there). Replaced with one typed `FabricatedGlobals` interface cast
  through `unknown`, so the intent is still expressed and the types are still checked.
* Result: **`eslint src` exit 0, `eslint .` exit 0, tsc 0, prettier clean** in Fixed.

## 10. Leftovers I could not remove, and one I could not move

* `My weather pal\verification\pwa\pwa\` — a **doubled folder** of 9 harness copies
  (incl. 4 `.dbg*.mjs`). Anyone who runs one gets `ENOENT … verification/public/sw.js`,
  because the harnesses resolve their target as "two levels up", which from that nesting is
  `verification\`, not the repo. I tried to move it and the mount refused
  (`Operation not permitted`) — the same restriction that blocks deletions here. Please
  delete it on Windows: `rmdir /s /q "verification\pwa\pwa"`.

  Follow-up, because my first version of this note was wrong: I claimed "the correct copies
  already exist at `verification\pwa\` in root". They did not — root's `verification\pwa\`
  contained *only* the doubled `pwa` subfolder. I have now copied the 5 working harnesses
  into `My weather pal\verification\pwa\` and verified them from root:
  **manifest 20/20, SW behaviour 36/36**, so the doubled folder is now redundant rather than
  the only copy. It still cannot be deleted from here (mount refuses), so the `rmdir` above
  is still yours to run.
* 4 `.dbg.mjs`–`.dbg4.mjs` debug leftovers in `Fixed\…\verification\pwa\` (now ignored by
  eslint, but they are still junk).
* Correction to an earlier note of mine: `predeploy-simple.bat` was reported to me as
  0 bytes ("runs nothing, exits 0, indistinguishable from success"). It is not. It is
  **1,550 bytes** at `Fixed\my-weather-pal-2-main\predeploy-simple.bat` and does run
  install → typecheck → lint → test → build. That stale claim is dropped; `audit_bats.mjs`
  reports 15 files audited, 0 missing or empty.

---

## Current state, measured today

Root tree (`My weather pal\`, the one Lovable builds), checked in a scratch copy that borrows
Fixed's toolchain:

```
[1/8] eol normalise  : 6 written, 1 with CR, 5 without final newline, 192 scanned
[1b/8] on-disk CRLF  : PASS - root src line endings match what git stores
[2/8] tsc            : PASS  0 type errors
[3/8] eslint .       : PASS  0 problems
[4/8] prettier src   : PASS   public\sw.js  PASS
[5/8] manifest 20/20 : PASS   SW behaviour 36/36 PASS
[6/8] negative ctrl  : PASS  harness genuinely fails (15 failures / 39 on the fixture)
[7/8] Fixed ignored  : PASS
[8/8] toolchain intact
RESULT: ROOT PASSES EVERY CHECK. Commit it, then check Lovable.
```

Fixed tree: `eslint src` 0, `eslint .` 0, `prettier --check src/**` clean, tsc 0, harnesses
36/36 and 20/20, negative control 15 failures, `sim_bat_selftest` 19/0, `audit_bats` 15 files
audited / 0 problems.

Tree divergence after this round: **162 shared `.ts`/`.tsx` files are byte-identical**
between root and Fixed. Only root has `src/lib/contentSecurityPolicy.test.ts` and
`src/lib/i18n.test.ts` (Fixed lacks both). That is the remaining fork to reconcile.

## What this script still cannot prove

Be suspicious of these until they run on your machine:

* `vitest` render + axe, and `vite build` — the sandbox's `node_modules` was installed on
  Windows and has no Linux rollup binary, so vitest/vite cannot start here. CI runs them.
* Whether the service worker actually installs **in Lovable** — that needs the deployed app
  and DevTools. The harness proves the worker's logic, not its registration in your preview.
  Registration is now guarded (`if (FEATURE_FLAGS.ENABLE_PWA) return;` before the
  unregister-and-purge effect in `__root.tsx`), and `envFlagOn()` makes the flag opt-OUT, so
  a missing env var means ON.
* Anything after `git commit`. Root currently passes, but Lovable builds the **commit**, not
  your working copy. Nothing here is committed yet.

## Commands for you (Windows cmd, at the repo root)

```cmd
cd /d "C:\Users\LENOVO\Downloads\My Projects\My weather pal"

rmdir /s /q "verification\pwa\pwa"          :: the doubled harness folder (§10)

Fixed\root-tools\VERIFY_ROOT.bat            :: expect: RESULT: ROOT PASSES EVERY CHECK

git add -A
git commit -m "2026-12-10 verify round: LF-normalise 10 root files, 3 real prettier fixes, wire slotCount (gallery grid was still hard-coded 6), aria-controls target id, SW negative-control fixture replaces HEAD, VERIFY_ROOT stage7 path bug + eol stage, Fixed lint 31267->0, sim_bat 3 bugs fixed"
git push origin main
```

`git add -A` is safe now in a way it was not last month: `.gitignore` has `Fixed/backups-*/`
rules, so the 113 MB and 38 MB backup folders stay out. Optional, no functional change:
`git add --renormalize .` then a separate commit, which makes every stored blob match the
`.gitattributes` rules permanently.
