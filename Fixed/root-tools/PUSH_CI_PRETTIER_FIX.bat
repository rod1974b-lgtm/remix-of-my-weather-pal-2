@echo off
rem ============================================================
rem  PUSH_CI_PRETTIER_FIX.bat - commit the 2026-12-16 CI/prettier
rem  fix and push it, checking at every stage that the stage
rem  really did something. Written 2026-12-17 after two attempts
rem  pushed nothing.
rem
rem  WHY TWO ATTEMPTS PUSHED NOTHING
rem    git commit does not commit your edits. It commits only what
rem    git add put in the index. When the add is missing or fails,
rem    commit prints "no changes added to commit", creates NO
rem    commit, and git push then answers "Everything up-to-date"
rem    - which reads like success but sent nothing.
rem      attempt 1 : "it add ..." - the g was dropped, not a command
rem      attempt 2 : git commit with nothing staged -> no commit
rem    Evidence left on disk: .git\COMMIT_EDITMSG holds the message
rem    you typed, written 2026-12-17 06:06, while the index still
rem    holds HEAD's copy of all ten files and the newest commit is
rem    still e9b32d9. git writes COMMIT_EDITMSG before it checks
rem    whether anything is staged, so the message survives the
rem    failed commit.
rem
rem  WHAT THIS SCRIPT DOES DIFFERENTLY
rem    Stage 3 asks git directly whether the index differs from
rem    HEAD - git diff --cached --quiet exits 1 when it does. If
rem    nothing is staged the script REFUSES to run git commit,
rem    because that is the step that made the mystery. Stage 5 asks
rem    git whether there is anything to push and whether GitHub is
rem    inside our history, so a push is never a guess.
rem
rem  SAFETY
rem    1. Refuses to run while .git\index.lock exists.
rem    2. No --force, no rebase, no history rewrite.
rem    3. No blind "git add -A": the thirteen paths are added one per
rem       command and a failure names the file.
rem    4. Tags the pre-script HEAD: git reset --hard
rem       pre-push-2026-12-17 puts you back exactly where you were.
rem
rem  Run with --yes to skip the confirmation prompt:
rem      Fixed\root-tools\PUSH_CI_PRETTIER_FIX.bat --yes
rem
rem  cmd.exe needs CRLF and ASCII. After editing run:
rem      node Fixed\tools\paren_check.mjs Fixed\root-tools\PUSH_CI_PRETTIER_FIX.bat
rem ============================================================

setlocal enabledelayedexpansion

set "HERE=%~dp0"
set "ROOT=%HERE%..\.."
set "LOCK=%ROOT%\.git\index.lock"
set "MSG=fix(CI): skip prettier enforcement on translation data tables - CI resolves prettier 3.9.9 from bun.lock, local node_modules has 3.10.1, and the two cannot agree on how long translated strings wrap; also restore the 8 root i18n files that tmp_apply_prettier.py had corrupted"

echo ================================================================
echo  COMMIT AND PUSH - 2026-12-16 CI/prettier fix
echo  repo : "%ROOT%"
echo ================================================================
echo.

rem ------------------------------------------------------------
rem [0/6] preflight - git, the repo, and the index lock
rem ------------------------------------------------------------
echo [0/6] preflight
git --version
if errorlevel 1 (
  echo [FAIL] git is not installed or not on PATH.
  pause
  exit /b 1
)
if not exist "%ROOT%\.git" (
  echo [FAIL] "%ROOT%" is not a git repository.
  echo        This script must stay inside Fixed\root-tools
  pause
  exit /b 1
)
if exist "%LOCK%" (
  echo [FAIL] %LOCK% exists.
  echo        Every git command on this folder fails while it is there.
  echo        Delete it first, in cmd:
  echo            cd /d "%ROOT%"
  echo            del ".git\index.lock"
  echo        then run this script again.
  pause
  exit /b 1
)
pushd "%ROOT%"
echo.

rem ------------------------------------------------------------
rem [1/6] what git sees BEFORE anything is staged
rem column 1 = index, column 2 = working tree.
rem " M" = modified but not staged. "M " or "A " = in the index.
rem ------------------------------------------------------------
echo [1/6] BEFORE - git status --short
git status --short
echo.
echo       commits that would be pushed right now - expected empty:
git log --oneline origin/main..HEAD
echo.

