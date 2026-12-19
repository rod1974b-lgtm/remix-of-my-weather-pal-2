@echo off

REM Safe CI/CD workflow push script

REM Fixes the broken version that cd'd into a non-existent folder and added a non-existent file
REM 2026-12-09: added fast-forward failure handling. Lovable commits to the same branch,
REM so a bare push is rejected with "fetch first". This script now detects that exact
REM message and tells you exactly what to do (run the PULL_PUSH helper).

REM CLAUDE-REFUSAL: This script is DEAD and MUST NOT RUN.
REM   - It runs `git status` (line 26) which creates .git/index.lock on this mount.
REM     The sandbox CANNOT delete that lock - only the user can (del .git\index.lock).
REM     Every run leaves the user's own git commands broken.
REM   - It does a bare `git push origin main` (line 66). Lovable commits to the same
REM     branch, so the remote is never inside our history and the push is ALWAYS
REM     rejected with "fetch first".
REM   - It explicitly tells you to run PULL_PUSH.bat instead (lines 92-104), then
REM     ignores its own advice and tries the bare push anyway.
REM
REM USE INSTEAD: Fixed\root-tools\PULL_PUSH.bat
REM   1. Commits your current work (if any)
REM   2. Fetches GitHub's real state
REM   3. Merges with -X ours (our version wins on conflicts)
REM   4. Runs VERIFY_ROOT.bat (proves the tree Lovable builds is clean)
REM   5. Pushes
REM
REM If you really, really want to run this anyway, set FORCE_PUSH_CI_CD=1
REM before calling it. You will still need to delete .git\index.lock afterwards.

if not defined FORCE_PUSH_CI_CD (
  echo ================================================================
  echo  REFUSAL: push-ci-cd.bat is disabled
  echo ================================================================
  echo This script runs 'git status' which leaves an unrecoverable index.lock
  echo and does a bare push that Lovable's same-branch commits reject.
  echo.
  echo Use: Fixed\root-tools\PULL_PUSH.bat
  echo ^(or set FORCE_PUSH_CI_CD=1 and accept the lock cleanup yourself^)
  echo ================================================================
  pause
  exit /b 1
)

setlocal

cd /d "C:\Users\LENOVO\Downloads\My Projects\My weather pal"



echo ================================================

echo  CI/CD Workflow Push Helper

echo ==================================================

echo.

echo Current branch and status:

git status -sb

echo.

echo Commits that would be pushed:

git log --oneline origin/main..HEAD

echo.




echo This script pushes any local commits to origin/main.

echo It does NOT add or modify any files - use git add/commit manually first.

echo.




set /p confirm="Proceed with push to origin/main? (y/N): "

if /i not "%confirm%"=="y" (

    echo Aborted.

    pause

    exit /b 1

)




echo Pushing to origin/main...

REM cmd.exe has no tee; write to file, then type it to screen
git push origin main 2>&1 > "%TEMP%\mwp-push.log"
type "%TEMP%\mwp-push.log"
set "RC=%errorlevel%"

if %RC% neq 0 (

    echo.

    echo ================================================================

    echo  PUSH REJECTED

    echo ================================================================

    type "%TEMP%\mwp-push.log"

    echo.

    REM Detect the exact Lovable-on-same-branch rejection
    findstr /i /c:"fetch first" "%TEMP%\mwp-push.log" >nul
    if not errorlevel 1 (
      echo GitHub has commits this machine does not have ^(Lovable pushed to main^).
      echo A bare push cannot work - the remote is not inside our history.
      echo.
      echo The fix is to bring those commits in, keep OUR version where both sides
      echo edited the same file, and then push. Run this instead:
      echo.
      echo     cd /d "C:\Users\LENOVO\Downloads\My Projects\My weather pal"
      echo     Fixed\root-tools\PULL_PUSH.bat
      echo.
      echo PULL_PUSH.bat will:
      echo   1. Commit your current work ^(if any^)
      echo   2. Fetch GitHub's real state
      echo   3. Merge with -X ours  ^(our version wins on conflicts^)
      echo   4. Run VERIFY_ROOT.bat  ^(proves the tree Lovable builds is clean^)
      echo   5. Push
      echo.
      echo If you already committed and just want the merge+push, run PULL_PUSH.bat
      echo directly - it detects what's already done.
    ) else (
      echo Network, credentials, or proxy problem. The commits are still local.
    )

    echo ================================================================

    pause

    exit /b 1

)




echo.

echo Done. The CI/CD workflow (if any) will run on GitHub.

pause

endlocal
