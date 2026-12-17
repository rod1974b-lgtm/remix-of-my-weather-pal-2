@echo off
rem ============================================================
rem  PULL_PUSH.bat - bring GitHub's newer main INTO this machine,
rem  keep OUR version wherever both sides edited the same file,
rem  then push. Written 2026-12-09 after this failure:
rem
rem      ! [rejected]  main -> main (fetch first)
rem      error: failed to push some refs ...
rem      hint: Updates were rejected because the remote contains work
rem      hint: that you do not have locally.
rem
rem  WHY THE OTHER HELPERS COULD NOT FIX IT
rem    Fixed\push-ci-cd.bat and PUSH_TO_GITHUB.sh both run a bare
rem    "git push". A push is only accepted when GitHub's main is
rem    already inside our history. Lovable commits to the same branch,
rem    so it no longer is, and a bare push is rejected every time.
rem    The missing step is: commit our work, fetch, merge, verify, push.
rem
rem  WHAT "KEEP OUR VERSION" MEANS, EXACTLY
rem    Files both sides edited  -> OUR version wins. Lovable's version of
rem                               every one of them is saved first in
rem                               %TEMP%\mwp-pull-report\incoming so
rem                               nothing is lost, only parked.
rem    Files only Lovable edited -> KEPT. Its work is taken normally.
rem    Files only we edited     -> KEPT as it is.
rem    We edited, Lovable deleted -> our version stays.
rem    We deleted, Lovable edited -> our deletion stands, and the edit is
rem                               listed in PULL_RESULT.txt.
rem    This is why the report matters: if something you expected Lovable
rem    to have fixed is missing afterwards, it is in that report.
rem
rem  WHY A MERGE AND NOT A REBASE
rem    A rebase rewrites our own commits. Nothing published here is ever
rem    rewritten in this project; a merge commit records both sides and
rem    can be undone with one command.
rem
rem  SAFETY
rem    1. It refuses to run while .git\index.lock exists, because that
rem       lock makes every later git command fail and only you can delete it.
rem    2. It tags your pre-pull state, so "git reset --hard pre-pull" gets
rem       you back to exactly where you started.
rem    3. It will not push unless the merge completed. Verification is
rem       offered before the push, not after.
rem    4. It never runs git push --force, and never touches your source
rem       files outside git's own merge.
rem
rem  cmd.exe needs CRLF and ASCII. After editing run
rem      node Fixed\tools\paren_check.mjs Fixed\root-tools\PULL_PUSH.bat
rem      node Fixed\tools\audit_bats.mjs
rem
rem  2026-12-17: the header used to name
rem      node Fixed\tools\pull_push_mirror_test.mjs
rem  That file does not exist in this repo. A header instructing you to run a tool
rem  that is not there is its own kind of defect - it reads as "this script has a
rem  test" when nothing tests it - so it is replaced by the two checks that DO
rem  exist and actually cover a .bat edit.
rem ============================================================

setlocal enabledelayedexpansion

set "HERE=%~dp0"
set "ROOT=%HERE%..\.."
set "FIXED=%HERE%..\my-weather-pal-2-main"
set "HELPER=%HERE%resolve-remote-changes.mjs"
set "PREVIEW=%HERE%commit-preview.mjs"
set "VERIFY=%HERE%VERIFY_ROOT.bat"
set "REPORT=%TEMP%\mwp-pull-report"
set "MERGELOG=%TEMP%\mwp-merge.txt"
set "LOCK=%ROOT%\.git\index.lock"
set "STATE=%REPORT%\STATE.txt"

echo ================================================================
echo  PULL, KEEP OUR WORK, THEN PUSH
echo  repo : "%ROOT%"
echo ================================================================
echo.

rem ------------------------------------------------------------
rem [0/7] preflight - node, the helper scripts, and the lock
rem ------------------------------------------------------------
where node >nul 2>&1
if errorlevel 1 (
  echo [FAIL] node is not installed or not on PATH.
  pause
  exit /b 1
)
if not exist "%HELPER%" (
  echo [FAIL] missing helper: "%HELPER%"
  pause
  exit /b 1
)
if not exist "%PREVIEW%" (
  echo [FAIL] missing helper: "%PREVIEW%"
  pause
  exit /b 1
)
if exist "%LOCK%" (
  echo [FAIL] %LOCK% exists.
  echo        Every git command on this folder will fail while it is there.
  echo        Delete it first, in cmd:
  echo            cd /d "%ROOT%"
  echo            del ".git\index.lock"
  echo        then run this script again.
  pause
  exit /b 1
)
if not exist "%ROOT%\.git" (
  echo [FAIL] "%ROOT%" is not a git repository.
  echo        this script must stay inside Fixed\root-tools
  pause
  exit /b 1
)