rem ------------------------------------------------------------
rem [2/6] stage the thirteen files, one command each
rem ------------------------------------------------------------
echo [2/6] git add - thirteen paths, one per command
set "ADDFAILS=0"

git add -- ".prettierignore"
if errorlevel 1 (
  echo   [FAIL] .prettierignore
  set "ADDFAILS=1"
)

git add -- "Fixed/my-weather-pal-2-main/.prettierignore"
if errorlevel 1 (
  echo   [FAIL] Fixed\my-weather-pal-2-main\.prettierignore
  set "ADDFAILS=1"
)

git add -- "src/lib/alertTranslations.ts"
if errorlevel 1 (
  echo   [FAIL] src\lib\alertTranslations.ts
  set "ADDFAILS=1"
)

git add -- "src/lib/i18nExtra.ts"
if errorlevel 1 (
  echo   [FAIL] src\lib\i18nExtra.ts
  set "ADDFAILS=1"
)

git add -- "src/lib/i18nExtraPart2.ts"
if errorlevel 1 (
  echo   [FAIL] src\lib\i18nExtraPart2.ts
  set "ADDFAILS=1"
)

git add -- "src/lib/i18nExtraPart4.ts"
if errorlevel 1 (
  echo   [FAIL] src\lib\i18nExtraPart4.ts
  set "ADDFAILS=1"
)

git add -- "src/lib/i18nExtraPart5.ts"
if errorlevel 1 (
  echo   [FAIL] src\lib\i18nExtraPart5.ts
  set "ADDFAILS=1"
)

git add -- "src/lib/i18nExtraPart6.ts"
if errorlevel 1 (
  echo   [FAIL] src\lib\i18nExtraPart6.ts
  set "ADDFAILS=1"
)

git add -- "src/locales/hi.ts"
if errorlevel 1 (
  echo   [FAIL] src\locales\hi.ts
  set "ADDFAILS=1"
)

git add -- "src/locales/th.ts"
if errorlevel 1 (
  echo   [FAIL] src\locales\th.ts
  set "ADDFAILS=1"
)

git add -- "Fixed/CI_PRETTIER_LOOP_2026-12-16.md"
if errorlevel 1 (
  echo   [FAIL] Fixed\CI_PRETTIER_LOOP_2026-12-16.md
  set "ADDFAILS=1"
)

git add -- "Fixed/root-tools/PUSH_CI_PRETTIER_FIX.bat"
if errorlevel 1 (
  echo   [FAIL] Fixed\root-tools\PUSH_CI_PRETTIER_FIX.bat
  set "ADDFAILS=1"
)

git add -- "Fixed/tools/audit_bats.mjs"
if errorlevel 1 (
  echo   [FAIL] Fixed\tools\audit_bats.mjs
  set "ADDFAILS=1"
)

if not "!ADDFAILS!"=="0" (
  echo.
  echo [FAIL] at least one git add failed - the FAILED lines above name it.
  popd
  pause
  exit /b 1
)
echo.

rem ------------------------------------------------------------
rem [3/6] PROVE the index changed, before committing anything
rem git diff --cached --quiet: exit 1 = the index differs from HEAD,
rem so a commit would contain something. Exit 0 = nothing staged.
rem ------------------------------------------------------------
echo [3/6] what the commit would contain
git diff --cached --stat
echo.
git diff --cached --quiet
if errorlevel 1 (
  echo       the index differs from HEAD, so there IS something to commit
  echo.
) else (
  echo [STOP] NOTHING IS STAGED. Running git commit here is exactly what
  echo        produced "Everything up-to-date" twice: it prints the file
  echo        list, makes no commit, and the push then has nothing to send.
  echo        Check the paths in stage 2 above, or run:  git status --short
  popd
  pause
  exit /b 1
)

