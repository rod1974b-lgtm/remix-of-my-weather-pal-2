# TOOL AUDIT — 2026-12-28 (scheduled weekly run)

Run of `Fixed\CHECK_TOOL_HEALTH.bat TOOLS`, plus the manual verification the batch cannot do
itself. Repo HEAD at start: `332341e` (2026-12-26 19:52). HEAD moved mid-audit to `e4b64d6`
(2026-12-28 07:48, "Fix hazy weather icon") — the repo was live during this run.

## HEADLINE

**The six checks printed PASS. The PASS is real but narrower than it claims, and it hides one
gap that matters: `sim_bat.mjs` cannot model a single-line `if errorlevel 1 goto :label`, and
`Fixed\my-weather-pal-2-main\predeploy.bat` guards all five of its build stages exactly that
way.** That is precisely the "broken helper behind a green result" this weekly audit exists to
catch — so this run reports **PASS on the toolchain, FAIL on the guard-coverage question** in
step 3 of the stored prompt.

---

## 1. The six checks, as actually measured

All run from `Fixed\tools\`, node v22.24.0, sandbox Linux (no cmd.exe).

| # | Check | Result | Measured |
|---|-------|--------|----------|
| 1 | `check-tools.mjs` | PASS | 94 JS files parse |
| 2 | `paren_check.mjs` | PASS | 21 .bat, 0 parse defects, 0 tools absent |
| 3 | `paren_check.mjs --selftest` | PASS | 14 passed, 0 failed |
| 4 | `audit_bats.mjs` | PASS | 21 discovered, 21 audited, 0 empty, 0 structural problems |
| 5 | `sim_bat_selftest.mjs` | PASS | 24 passed, 0 failed |
| 6 | `deploy_gate_test.mjs` | **SKIP → 0** | deploy.yml is disabled; gate is unmeasured |

`CHECK_TOOL_HEALTH.bat` was additionally run end-to-end *through sim_bat itself*
(`node Fixed\tools\sim_bat.mjs Fixed\CHECK_TOOL_HEALTH.bat`): control flow completes and prints
`[PASS] ALL 6 TOOL-HEALTH CHECKS PASSED`, sim exit 0. So the batch's own routing is proven sound.

**Four of the six counts in the batch's header/comments are stale:**
- line 13 "every tool script PARSES (67 files)" → actually **94**
- line 16 "structural audit of all 19 .bat tools" → actually **21**
- line 17 "simulator provably simulates (22/0)" → actually **24/0**
- line 18 "deploy gate provably blocks (10/0)" → **does not run at all** (see §2)

---

## 2. Check 6 is a skip, not a pass

`.github\workflows\deploy.yml` was disabled on 2026-12-25 with the marker
`DEPRECATED: no GitHub-side deploy`. `deploy_gate_test.mjs` detects the marker, prints SKIP, and
returns 0 — which is the behaviour deploy.yml's own comment asks for ("keep that marker if this
file stays disabled"). Correct by design.

But the practical consequence is that the weekly run is **5 checks + 1 skip**, and CHECK_TOOL_HEALTH
lines 92–97 still print `the CI gate provably blocks` / "the deploy.yml gate failed its negative
controls — CI can deploy broken code". Today nothing is being proven about a deploy gate, because
this repo has no GitHub-side deploy gate. Consistent with [[deploy-never-worked]]: the live app is
served by Lovable, so CI greens never reached the phone.

---

## 3. THE GAP — single-line `if … goto` guards are unprovable, and silently so

### What was expected
The stored prompt says the audit "flags every such unmodelled guard." **It currently does not.**

### What was measured

Control fixture (`if errorlevel 1 goto :fail` after a genuinely failing command):

```
[BAD] contained past guard          <- flow continued; cmd.exe would have jumped
[sim] reached end of file normally
[sim] UNHANDLED constructs: goto :fail
sim exit 0                          <- reports the script as if it were fine
```

The control flow is **not contained** — the sim runs straight through the guard — yet the sim
exits 0, i.e. reports the script as one that would have passed.

**Worse: the UNHANDLED line is suppressed when the condition is false.** A fixture with the
identical guard where the preceding command *succeeds* printed:

```
[flow continued - expected]
[sim] reached end of file normally
                                <- NO "UNHANDLED constructs" line at all