pushd "%ROOT%"

rem ------------------------------------------------------------
rem [1/7] what is uncommitted right now
rem Uses commit-preview.mjs, which reads git's tree objects and hashes
rem the files itself. It never runs git status, so it never takes the
rem index lock.
rem ------------------------------------------------------------
echo [1/7] Work that is not committed yet
node "%PREVIEW%" . > "%TEMP%\mwp-preview.txt" 2>&1
type "%TEMP%\mwp-preview.txt"
echo.
echo Nothing in this script can push uncommitted work - git only pushes
echo commits. The Dec 8-9 fixes are in your files, not in any commit.
echo.
echo A blind "git add -A" used to sweep in about 196 MB of backup
echo archives. The .gitignore now ignores Fixed\backups-*, the tool
echo zips and the probe scratch files, so add -A is safe here. Verify
echo with: git status --short   (after this script, or any time).
echo.
set "ANS1="
set /p ANS1="Commit all current work as one commit? (y/N): "
if /i not "!ANS1!"=="y" (
  echo.
  echo [STOP] Nothing was committed, so there is nothing new to push.
  echo        The script will still fetch and merge GitHub's side, so a
  echo        later push from another helper can succeed.
  set "COMMITIT=0"
) else (
  set "COMMITIT=1"
)

rem ------------------------------------------------------------
rem [2/7] safety tag - the exact state you can go back to
rem ------------------------------------------------------------
echo.
echo [2/7] Safety tag
git tag pre-pull-2026-12-09 >nul 2>&1
if errorlevel 1 (
  echo   tag pre-pull-2026-12-09 already exists, reusing the existing one
) else (
  echo   tagged current HEAD as pre-pull-2026-12-09
)
echo   to undo everything this script does:  git reset --hard pre-pull-2026-12-09

if "!COMMITIT!"=="1" (
  echo.
  git add -A
  if errorlevel 1 (
    echo [FAIL] git add -A failed. Nothing merged, nothing pushed.
    popd
    pause
    exit /b 1
  )
  git commit -m "Commit Dec 8-9 audit work (root + Fixed trees, lint clean, PWA 4-cache worker, input guards, radar dict)"
  if errorlevel 1 (
    echo [FAIL] git commit failed. Fix the message/quoting and try again.
    popd
    pause
    exit /b 1
  )
  echo   committed.
)

rem ------------------------------------------------------------
rem [3/7] fetch GitHub's real state
rem ------------------------------------------------------------
echo.
echo [3/7] git fetch origin
git fetch origin
if errorlevel 1 (
  echo [FAIL] fetch failed - network, credentials, or proxy.
  echo        Nothing merged, nothing pushed. Your commits are safe.
  popd
  pause
  exit /b 1
)

rem ------------------------------------------------------------
rem [4/7] what GitHub has that we do not, and what will conflict
rem ------------------------------------------------------------
echo.
echo [4/7] Preview the incoming changes
rem Delete last run's report FIRST. The helper writes STATE.txt, but a run that
rem crashes before writing it would leave the PREVIOUS run's STATE.txt in place,
rem and this script would branch on a stale behind= for a repo that is now behind=0.
rem That is exactly what happened on 2026-12-09: behind was reported as 2, git
rem answered "Already up to date" (a success), and the MERGE_HEAD check below
rem printed "[FAIL] the merge did not start" for a repo that had nothing to merge.
if exist "%REPORT%" rmdir /s /q "%REPORT%"
node "%HELPER%" prepare "." "%REPORT%" > "%TEMP%\mwp-prepare.txt" 2>&1
set "RC=!errorlevel!"
type "%TEMP%\mwp-prepare.txt"
if not "!RC!"=="0" (
  echo [FAIL] the preview could not run. Stop here rather than guess.
  popd
  pause
  exit /b 1
)

