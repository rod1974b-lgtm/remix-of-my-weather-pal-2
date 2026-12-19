@echo off
rem ============================================================
rem  PULL_PUSH.bat - commit local work, bring GitHub's newer main
rem  into this machine, keep OUR version where both sides edited
rem  the same file, then push - and refuse to push if CI would
rem  reject what is being sent.
rem
rem  Rewritten 2026-12-19. The previous flow was sound. These are the
rem  defects this rewrite fixes. Each one was verified against the file,
rem  against the repo, or against a throwaway git fixture - not assumed.
rem
rem  1. THE UNDO WAS TEN DAYS STALE.
rem     It tagged the pre-pull state "pre-pull-2026-12-09" and printed
rem        git reset --hard pre-pull-2026-12-09
rem     as the recovery command. That tag exists, it points at bb1fb04
rem     (2026-12-07), and it is 29 commits behind HEAD. Run the old script
rem     today and its own advice rewinds a fortnight of work.
rem     Now the tag is named from the short sha of HEAD, so it always names
rem     the state you are actually in, and the reset printed is the tag made.
rem
rem  2. THE COMMIT MESSAGE WAS HARD-CODED TO A DIFFERENT ROUND.
rem     Every run filed the commit as "Commit Dec 8-9 audit work (root +
rem     Fixed trees, lint clean, PWA 4-cache worker, input guards, radar
rem     dict)" - work that landed in December's first week. The message is
rem     now yours, with a dated default.
rem
rem  3. NOTHING COULD SEE THE FAILURE CI ACTUALLY HAD.
rem     GitHub CI#26 (HEAD 8337a5f, 2026-12-17) went red in the TESTS job,
rem     not the lint job: three stale numbers in src\lib\i18n.test.ts.
rem     VERIFY_ROOT.bat runs tsc, eslint, prettier and the PWA harnesses -
rem     it does not run vitest, and Fixed\RUN_ALL.bat says so in its own
rem     limitations ("vitest and vite build are NOT run in ROOT mode").
rem     So the gate kept green-lighting exactly what CI rejected. And
rem     deploy.yml is gated on CI, so a red Tests job silently skips every
rem     Cloudflare deploy - which is what happened: Deploy#28 was skipped.
rem     Stage 7 now runs push-preflight.mjs, which measures what CI's four
rem     commands would do with the tree.
rem
rem  4. A COMMIT THAT COMMITTED NOTHING REPORTED AS SUCCESS.
rem     2026-12-16: "it add ..." (the g dropped) staged nothing, git commit
rem     printed the unstaged list and created NO commit, and git push
rem     answered "Everything up-to-date" - which reads like it worked.
rem     Stage 2 now asks push-preflight.mjs --check-commit, which reads
rem     .git\index directly, refuses to run git commit when nothing is
rem     staged, and after committing compares HEAD against what it was
rem     before. "It did not commit" and "it committed" are now different
rem     outcomes with different exit codes.
rem
rem  5. THE REJECTION DIAGNOSIS IN THE SIBLING HELPER COULD NOT FIRE.
rem     Fixed\push-ci-cd.bat captured the push as
rem        git push origin main 2>&1 > "%TEMP%\mwp-push.log"
rem     then searched that log for "fetch first". git writes its rejection
rem     to STDERR. `2>&1 > file` sends stderr to the CONSOLE and only
rem     stdout to the file, so the search never matched and the script
rem     always printed its generic "network, credentials, or proxy" branch.
rem     Proven 2026-12-19 in a two-clone fixture: with stderr suppressed
rem     nothing at all was printed; the rejection text appeared only when
rem     both streams were captured. Stage 8 uses "> file 2>&1".
rem
rem  6. "DID THE MERGE WORK?" WAS TESTED THE WRONG WAY, AND THE ANSWER WAS
rem     WRONG ON THE MOST COMMON CASE.
rem     The old script ran git merge --no-commit -X ours origin/main and
rem     then judged success by testing for .git\MERGE_HEAD. Measured in a
rem     fixture repo (a base commit, then a second branch rewrites a file,
rem     with NO local commit of our own since the merge base):
rem        ahead 0 / behind 1
rem        git merge --no-commit -X ours origin/main
rem          "Updating 74dfa9e..3d3909b / Fast-forward"
rem          exit 0,  MERGE_HEAD ABSENT,  HEAD MOVED,  the file is now
rem          GitHub's version
rem     So on exactly that state the old script printed
rem        [FAIL] the merge did not start
rem     about a merge that had just completed - which is the 2026-12-09
rem     false alarm, now explained rather than patched around.
rem     Two consequences worth knowing:
rem       - No MERGE_HEAD does NOT mean the merge failed. Stage 6 decides
rem         by git's exit code plus whether HEAD now equals origin/main.
rem       - -X ours is not a shield when ahead is 0. git saw no conflict
rem         because our side had not touched the file since the merge base,
rem         so GitHub's edit was simply taken. That is correct git, and
rem         "our version always wins" is only true for files WE edited.
rem
rem  7. THE GATES READ TEXT THAT CANNOT BE PROVEN.
rem     This script used to pull numbers out of STATE.txt with
rem        for /f "tokens=2 delims==" %%a in ('findstr /b /c:"behind=" ...')
rem     which is valid cmd, and untestable here: sim_bat.mjs runs a for /f's
rem     command string through bash, where findstr and type do not exist, so
rem     the loop body never runs and the variable silently keeps its default.
rem     Measured with a three-line fixture - findstr with /b, without /b, and
rem     even `in ('type "data.txt"')` all came back empty. A gate that cannot
rem     be simulated is a gate that cannot be trusted, so every decision now
rem     travels as an EXIT CODE, which the simulator models exactly.
rem     CORRECTION 2026-12-19: "the simulator models exactly" was too strong.
rem     sim_bat did not expand %%VAR%% inside a for /f command string at all, so
rem     every `for /f ... in ('node "%GATE%" --value KEY "."')` in this file -
rem     STAGED_COUNT, AHEAD, BEHIND and the tag read - produced an EMPTY variable
rem     under simulation while printing a real number on Windows. Measured on a
rem     two-line fixture: RESULT=[] from the sim, the right sha by hand. sim_bat
rem     now expands the command string the way cmd parses it, and case 19 of
rem     sim_bat_selftest.mjs asserts it with the variable used AS THE COMMAND,
rem     because putting it in an argument position passes even when the expansion
rem     is missing - the loop body gets expanded too, which hides the defect.
rem
rem  8. IT ASKED THE WRONG QUESTION, SO IT REPORTED "NOTHING TO DO" ON A TREE
rem     FULL OF WORK.
rem     [2/8] decided whether to commit from push-preflight --check-commit, which
rem     answers "does the INDEX differ from HEAD". The index only changes when
rem     something runs `git add`, and this script runs git add -A only after that
rem     decision. So it printed "Nothing is staged, so there is nothing new to
rem     commit", skipped the commit, pushed 0 commits, and then closed with
rem     "PUSHED - They match - GitHub has what this machine has". Both statements
rem     were true. The question was wrong: "is anything staged?" and "is there work
rem     to commit?" are not the same question, and only the second one matters here.
rem     The run of 2026-12-19 listed 252 modified, 37 deleted and 25 untracked. The
rem     count this file now reports for the same tree is 257 / 37 / 25, and the
rem     difference is the tooling these very edits changed - which is itself an
rem     example of why every number here names the command that produced it:
rem         node Fixed\root-tools\commit-preview.mjs --count .
rem     Now [2/8] asks that, comparing the WORKING TREE against HEAD with hashes
rem     commit-preview.mjs already computed - the answer existed for months, it just
rem     was never asked. Exit 0 = a commit would capture something, 4 = nothing
rem     differs, 6 = could not read. --check-commit is still called, but only for
rem     what it is good at: detecting an unfinished merge in the index.
rem     Proven through sim_bat on fixture repos, in both directions: a repo where
rem     every file is committed decides NO COMMIT with COUNT_TOTAL=0; one edited
rem     file decides COMMIT with COUNT_TOTAL=1; one deleted file decides COMMIT.
rem     And on this repo --count answers 319 while --check-commit still says staged=0
rem     - the two questions, side by side.
rem
rem  9. THE UNDO TAG PRINTED A GIT ERROR AND A BLANK VALUE.
rem     [3/8] read the tag's commit with `git log -1 --pretty=oneline !TAG!`. On
rem     2026-12-19 that printed "fatal: ambiguous argument 'oneline'" and left
rem     `pre-pull-8337a5f =` empty. The line on disk was byte-correct - CRLF, no
rem     stray characters, hexdump-verified - and the identical command run by hand
rem     in this repo worked first time. git produces that exact message when it is
rem     handed a bare `oneline` instead of `--pretty=oneline`, so the equals sign
rem     disappeared somewhere between cmd and git, and nothing here could see where.
rem     Fixed by not doing it that way. [3/8] now runs `git rev-parse !TAG!`,
rem     read-only and modelled by sim_bat, and compares the answer against the sha
rem     captured at the top of this script; if they disagree it stops instead of
rem     printing an undo command it cannot vouch for. Unexplained failures should be
rem     routed through a path that is already proven.
rem     Prove it changed the right thing: in a fixture repo, HEAD 6423fbf before the
rem     run, a commit moved HEAD to 60d5110, and `git tag pre-pull-6423fbf 6423fbf`
rem     still resolved to 6423fbf - not to the new commit. `git reset --hard` to it
rem     put HEAD back on 6423fbf, which is what "undo this run" has to mean.
rem
rem  WHAT "KEEP OUR VERSION" MEANS, EXACTLY
rem     Files both sides edited    -> OUR version wins. Lovable's version of
rem                                   every one of them is saved first in
rem                                   "%REPORT%\incoming" so nothing is lost,
rem                                   only parked.
rem     Files only Lovable edited  -> KEPT. Its work is taken normally. See
rem                                   defect 6: if we never touched a file
rem                                   since the merge base, "ours" has nothing
rem                                   to defend and GitHub's version is used.
rem     Files only we edited       -> KEPT as it is.
rem     We edited, Lovable deleted -> our version stays.
rem     We deleted, Lovable edited -> our deletion stands, and the edit is
rem                                   listed in PULL_RESULT.txt.
rem     The report matters: if something you expected Lovable to have fixed
rem     is missing afterwards, it is in that report.
rem
rem  WHY A MERGE AND NOT A REBASE
rem     A rebase rewrites our own commits. Nothing published here is ever
rem     rewritten; a merge commit records both sides and is undone with one
rem     command.
rem
rem  SAFETY
rem     1. Refuses to run while .git\index.lock exists, because that lock
rem        makes every later git command fail and only you can delete it.
rem     2. Tags your pre-run state and prints the exact reset command.
rem     3. Will not push unless the merge completed.
rem     4. Will not push code the preflight says CI would reject. Override
rem        deliberately with FORCE_PUSH=1.
rem     5. Never runs git push --force, never rewrites history.
rem     6. Never runs git status. Staged state comes from push-preflight.mjs
rem        reading .git\index. `git status` refreshes the index, which takes
rem        .git\index.lock - and in a mounted working copy that lock cannot
rem        be removed by anything except you.
rem
rem  HOW TO RUN IT
rem      Fixed\root-tools\PULL_PUSH.bat
rem  Skip the prompts:
rem      Fixed\root-tools\PULL_PUSH.bat --yes
rem  Push despite a RED preflight, only if you mean it:
rem      set FORCE_PUSH=1
rem      Fixed\root-tools\PULL_PUSH.bat --yes
rem
rem  cmd.exe needs CRLF line endings and ASCII only. After editing:
rem      node Fixed\tools\paren_check.mjs Fixed\root-tools\PULL_PUSH.bat
rem      node Fixed\tools\audit_bats.mjs
rem      node Fixed\tools\sim_bat.mjs Fixed\root-tools\PULL_PUSH.bat
rem      node Fixed\tools\sim_bat_selftest.mjs
rem      node Fixed\root-tools\push-preflight.mjs --selftest
rem      node Fixed\root-tools\commit-preview.mjs --count .
rem    sim_bat.mjs needs the repo mounted at a SPACE-FREE path or every stage that
rem    resolves ..\..\ fails on the toolchain path and the whole run is meaningless.
rem    There is no pull_push_gates_test.mjs - that name appeared here from 2026-12-19
rem    and pointed at nothing. The gate assertions live in push-preflight.mjs
rem    --selftest (25 cases) and sim_bat_selftest.mjs (24 cases).
rem
rem  TWO FORMS THIS FILE AVOIDS ON PURPOSE
rem    - Single-line "if cond goto :label" and "for" without /f. sim_bat.mjs
rem      lists both as UNHANDLED constructs and skips them without failing, so
rem      a guard written that way cannot be proven to fire. Every stop here is
rem      a multi-line block.
rem    - git commit with a user-supplied message inside a parenthesised block.
rem      A message containing ( or ) breaks cmd's block matching. The commit
rem      therefore runs after the :docommit label, at top level.
rem ============================================================