sim exit 0
```

sim_bat does not evaluate the single-line `if` body when the condition is false, so the `goto`
token is never reached and never filed. **The gap is invisible exactly when nothing fails** —
which is why simulating the real `predeploy.bat` printed `where npm` as unhandled but never
mentioned its five goto guards: node and npm both resolved in this sandbox, so no guard fired.

### Live .bat files affected

`grep -iE '^\s*if\s.*\sgoto\s+:'` across the 21 live tools finds exactly one file:

**`Fixed\my-weather-pal-2-main\predeploy.bat`** — lines **60, 69, 78, 87, 96**

```
59  call :runCmd "npm ci --legacy-peer-deps"
60  if errorlevel 1 goto :fail          <- unprovable
61  call :printOK "Dependencies installed"
...
68  call :runCmd "npx tsc --noEmit"
69  if errorlevel 1 goto :fail          <- unprovable
...
77  call :runCmd "npm run lint"
78  if errorlevel 1 goto :fail          <- unprovable
...
86  call :runCmd "npm run test:run"
87  if errorlevel 1 goto :fail          <- unprovable
...
95  call :runCmd "npm run build"
96  if errorlevel 1 goto :fail          <- unprovable
```

These are the five hard stops in the pre-deploy checklist: install, typecheck, lint, tests, build.
In this sandbox all five stages print `[sim] SKIPPED … npm cannot run in this sandbox`, so
`predeploy.bat` simulated a full walk to **`PRE-DEPLOY PASSED`**. That green proves nothing about
whether those five failures would be caught.

### Why no tool in the suite catches it

- **`paren_check.mjs`** — `grep -i goto` returns **0 hits**. It validates parentheses and line
  endings only. It never looks at goto at all.
- **`audit_bats.mjs`** — collects labels and gotos and reports *unresolved* gotos only
  (`unresolved goto: …`). `predeploy.bat`'s five gotos all resolve to `:fail`, so they pass.
  audit_bats' own comment (lines ~188–196) explains it deliberately narrowed label/goto scanning
  to executable lines to kill a phantom defect — that fix is right, but audit_bats has no notion
  of "this goto is in a form the simulator cannot execute."
- **`sim_bat_selftest.mjs`** — 24 fixtures, **none covering `if cond goto :label`**. The two
  goto fixtures are `node_fails_takes_fail_branch` (goto *inside a block*) and `goto_from_block`
  (goto out of a nested block). Blocks **are** modelled, so both pass. The selftest therefore
  certifies the simulator on goto-in-block while the live scripts use goto-on-the-same-line.
  `sim harness self-test: 24 passed, 0 failed` does not mean the harness can prove those guards.
- **`paren_check`'s refusal of inline blocks** (`harness_refuses_inline_blocks`, fixture 15) is a
  *separate* rule: sim_bat refuses to run a file with an inline `if (…) … )` on one line. That is
  why this class of bug keeps getting converted into goto form — and the goto form is the one that
  silently skips.

### Which single-line forms ARE modelled (measured on the live set)

| Form | Occurrences in live tools | Provable? |
|------|---------------------------|-----------|
| `if exist X set "K=V"` | BUILD_CHECK, RUN_DEV, tsc-check, RUN_ALL_CHECKS | **yes** |
| `if /i "%M%"=="Y" call :sub` | Fixed/RUN_ALL.bat:110–113, my-weather-pal-2-main/RUN_ALL.bat:103–106 | **yes** |
| `if exist X rmdir …` | RUN_ALL ×2, VERIFY_ROOT ×2, PULL_PUSH:611 | **yes** (and genuinely destructive — see §5) |
| `if errorlevel 1 call :sub` | BUILD_CHECK:61, root-tools/BUILD_CHECK:61 | **yes** (measured) |
| `if … echo …` | PULL_PUSH:334, VERIFY_ROOT:114, RUN_ALL:513 | **yes** (measured) |
| `if not defined VAR set …` | predeploy:14, tsc-check ×2 pairs, PULL_PUSH ×4 | **yes** |
| `if not "!"X!"=="Y" set …` | PULL_PUSH:357/400/432/655/836, tsc-check `exit /b 0` | **yes** |
| **`if errorlevel 1 goto :label`** | **predeploy ×5** | **NO — silent skip** |
| `if %errorlevel% equ 0 (` | BUILD_CHECK:85, root-tools/BUILD_CHECK:85 | **NO — see §4** |

### Verified fix (both candidates tested)