set "ANS1="
if /i "%~1"=="--yes" (
  set "ANS1=y"
  echo       --yes supplied, the confirmation prompt is skipped
) else (
  set /p ANS1="Commit these files and push? type Y or N: "
)
if /i not "!ANS1!"=="y" (
  echo.
  echo [STOP] left uncommitted on purpose. The files are staged, so you can
  echo        review them with:  git diff --cached
  echo        and commit whenever you like. To undo the staging: git reset
  popd
  pause
  exit /b 0
)
echo.

rem ------------------------------------------------------------
rem [4/6] safety tag, then the commit
rem ------------------------------------------------------------
echo [4/6] safety tag
git tag pre-push-2026-12-17 >nul 2>&1
if errorlevel 1 (
  echo       tag pre-push-2026-12-17 already exists, reusing it
) else (
  echo       tagged current HEAD as pre-push-2026-12-17
)
echo       to undo everything this script does:
echo         git reset --hard pre-push-2026-12-17
echo.
git commit -m "%MSG%"
if errorlevel 1 (
  echo.
  echo [FAIL] git commit failed. Nothing was created - read the git output above.
  popd
  pause
  exit /b 1
)
echo       new HEAD:
git log -1 --oneline
echo.

rem ------------------------------------------------------------
rem [5/6] fetch, then ask git whether a push can work
rem two questions, both answered by an exit code rather than by
rem parsing a number:
rem   is HEAD already on GitHub  -> nothing to push
rem   is GitHub inside our history -> a fast-forward push is safe
rem ------------------------------------------------------------
echo [5/6] git fetch origin
git fetch origin
if errorlevel 1 (
  echo [FAIL] fetch failed - network, credentials, or proxy.
  echo        Your commit is safe locally; run this script again later.
  popd
  pause
  exit /b 1
)
echo.
echo       ahead/behind - left is GitHub only, right is ours to send:
git rev-list --left-right --count origin/main...HEAD
echo.
rem is HEAD already sitting on GitHub? git answers with exit 0 for yes.
rem Exit 1 therefore means "we have a commit GitHub does not have".
set "NEWCOMMIT=0"
git merge-base --is-ancestor HEAD origin/main
if errorlevel 1 (
  set "NEWCOMMIT=1"
)
if "!NEWCOMMIT!"=="0" (
  echo [STOP] HEAD is already on GitHub, so there is no new commit. The push
  echo        would answer "Everything up-to-date" again. Stage 4 did not
  echo        create a commit - check git log --oneline -3 to see why.
  popd
  pause
  exit /b 1
)
rem is GitHub inside our history? Only then is a plain push accepted.
git merge-base --is-ancestor origin/main HEAD
if errorlevel 1 (
  echo [STOP] GitHub has commits this machine does not have - Lovable pushed
  echo        to main while we worked. A bare push is rejected with
  echo        "fetch first". Run instead:
  echo          Fixed\root-tools\PULL_PUSH.bat
  echo        which merges GitHub's side, keeps our version where both sides
  echo        edited the same file, and then pushes.
  popd
  pause
  exit /b 1
)
echo       GitHub is inside our history - a fast-forward push is safe.

echo.

rem ------------------------------------------------------------
rem [6/6] push, then prove it landed
rem ------------------------------------------------------------
echo [6/6] git push origin main
git push origin main
if errorlevel 1 (
  echo.
  echo [FAIL] push rejected or failed - read the git message above.
  echo        Never use git push --force here: it deletes Lovable's commits.
  popd
  pause
  exit /b 1
)

echo.
echo ================================================================
echo  PUSHED - proof
echo ================================================================
echo  HEAD        :
git rev-parse HEAD
echo  origin/main :
git rev-parse origin/main
echo  ahead/behind, expect 0 0:
git rev-list --left-right --count origin/main...HEAD
echo  latest commits:
git log --oneline -3
echo.
echo Next: open the repository's Actions page and look at the CI run for the
echo new commit. On the last three runs the only failing job was Lint and
echo Type Check, at its "bun run lint" step, which is what this commit fixes.
echo Deploy is gated on CI, so it can only run once CI is green.
echo.
echo Remember: GitHub being current is not the same as Lovable's Preview.
echo Pull or sync the project inside the Lovable editor, reload it, and check
echo the app there.
echo.
popd
pause
endlocal
exit /b 0