setlocal enabledelayedexpansion

set "HERE=%~dp0"
set "ROOT=%HERE%..\.."
set "HELPER=%HERE%resolve-remote-changes.mjs"
set "PREVIEW=%HERE%commit-preview.mjs"
set "GATE=%HERE%push-preflight.mjs"
set "VERIFY=%HERE%VERIFY_ROOT.bat"
set "REPORT=%TEMP%\mwp-pull-report"
set "MERGELOG=%TEMP%\mwp-merge.txt"
set "PUSHLOG=%TEMP%\mwp-push.txt"
set "GATELOG=%TEMP%\mwp-gate.txt"
set "LOCK=%ROOT%\.git\index.lock"

set "YES=0"
if /i "%~1"=="--yes" (
  set "YES=1"
)

echo ================================================================
echo  COMMIT, PULL, KEEP OUR WORK, THEN PUSH
echo  repo : "%ROOT%"
echo ================================================================
echo.

rem ------------------------------------------------------------
rem [0/8] preflight - node, git, the three helpers, and the lock
rem ------------------------------------------------------------
echo [0/8] preflight
where node >nul 2>&1
if errorlevel 1 (
  echo   [FAIL] node is not installed or not on PATH.
  pause
  exit /b 1
)
git --version >nul 2>&1
if errorlevel 1 (
  echo   [FAIL] git is not installed or not on PATH.
  pause
  exit /b 1
)
if not exist "%HELPER%" (
  echo   [FAIL] missing helper: "%HELPER%"
  echo          these scripts must stay together in Fixed\root-tools
  pause
  exit /b 1
)
if not exist "%PREVIEW%" (
  echo   [FAIL] missing helper: "%PREVIEW%"
  echo          these scripts must stay together in Fixed\root-tools
  pause
  exit /b 1
)
if not exist "%GATE%" (
  echo   [FAIL] missing gate: "%GATE%"
  echo          without it this script pushes without ever seeing the Tests job
  pause
  exit /b 1
)
if exist "%LOCK%" (
  echo   [FAIL] %LOCK% exists.
  echo          Every git command on this folder fails while it is there.
  echo          Delete it first, in cmd:
  echo              cd /d "%ROOT%"
  echo              del ".git\index.lock"
  echo          then run this script again.
  pause
  exit /b 1
)
if not exist "%ROOT%\.git" (
  echo   [FAIL] "%ROOT%" is not a git repository.
  echo          this script must stay inside Fixed\root-tools
  pause
  exit /b 1
)
echo   ok: node, git, all three helpers, no index.lock
echo.