Only the **block form** closes the gap:

```bat
if errorlevel 1 (
  echo   [X] stage failed
  goto :fail
)
```
→ sim prints `[X] stage failed`, then `[OK] guard fired`, **exit 1**. Provable.

```bat
if "!errorlevel!"=="1" goto :fail
```
→ still `[BAD] contained past guard`, `UNHANDLED constructs: goto :fail`, exit 0. **Does not fix it.**

Recommendation: convert predeploy.bat lines 60/69/78/87/96 to the block form (matching the style
already used at lines 32–35, 40–44, 48–52 in the same file), and add a selftest fixture for
`if cond goto :label` in both taken and not-taken cases. I did **not** edit predeploy.bat — the
stored task authorises reporting, not edits.

---

## 4. Two further unmodelled constructs in live tools

**`if %errorlevel% equ 0 (` — `BUILD_CHECK.bat:85` and `Fixed\root-tools\BUILD_CHECK.bat:85`**
sim reports `UNHANDLED constructs: IF no == in: if 1 equ 0 (`. sim_bat models `==` but not cmd's
`equ` / `neq` operators. This is the only line in BUILD_CHECK that decides whether a package.json
script exists, so the sim cannot prove that decision either. Fix: `if "!errorlevel!"=="0" (`,
which sim does model.

**`where npm` — `Fixed\my-weather-pal-2-main\predeploy.bat:39`**
sim_bat models `where node` explicitly (source line ~503: it probes `command -v node`) but not
`where <anything else>`. Line 39's npm-missing guard therefore reports nothing, and the
`if errorlevel 1 ( … goto :fail )` at line 40 is evaluated against an errorlevel that was never
set by the skipped `where`. `where node` at line 31 is modelled correctly.

**Cosmetic false positive to ignore:** simulating predeploy.bat lists
`UNHANDLED constructs: … format: passed[[0m`. That is ANSI text from
`call :printOK "Lint & format: passed"` — sim_bat treats the `&` inside the quoted argument as a
command separator. cmd.exe handles it fine. **Harness noise, not a script defect** — do not
triage it as one.

---

## 5. sim_bat is destructive inside a mounted folder — this limits step 2 as written

The stored prompt says "runs sim_bat.mjs on every .bat file." Measured in `/tmp`, that is **not
safe to run literally against every live tool**, because sim_bat resolves repo-relative paths from
the .bat's own folder and its file operations are real:

- `del "f1.txt` → **actually deleted** (measured: file gone).
- `del /q "f2.txt"` → **not modelled**: the code strips `del ` and takes the first token, which is
  `/q`, so it attempts `unlink("/q")`, swallows the error, and **never touches the real file**.
  `Fixed\PUSH_I18N_TEST.bat` uses `del /q` six times (lines 104, 110, 116, 122, 128, 134) — none
  of those deletions is modelled, and none is reported as unhandled.
- `rmdir /s /q "scratch"` → **really removed the tree**, including nested contents.
- Junction handling is modelled correctly: plain `rmdir` unlinks the link, `lstatSync` distinguishes
  it, and `rmdir /s` never follows into the target. That is the safety rule VERIFY_ROOT.bat depends
  on, and it is genuinely enforced.

Three live scripts are therefore unsafe to simulate in this mount, so I excluded them deliberately:
`Fixed\root-tools\PUSH_CI_P3.bat` (`rmdir /s /q "verification\pwa\pwa"` at line 113 is repo-relative),
`Fixed\root-tools\PUSH_CI_PRETTIER_FIX.bat` and `Fixed\root-tools\PUSH_WEATHER_DATA.bat` (both run
`git add -A`, and the refusal is per-command — the script sails on past it).

**simulated (non-destructive set):** CHECK_TOOL_HEALTH, BUILD_CHECK (root + root-tools),
tsc-check (all three), predeploy, predeploy-simple, RUN_ALL_CHECKS, PUSH_NOW, push-ci-cd.

git refusal works as intended: `REFUSING "git add" - index-writing git is never safe in this mount`
and errorlevel 1. The read-only allow-list has grown since the December notes — `rev-list` and
`--version` are now permitted; `add`, `commit`, `status`, `checkout`, `stash`, `tag`, `push`,
`fetch`, `rm`, `reset` are still refused. **`git status` was never run against the mounted repo in
this audit.**

---