set "BEHIND=0"
set "CONFLICTS=0"
if exist "%STATE%" (
  for /f "tokens=1,2 delims==" %%a in ('type "%STATE%"') do (
    if /i "%%a"=="behind"     set "BEHIND=%%b"
    if /i "%%a"=="conflicts"  set "CONFLICTS=%%b"
  )
)
echo.
echo   GitHub commits we do not have : !BEHIND!
echo   Files both sides edited       : !CONFLICTS!
echo   Lovable's side of those files : "%REPORT%\incoming"
if not exist "%STATE%" (
  echo [FAIL] no merge base between HEAD and origin/main - do not auto-merge.
  echo        Inspect by hand:  git log --oneline origin/main
  popd
  pause
  exit /b 1
)

rem ------------------------------------------------------------
rem [5/7] merge, resolve to our side, record what was overridden
rem ------------------------------------------------------------
if "!BEHIND!"=="0" (
  echo.
  echo [5/7] Nothing to merge - GitHub is already inside our history.
) else (
  echo.
  echo [5/7] git merge --no-commit -X ours origin/main
  git merge --no-commit -X ours origin/main > "%MERGELOG%" 2>&1
  type "%MERGELOG%"
  if not exist ".git\MERGE_HEAD" (
    echo.
    echo [FAIL] the merge did not start. Look at the output above.
    echo        Most often: uncommitted changes are still in the way.
    echo        Your commits and files are untouched.
    popd
    pause
    exit /b 1
  )
  echo.
  echo   resolving conflicts in favour of our version
  node "%HELPER%" resolve "."
  set "RC=!errorlevel!"
  if not "!RC!"=="0" (
    echo.
    echo [FAIL] conflicts remain that this script could not settle.
    echo        It will NOT push a half-merged tree.
    echo        Fix them, or abandon with:  git merge --abort
    popd
    pause
    exit /b 1
  )
  git commit -m "Merge origin/main (Lovable's commits), keeping our versions - see CONFLICTS_PREVIEW.txt"
  if errorlevel 1 (
    echo [FAIL] the merge commit failed. git status will show why.
    popd
    pause
    exit /b 1
  )
  echo   merged.
  echo.
  node "%HELPER%" report "." "%REPORT%"
)

rem ------------------------------------------------------------
rem [6/7] verify the tree Lovable builds, before pushing it
rem ------------------------------------------------------------
echo.
set "ANS2="
set /p ANS2="Run VERIFY_ROOT.bat before pushing? (Y/n): "
if /i "!ANS2!"=="n" (
  echo   skipped - pushing unverified code
) else (
  if exist "%VERIFY%" (
    call "%VERIFY%"
    set "RC=!errorlevel!"
    if not "!RC!"=="0" (
      echo.
      echo [STOP] root verification reported failures, so this script will not push.
      echo        The merged tree is committed locally. Fix the failures, then run
      echo        this script again - it will find nothing left to merge and just push.
      popd
      pause
      exit /b 1
    )
  ) else (
    echo   [SKIP] "%VERIFY%" not found - pushing unverified code
  )
)

rem ------------------------------------------------------------
rem [7/7] push
rem ------------------------------------------------------------
echo.
echo [7/7] git push origin main
git push origin main
if errorlevel 1 (
  echo.
  echo [FAIL] push rejected or failed. Read the git message above.
  echo        If it still says "fetch first", GitHub moved again in the
  echo        meantime - run this script once more.
  echo        Never use git push --force here: it would delete Lovable's commits.
  popd
  pause
  exit /b 1
)

echo.
echo ================================================================
echo  PUSHED
echo ================================================================
git log --oneline -5
echo.
echo 1. GitHub now has both sides. Confirm with:
echo        git status -sb        (expect "main...origin/main")
echo 2. Lovable's Preview is NOT the same as GitHub. Open the Lovable
echo    project and pull/sync it from this repository, then look at the
echo    app. A green push alone does not change what you see there.
echo 3. If a fix you expected is missing, it was overridden by our newer
echo    version. It is saved verbatim in:
echo        "%REPORT%\incoming"
echo    and listed in "%REPORT%\PULL_RESULT.txt".
echo 4. To go back to before this script ran:
echo        git reset --hard pre-pull-2026-12-09
echo.
popd
pause
endlocal
exit /b 0