pushd "%ROOT%"

rem ------------------------------------------------------------
rem Capture the state this run starts from, BEFORE anything can change it.
rem [2/8] can commit, [6/8] can merge, and the undo tag in [3/8] must name the
rem state the run began in - not whatever HEAD happens to be by the time [3/8]
rem runs. Reading HEAD inside [3/8] reads the POST-commit HEAD, which would make
rem the printed `git reset --hard` discard the commit this script just made.
rem It looked correct until 2026-12-19 only because [2/8] never committed (see
rem defect 8), so HEAD never moved and the accident was invisible.
rem ------------------------------------------------------------
set "PRE_RUN_SHA="
for /f "delims=" %%h in ('git rev-parse HEAD') do set "PRE_RUN_SHA=%%h"
set "PRE_RUN_SHORT="
for /f "delims=" %%s in ('git rev-parse --short HEAD') do set "PRE_RUN_SHORT=%%s"
if "!PRE_RUN_SHA!"=="" (
  echo   [FAIL] git rev-parse HEAD returned nothing, so no undo tag can be made.
  echo          Stopping before this script changes anything.
  popd
  pause
  exit /b 1
)

rem ------------------------------------------------------------
rem [1/8] what is uncommitted, and what is staged
rem commit-preview.mjs reads git's objects and hashes files itself.
rem push-preflight.mjs parses .git\index. Neither runs git status, so
rem neither takes the index lock.
rem
rem TWO DIFFERENT QUESTIONS, TWO DIFFERENT TOOLS - and mixing them up is
rem defect 8 in the header. The commit decision comes from the WORKTREE
rem (--count), the unfinished-merge check comes from the INDEX.
rem
rem   commit-preview --count   EXIT CODE: 0 = files differ from HEAD, a commit
rem                            here would capture them; 4 = nothing differs;
rem                            6 = the repo could not be read.
rem   push-preflight --check-commit  EXIT CODE: 5 = unmerged entries in the
rem                            index (a merge left unfinished), 6 = unreadable.
rem                            Its staged count is printed for information; it
rem                            no longer decides anything.
rem ------------------------------------------------------------
echo [1/8] What is uncommitted, and what is staged
node "%PREVIEW%" . > "%TEMP%\mwp-preview.txt" 2>&1
if errorlevel 1 echo   [note] commit preview could not run - raw output follows
type "%TEMP%\mwp-preview.txt"
echo.