## 6. What IS proven green — the guards the task specifically asked about

Both index.lock refusal guards still read the same way and still fire:

| Script | Guard | Simulated result |
|--------|-------|------------------|
| `Fixed\PUSH_NOW.bat:23` | `if not defined FORCE_PUSH_NOW ( … pause / exit /b 1 )` | prints `REFUSAL: PUSH_NOW.bat is disabled`, **exit 1** |
| `Fixed\push-ci-cd.bat:30` | `if not defined FORCE_PUSH_CI_CD ( … pause / exit /b 1 )` | prints `REFUSAL: push-ci-cd.bat is disabled`, **exit 1** |

`Fixed\PUSH_NOW.bat`'s header cites "`git status` (line 18)" and "bare push (line 55)" — the real
statements are now at **line 47** and **line 84**. Same for `push-ci-cd.bat`: header says lines 26
and 66, real lines are **60** and **100**. The guard text itself is intact; only the self-cited
line numbers drifted. Cosmetic, but the headers read as if pointing at code that moved.

`.git\index.lock` — **absent**. `.git` is writable; no lock was created by this audit.

**Correction to stored knowledge:** the [[verification-tooling]] note listed "`if defined` variants
differ" as unmodelled. **`if not defined VAR (block)` and `if not defined VAR set …` are both
modelled now** (sim_bat source ~line 1098, with a comment saying every `if not defined X` line used
to be filed as unhandled). That memory line is out of date.

---

## 7. Repo hygiene noticed while checking (not tool defects)

- **`.git\HEAD.lock`** — 0 bytes, timestamped 2026-12-26 19:52:37, the exact moment of the
  `332341e` "Trigger rebuild" commit. git is not currently blocked (`git rev-parse HEAD` returns
  `e4b64d6` cleanly), so this looks like a leftover rather than an active lock. On Windows:
  `del .git\HEAD.lock`. Worth clearing so the next real git command cannot be tripped by it.
- **`.git\__probe_write`** (Dec 10) and **`.git\tOuMTMV`** (Dec 3) — 0-byte leftovers from earlier
  harness write-probes. Harmless; can be deleted.
- **A locked detached worktree** `.git\worktrees\head` at `dd39852`, whose gitdir points at
  `/tmp/head` — a sandbox path that no longer exists. This is the leftover from the earlier
  verification-junction experiments. It does not affect the main working tree.
- **HEAD moved during the audit** — `332341e` → `e4b64d6` committed 2026-12-28 07:48 while this run
  was in progress. Every number in this report is from the tree as of the `332341e` checkout,
  re-read live for each file.

---

## 8. Also worth knowing about the other entry point

`Fixed\RUN_ALL.bat :do_tools` (lines 464–497) is a **narrower** tool check than CHECK_TOOL_HEALTH:
it runs only `audit_bats.mjs` and `sim_bat_selftest.mjs`. It does **not** run `check-tools.mjs`,
`paren_check.mjs`, or `deploy_gate_test.mjs`. And it prints a stale claim:
`[PASS] cmd simulator self-test - 16 checks including its 3 negative controls` — the selftest is
now **24** checks. If a week is run through `RUN_ALL FIX TOOLS` rather than `CHECK_TOOL_HEALTH.bat`,
three of the six checks never ran at all.

---

## VERDICT

**PASS** on all six tool-health checks as designed (checks 1–5 genuinely green, check 6 correctly
skipped for a disabled gate). The toolchain parses, the .bat files are readable by cmd.exe, the
paren detector proves itself, the 21 live tools are structurally sound, the simulator proves itself
on 24 fixtures, and both index.lock refusal guards still fire.

**FAIL** on the specific question the stored prompt asks in step 3: the audit does **not** flag
every unmodelled single-line guard. `Fixed\my-weather-pal-2-main\predeploy.bat` carries five
`if errorlevel 1 goto :fail` hard stops (lines 60/69/78/87/96) that sim_bat silently skips —
and skips them *without even printing the UNHANDLED line* whenever the condition is false, so the
skip surfaces as a clean `PRE-DEPLOY PASSED`. None of paren_check, audit_bats, or the 24-fixture
selftest covers that form. Two further unmodelled constructs sit on decision points:
`if %errorlevel% equ 0 (` (BUILD_CHECK.bat:85, root-tools/BUILD_CHECK.bat:85) and `where npm`
(predeploy.bat:39).
