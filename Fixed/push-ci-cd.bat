@echo off

REM Safe CI/CD workflow push script

REM Fixes the broken version that cd'd into a non-existent folder and added a non-existent file
REM 2026-12-09: added fast-forward failure handling. Lovable commits to the same branch,
REM so a bare push is rejected with "fetch first". This script now detects that exact
REM message and tells you exactly what to do (run the PULL_PUSH helper).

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