rem The commit decision. Exit 0 = there is work; exit 4 = there is not.
node "%PREVIEW%" --count "." > "%TEMP%\mwp-count.txt" 2>&1
set "COUNT_RC=!errorlevel!"
if not "!COUNT_RC!"=="0" type "%TEMP%\mwp-count.txt"
set "COUNT_TOTAL="
for /f "delims=" %%a in ('node "%PREVIEW%" --value COUNT_TOTAL "."') do set "COUNT_TOTAL=%%a"
if "!COUNT_RC!"=="6" (
  echo.
  echo   [FAIL] the worktree could not be read against HEAD, so this script
  echo          cannot tell whether there is anything to commit. Stopping
  echo          rather than guessing, because "no commit" and "commit found
  echo          nothing" look identical in the output and only one of them is
  echo          harmless.
  popd
  pause
  exit /b 1
)
set "C_ODD=0"
if not "!COUNT_RC!"=="0" (
  if not "!COUNT_RC!"=="4" set "C_ODD=1"
)
if "!C_ODD!"=="1" (
  echo.
  echo   [FAIL] the worktree count returned an unexpected code: !COUNT_RC!
  echo          Read the raw output above before going any further.
  popd
  pause
  exit /b 1
)

rem The unfinished-merge check, decided by the index.
node "%GATE%" --check-commit "." > "%TEMP%\mwp-checkcommit.txt" 2>&1
set "RC=!errorlevel!"
type "%TEMP%\mwp-checkcommit.txt"
if "!RC!"=="5" (
  echo.
  echo   [STOP] There are unmerged entries in the index - a merge from an
  echo          earlier run was never finished. A commit here would record a
  echo          half-merged tree, and git refuses to push one anyway.
  echo          Finish it, or abandon it:
  echo              git merge --abort
  popd
  pause
  exit /b 1
)
if "!RC!"=="6" (
  echo.
  echo   [FAIL] the index could not be read. Stopping rather than guessing.
  echo          If .git\index.lock appeared during this run, delete it and
  echo          start again.
  popd
  pause
  exit /b 1
)
rem Codes 0, 4 and 5 are all fine here. Only the index's own answer matters from
rem this tool: 5 means a merge was left unfinished. A staged count of 0 does not
rem mean there is nothing to commit - it means nothing has been ADDED yet, which is
rem the normal state at the start of this script, and is exactly why it must not
rem decide the commit any more.
set "RC_ODD=0"
if not "!RC!"=="0" (
  if not "!RC!"=="4" (
    if not "!RC!"=="5" set "RC_ODD=1"
  )
)
if "!RC_ODD!"=="1" (
  echo.
  echo   [FAIL] the index check returned an unexpected code: !RC!
  echo          Stopping rather than guessing.
  popd
  pause
  exit /b 1
)

set "STAGED="
for /f "delims=" %%a in ('node "%GATE%" --value STAGED_COUNT "."') do set "STAGED=%%a"
echo.
echo   files staged in the index now : !STAGED!   ^informational only, not the decision^
echo   files differing from HEAD     : !COUNT_TOTAL!   ^this is what decides^
echo.
echo A blind "git add -A" used to sweep in about 196 MB of backup archives.
echo The .gitignore now covers Fixed\backups-*, the tool zips and the probe
echo scratch, so add -A is safe here - and the preview above names anything
echo oversized it would still stage.
echo.

rem ------------------------------------------------------------
rem [2/8] the commit
rem Decided by the WORKTREE count, not by whether anything is staged.
rem Decided here; executed after the :docommit label further down, so a
rem git commit with your message never sits inside a parenthesised block.
rem ------------------------------------------------------------
set "COMMITIT=0"
if not "!COUNT_TOTAL!"=="0" (
  if not "!COUNT_TOTAL!"=="" set "COMMITIT=1"
)
if "!COMMITIT!"=="1" (
  echo [2/8] !COUNT_TOTAL! files differ from HEAD. git add -A then commit.
) else (
  if "!COUNT_RC!"=="4" (
    echo [2/8] Nothing in the working tree differs from HEAD, so there is
    echo          nothing new to commit. If you expected work here, look at
    echo          the MODIFIED / DELETED / new counts in [1/8] above.
  ) else (
    echo [2/8] The count came back empty. Treating that as nothing to commit,
    echo          but it is more likely the counter failed - read [1/8].
  )
)

if "!COMMITIT!"=="1" (
  goto :docommit
)
goto :aftercommit

:docommit
set "MSG=Work committed 2026-12-19 - read the diff of this commit for what changed."
if not "!YES!"=="1" (
  echo   Press Enter for that message, or type your own.
  echo   Avoid in a message: open-paren, close-paren, caret, pipe, less-than,
  echo   greater-than, percent. cmd.exe cannot pass those through a prompt safely.
  echo   Default: !MSG!
  set /p MSG=Commit message:
)
if "!MSG!"=="" (
  set "MSG=Work committed 2026-12-19 - read the diff of this commit for what changed."
)

set "HEAD_BEFORE="
for /f "delims=" %%h in ('git rev-parse HEAD') do set "HEAD_BEFORE=%%h"
if "!HEAD_BEFORE!"=="" (
  echo.
  echo   [FAIL] git rev-parse HEAD returned nothing. Without it this script
  echo          cannot prove a commit happened, so it stops before changing
  echo          anything.
  popd
  pause
  exit /b 1
)

echo.
git add -A
if errorlevel 1 (
  echo   [FAIL] git add -A failed. Nothing committed, nothing pushed.
  popd
  pause
  exit /b 1
)

rem Refuse a no-op commit. git diff --cached --quiet exits 1 when the index
rem differs from HEAD. Not committing when it exits 0 is the point: an empty
rem commit is what produced the 2026-12-16 false "Everything up-to-date".
git diff --cached --quiet
if not errorlevel 1 (
  echo.
  echo   [STOP] NOTHING IS STAGED after git add -A, so git commit is not run.
  echo          Either there really is nothing to commit, or the paths you meant
  echo          are being ignored. Check:
  echo              git status --short
  echo              git check-ignore -v "the\path\you\expected"
  popd
  pause
  exit /b 1
)

git commit -m "!MSG!"
if errorlevel 1 (
  echo.
  echo   [FAIL] git commit failed. Read the git output above - a stray character
  echo          in the message is the usual cause.
  popd
  pause
  exit /b 1
)

set "HEAD_AFTER="
for /f "delims=" %%h in ('git rev-parse HEAD') do set "HEAD_AFTER=%%h"
if "!HEAD_AFTER!"=="!HEAD_BEFORE!" (
  echo.
  echo   [FAIL] git reported success but HEAD did not move.
  echo          before: !HEAD_BEFORE!
  echo          after : !HEAD_AFTER!
  echo          No commit exists, so there is nothing to push. Stop.
  popd
  pause
  exit /b 1
)
echo   committed: !HEAD_AFTER!

:aftercommit

rem ------------------------------------------------------------
rem [3/8] safety tag, naming the state captured at the top of this script.
rem Not from a date: a date-named tag collides the second time this runs on
rem the same day, git refuses to create it, and the undo advice printed below
rem would then name a tag holding a different state than this run's start.
rem
rem It uses PRE_RUN_SHA, read before [2/8] could commit - not HEAD read here.
rem Reading HEAD here reads the post-commit HEAD, and then the printed
rem   git reset --hard pre-pull-<the commit just made>
rem discards this run's own commit. That was harmless until 2026-12-19 purely
rem because [2/8] never committed anything (defect 8), so HEAD never moved.
rem
rem The value is printed from `git rev-parse TAG`, read-only and sim-safe, and
rem compared against the sha the tag was supposed to capture. An earlier form used
rem   for /f "delims=" %%d in ('git log -1 --pretty=oneline !TAG!') do ...
rem which on 2026-12-19 printed "fatal: ambiguous argument 'oneline'" and left
rem the line blank. The line on disk was byte-correct - CRLF, hexdump-verified -
rem and the same command run by hand in this repo worked. git says that when it
rem is handed a bare `oneline` instead of `--pretty=oneline`, so the equals sign
rem vanished between cmd and git and nothing here could see where. Unexplained
rem failures get routed through a path that is already proven to work.
rem ------------------------------------------------------------
echo.
echo [3/8] Safety tag
set "TAG=pre-pull-!PRE_RUN_SHORT!"
rem The commit is given EXPLICITLY. `git tag NAME` alone tags whatever HEAD is
rem at that moment - and after [2/8] has committed, HEAD is the new commit, so
rem the tag would name the wrong state and the check below would then abort the
rem script after it had already committed. Naming the sha removes the ambiguity.
git tag "!TAG!" "!PRE_RUN_SHA!" >nul 2>&1
if errorlevel 1 (
  echo   [note] !TAG! already exists - a tag for this exact commit was made before.
) else (
  echo   tagged the state this run started from as !TAG!
)
set "TAGINFO="
for /f "delims=" %%d in ('git rev-parse !TAG!') do set "TAGINFO=%%d"
echo   !TAG! = !TAGINFO!
if not "!TAGINFO!"=="!PRE_RUN_SHA!" (
  echo.
  echo   [FAIL] !TAG! points at !TAGINFO!, not at the state this run started
  echo          from ^(!PRE_RUN_SHA!^). The undo command printed below would go
  echo          to the wrong commit, so this script stops rather than advise it.
  echo          Inspect:  git show --stat !TAG!
  popd
  pause
  exit /b 1
)
echo   to undo everything this script does:  git reset --hard !TAG!
echo   ^(that discards the merge and the commit this script made - it does not
  echo     touch files you had not committed^)

rem ------------------------------------------------------------
rem [4/8] fetch GitHub's real state
rem ------------------------------------------------------------
echo.
echo [4/8] git fetch origin
git fetch origin
if errorlevel 1 (
  echo   [FAIL] fetch failed - network, credentials, or proxy.
  echo          Nothing merged, nothing pushed. Your commits are safe.
  popd
  pause
  exit /b 1
)

rem ------------------------------------------------------------
rem [5/8] what GitHub has that we do not, and what will conflict
rem
rem The report folder is deleted FIRST. resolve-remote-changes.mjs writes
rem STATE.txt for every outcome, including behind=0, but a run that crashed
rem before writing it would leave the PREVIOUS run's STATE.txt in place, and
rem the old script then branched on a stale behind count. That is what the
rem 2026-12-09 confusion partly rested on.
rem
rem The preview output is informative, not the gate. --check-merge decides
rem by EXIT CODE:
rem    0 = merge needed        7 = nothing to merge
rem    8 = no origin/main ref  9 = no common base, do not auto-merge
rem    6 = the repo could not be read
rem ------------------------------------------------------------
echo.
echo [5/8] Preview the incoming changes
if exist "%REPORT%" rmdir /s /q "%REPORT%"
node "%HELPER%" prepare "." "%REPORT%" > "%TEMP%\mwp-prepare.txt" 2>&1
set "RC=!errorlevel!"
type "%TEMP%\mwp-prepare.txt"
if not "!RC!"=="0" (
  echo   [note] the preview could not run. It is informative only - the merge
  echo          decision below does not depend on it.
)

node "%GATE%" --check-merge "." > "%TEMP%\mwp-checkmerge.txt" 2>&1
set "MERGECODE=!errorlevel!"
type "%TEMP%\mwp-checkmerge.txt"
set "AHEAD="
set "BEHIND="
for /f "delims=" %%a in ('node "%GATE%" --value AHEAD "."') do set "AHEAD=%%a"
for /f "delims=" %%b in ('node "%GATE%" --value BEHIND "."') do set "BEHIND=%%b"
echo.
echo   local commits GitHub does not have : !AHEAD!
echo   GitHub commits we do not have      : !BEHIND!
echo   Lovable's side of any conflict     : "%REPORT%\incoming"
echo.
if "!MERGECODE!"=="9" (
  echo   [FAIL] HEAD and origin/main share no common base. Do not auto-merge.
  echo          Inspect by hand:  git log --oneline origin/main
  popd
  pause
  exit /b 1
)
if "!MERGECODE!"=="8" (
  echo   [FAIL] refs\remotes\origin\main is not known even after the fetch.
  echo          Check the remote:  git remote -v
  popd
  pause
  exit /b 1
)
if "!MERGECODE!"=="6" (
  echo   [FAIL] the merge gate could not read the repository. Stopping rather
  echo          than guessing what GitHub has or has not got.
  popd
  pause
  exit /b 1
)
set "MC_ODD=0"
if not "!MERGECODE!"=="0" (
  if not "!MERGECODE!"=="7" set "MC_ODD=1"
)
if "!MC_ODD!"=="1" (
  echo   [FAIL] the merge gate returned an unexpected code: !MERGECODE!
  popd
  pause
  exit /b 1
)

rem ------------------------------------------------------------
rem [6/8] merge, resolve in favour of our version, then report it
rem Decided by git's exit code and by whether HEAD now equals origin/main -
rem NOT by the presence of .git\MERGE_HEAD, which is absent on a fast-forward
rem and its absence there means success. See defect 6 in the header.
rem ------------------------------------------------------------
if "!MERGECODE!"=="7" (
  echo [6/8] Nothing to merge - origin/main is already inside our history.
  set "MERGEOK=1"
  goto :merge_done
)

echo [6/8] git merge --no-commit -X ours origin/main
git merge --no-commit -X ours origin/main > "%MERGELOG%" 2>&1
set "RC=!errorlevel!"
type "%MERGELOG%"
set "MERGEOK=0"

rem Which of git's three outcomes happened is decided by labels at top level,
rem not by nested else chains. Nested else-if is where this stage broke on the
rem first draft: the nesting got one closing brace short and the whole file
rem ended with a block open, which cmd reports as "unexpected end of file".
if not exist ".git\MERGE_HEAD" (
  goto :merge_no_head
)

rem A real merge is in progress: content conflicts are sitting in the index.
echo.
echo   merge in progress - resolving conflicts in favour of our version
node "%HELPER%" resolve "."
set "RESRC=!errorlevel!"
if not "!RESRC!"=="0" (
  echo.
  echo   [FAIL] conflicts remain that this script could not settle.
  echo          It will not push a half-merged tree.
  echo          Fix them, or abandon with:  git merge --abort
  popd
  pause
  exit /b 1
)
git commit -m "Merge origin/main keeping our versions - Lovable commits are the second parent - see CONFLICTS_PREVIEW.txt"
if errorlevel 1 (
  echo   [FAIL] the merge commit failed. Read the git output above.
  popd
  pause
  exit /b 1
)
echo   merged and committed.
set "MERGEOK=1"
goto :merge_done

:merge_no_head
rem No MERGE_HEAD. Two different things cause that, and the old script called
rem both of them a failure. git merge exited 0 with no MERGE_HEAD means it
rem FAST-FORWARDED: ahead was 0, so there was nothing of ours to defend, HEAD
rem moved to GitHub's commit and GitHub's version of the files is now on disk.
rem That is the 2026-12-09 "[FAIL] the merge did not start" - a completed merge.
if not "!RC!"=="0" (
  echo.
  echo   [FAIL] git merge exited !RC! and started no merge. Read the git output
  echo          above. Most often: uncommitted changes are in the way, or a merge
  echo          is already in progress. Your commits and files are untouched.
  echo              git merge --abort
  popd
  pause
  exit /b 1
)
set "H1="
set "H2="
for /f "delims=" %%h in ('git rev-parse HEAD') do set "H1=%%h"
for /f "delims=" %%h in ('git rev-parse refs/remotes/origin/main') do set "H2=%%h"
if "!H1!"=="!H2!" (
  echo.
  echo   merged by fast-forward: HEAD now equals origin/main.
  echo   -X ours had nothing to defend here because we had not edited those files
  echo   since the merge base, so GitHub's version was taken. That is git behaving
  echo   correctly, not a loss - anything you had already committed is still in
  echo   the history, and your uncommitted files were never touched by the merge.
  set "MERGEOK=1"
) else (
  echo.
  echo   [FAIL] git exited 0, but HEAD does not match origin/main and no merge
  echo          is in progress. HEAD !H1!, origin/main !H2!. Read the git output
  echo          above before going any further - nothing was pushed.
  popd
  pause
  exit /b 1
)

:merge_done
if "!MERGEOK!"=="1" (
  echo.
  node "%HELPER%" report "." "%REPORT%"
)

rem ------------------------------------------------------------
rem [7/8] the gate. Two tools, because they measure different things.
rem   VERIFY_ROOT.bat     tsc, eslint ., prettier, the PWA harnesses, and a
rem                       negative control that proves the harness can fail.
rem   push-preflight.mjs  what CI's four commands would do: test files that
rem                       cannot run, imports CI will not install, the i18n
rem                       key snapshot, the prettier 3.9.9 vs 3.10.1 skew.
rem CI#26 failed in Tests, and only the second tool can see that.
rem Exit codes: 0 clean, 3 blockers, 6 could not check.
rem ------------------------------------------------------------
echo.
set "ANS2=y"
if not "!YES!"=="1" (
  set "ANS2="
  set /p ANS2="Verify before pushing? (Y/n): "
)
if /i "!ANS2!"=="n" (
  echo   skipped - pushing unverified code
) else (
  if exist "%VERIFY%" (
    call "%VERIFY%"
    set "RC=!errorlevel!"
    if not "!RC!"=="0" (
      echo.
      echo   [STOP] root verification reported failures, so this script will not push.
      echo          The work is committed locally already. Fix the failures and run
      echo          this script again - it finds nothing left to merge and just pushes.
      popd
      pause
      exit /b 1
    )
  ) else (
    echo   [SKIP] "%VERIFY%" not found - pushing unverified code
  )

  echo.
  echo   preflight - what GitHub CI would do with this tree
  node "%GATE%" "." > "%GATELOG%" 2>&1
  set "GATECODE=!errorlevel!"
  type "%GATELOG%"
  if "!GATECODE!"=="6" (
    echo.
    echo   [STOP] the preflight could not read the tree, so it verified nothing.
    echo          That is not the same as passing. Nothing was pushed.
    popd
    pause
    exit /b 1
  )
  if "!GATECODE!"=="3" (
    echo.
    if "%FORCE_PUSH%"=="1" (
      echo   [WARNING] preflight says CI would be RED on this push.
      echo             FORCE_PUSH is set, so pushing anyway, by your instruction.
      echo             Actions will show the failure, and deploy.yml will then
      echo             skip the deploy because it is gated on CI passing.
    ) else (
      echo   [STOP] preflight says CI would be RED. The blockers are listed above.
      echo          Nothing was pushed. Fix them, or push deliberately:
      echo              set FORCE_PUSH=1
      echo              Fixed\root-tools\PULL_PUSH.bat --yes
      echo          A red Tests job is not just a red badge. deploy.yml is gated on
      echo          CI, so a red CI silently stops every deploy to Cloudflare Pages.
      popd
      pause
      exit /b 1
    )
  )
)

rem ------------------------------------------------------------
rem [8/8] push
rem "> file 2>&1", never "2>&1 > file". git writes its reasons to stderr.
rem ------------------------------------------------------------
echo.
echo [8/8] git push origin main
set "NOTHING_TO_PUSH=0"
if "!AHEAD!"=="0" (
  if "!BEHIND!"=="0" set "NOTHING_TO_PUSH=1"
)
if "!NOTHING_TO_PUSH!"=="1" (
  echo   ahead 0 and behind 0 - there is nothing new to send. If you expected
  echo   a push, the work is probably uncommitted: [1/8] above lists all of it.
)
git push origin main > "%PUSHLOG%" 2>&1
set "RC=!errorlevel!"
type "%PUSHLOG%"
if not "!RC!"=="0" (
  echo.
  echo ================================================================
  echo  PUSH FAILED - the specific reason, read out of git's own text:
  echo ================================================================
  findstr /i /c:"fetch first" "%PUSHLOG%" >nul
  if not errorlevel 1 (
    echo   GitHub has commits this machine does not have - Lovable pushed to main.
    echo   Run this script again. It fetches, merges keeping our versions,
    echo   re-verifies, and pushes. It does not rewind your work.
  )
  findstr /i /c:"non-fast-forward" "%PUSHLOG%" >nul
  if not errorlevel 1 (
    echo   The same problem in different words. Never answer it with --force:
    echo   a force push deletes Lovable's commits from main.
  )
  findstr /i /c:"unmerged" "%PUSHLOG%" >nul
  if not errorlevel 1 (
    echo   git will not push a merge that is not finished.
    echo       git merge --abort
    echo   then re-run this script.
  )
  findstr /i /c:"permission denied" "%PUSHLOG%" >nul
  if not errorlevel 1 (
    echo   Credentials or network. The commits are safe on this machine.
    echo   Check the GitHub sign-in or token, then run this script again.
  )
  findstr /i /c:"authentication" "%PUSHLOG%" >nul
  if not errorlevel 1 (
    echo   Credentials or network. The commits are safe on this machine.
    echo   Check the GitHub sign-in or token, then run this script again.
  )
  echo.
  echo   Your commits are local and intact:  git log --oneline -5
  echo   To go back to before this script ran:  git reset --hard !TAG!
  popd
  pause
  exit /b 1
)

echo.
echo ================================================================
echo  PUSHED - confirmed by comparing the two shas, not by the word "Done"
echo ================================================================
set "HEADNOW="
set "REMOTENOW="
for /f "delims=" %%h in ('git rev-parse HEAD') do set "HEADNOW=%%h"
for /f "delims=" %%h in ('git rev-parse refs/remotes/origin/main') do set "REMOTENOW=%%h"
if "!HEADNOW!"=="!REMOTENOW!" (
  echo   HEAD        : !HEADNOW!
  echo   origin/main : !REMOTENOW!
  echo   They match - GitHub has what this machine has.
) else (
  echo   [note] HEAD !HEADNOW! and origin/main !REMOTENOW! do not match.
  echo          Re-run this script: it fetches, merges and pushes again.
)
echo.
git log --oneline -5
echo.
echo 1. GitHub Actions now runs CI on this commit - lint, tsc, tests, build:
echo       https://github.com/rod1974b-lgtm/remix-of-my-weather-pal-2/actions
echo    Deploy runs only when CI passes, and only for the exact SHA CI tested.
echo 2. Lovable's Preview is NOT the same as GitHub. Open the Lovable project
echo    and pull or sync it from this repository, then look at the app. A green
echo    push on its own does not change what you see there.
echo 3. If a fix you expected from Lovable is missing, it was overridden by our
echo    newer version. It is saved verbatim in
echo        "%REPORT%\incoming"
echo    and listed in "%REPORT%\PULL_RESULT.txt".
echo 4. To go back to before this script ran:
echo        git reset --hard !TAG!
echo.
popd
pause
endlocal
exit /b 0
