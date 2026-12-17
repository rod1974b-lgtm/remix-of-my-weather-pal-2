@echo off
rem ===========================================================================
rem  PUSH_I18N_TEST.bat - RETIRED 2026-12-17. It refuses to run.
rem
rem  WHY IT IS RETIRED (checked against HEAD, read-only git)
rem    The job this script was written for is already done and committed.
rem      - Its two target files, src\lib\i18n.test.ts and the Fixed copy, are BOTH
rem        tracked at HEAD and identical at 644 lines. There is nothing left to stage.
rem      - The scratch files it deletes (AUDIT_tsconfig*.json, tsconfig.testcheck2.json,
rem        __OLD_i18n_audit.test.ts) are gone from disk, and the two it "git rm"s
rem        (Fixed\.probe-del, verification\tsconfig.testcheck.json) are not tracked.
rem    So the script now has one visible effect left: stage 2's
rem        git checkout -- "Fixed\backups-2026-12-06"
rem    which overwrites your working copies of 27 tracked backup files with HEAD's
rem    versions. That is the only thing it can still do, and it is not something
rem    worth doing. It would then find nothing staged, fail the commit, and - see
rem    below - exit 0 as if it had succeeded.
rem
rem  WHAT IT ALSO GETS CREDIT FOR
rem    Its commit message says "11 namespaces, 14 languages and 1033 keys". i18n is
rem    1,136 keys per language now. The message is history and cannot be edited
rem    without rewriting the commit, so it is left alone - but do not quote 1033 as
rem    a current number.
rem
rem  THE BUG THAT KILLED IT, AND WHY THE EXIT CODES ARE NOW HONEST
rem    Every failure jumped to :end, which paused and fell off the end of the file
rem    - exit 0. "Nothing committed" and "pushed successfully" were the same number.
rem    Verified under Fixed\tools\sim_bat.mjs: it printed
rem      [FAIL] git add failed. Nothing committed.
rem    and still exited 0. A refusal must be distinguishable from a success, so
rem    failures now exit 1.
rem
rem  If you genuinely need to run the old body, pass the exact phrase
rem      PUSH_I18N_TEST.bat RUN-ANYWAY
rem  after reading everything above. Otherwise it stops here.
rem
rem  cmd.exe needs CRLF and ASCII. After editing:
rem    node Fixed\tools\paren_check.mjs Fixed\PUSH_I18N_TEST.bat
rem ===========================================================================
setlocal
rem Block form on purpose. sim_bat.mjs cannot execute the single-line
rem "if cond goto :label" shape - it lists it as an UNHANDLED construct and skips it,
rem so a one-line guard cannot be proven to fire. Written as a block, the guard's
rem PASS branch is testable. Fixed 2026-12-17 after a proof run showed
rem   [sim] UNHANDLED constructs: goto :legacy
rem meaning the escape hatch was unreachable under simulation.
if /i "%~1"=="RUN-ANYWAY" (
  goto :legacy
)
echo ================================================================
echo  PUSH_I18N_TEST.bat is RETIRED - nothing left for it to do.
echo ================================================================
echo.
echo   The i18n test rewrite it was written to push is already committed:
echo   both copies are tracked at HEAD and identical.
echo   Running it now would only overwrite 27 tracked files under
echo   Fixed\backups-2026-12-06 with HEAD's versions, then find nothing to commit.
echo.
echo   Use instead:
echo     Fixed\root-tools\PUSH_CI_PRETTIER_FIX.bat   (the current round)
echo     Fixed\root-tools\PULL_PUSH.bat              (if GitHub is ahead)
echo     Fixed\root-tools\VERIFY_ROOT.bat            (verify before pushing)
echo.
echo   Read the header of this file, then run with RUN-ANYWAY if you disagree.
pause
endlocal
exit /b 2

:legacy
set "P=%~dp0.."
pushd "%P%" || goto :nofolder
set "T1=%P%\src\lib\i18n.test.ts"
set "T2=%P%\Fixed\my-weather-pal-2-main\src\lib\i18n.test.ts"

rem Guards are written as multi-line blocks on purpose: the project cmd simulator
rem (Fixed\tools\sim_bat.mjs) cannot execute the single-line "if cond goto :label"
rem form, so block form is the only way these stops can be proven to fire.
if not exist "%P%\.git\HEAD" (
  echo [FAIL] No .git folder at %P%
  echo        This file must live in the repository Fixed folder.
  goto :bail
)
if exist "%P%\.git\index.lock" (
  echo [STOP] .git\index.lock exists - an earlier git command did not finish.
  echo        Run:  del ".git\index.lock"   then run this again.
  goto :bail
)
if not exist "%T1%" (
  echo [FAIL] missing  %T1%
  goto :bail
)
if not exist "%T2%" (
  echo [FAIL] missing  %T2%
  goto :bail
)

echo === repository ===
echo   folder  %P%
for /f "delims=" %%h in ('git rev-parse --short HEAD') do echo   HEAD    %%h
echo.

echo === [1/5] scratch files that must NOT be committed ===
if exist "%P%\AUDIT_tsconfig.json" (
  del /q "%P%\AUDIT_tsconfig.json"
  echo   deleted  AUDIT_tsconfig.json
) else (
  echo   absent   AUDIT_tsconfig.json
)
if exist "%P%\AUDIT_tsconfig2.json" (
  del /q "%P%\AUDIT_tsconfig2.json"
  echo   deleted  AUDIT_tsconfig2.json
) else (
  echo   absent   AUDIT_tsconfig2.json
)
if exist "%P%\Fixed\my-weather-pal-2-main\AUDIT_old.json" (
  del /q "%P%\Fixed\my-weather-pal-2-main\AUDIT_old.json"
  echo   deleted  AUDIT_old.json
) else (
  echo   absent   AUDIT_old.json
)
if exist "%P%\Fixed\my-weather-pal-2-main\AUDIT_single.json" (
  del /q "%P%\Fixed\my-weather-pal-2-main\AUDIT_single.json"
  echo   deleted  AUDIT_single.json
) else (
  echo   absent   AUDIT_single.json
)
if exist "%P%\Fixed\my-weather-pal-2-main\AUDIT_tc.json" (
  del /q "%P%\Fixed\my-weather-pal-2-main\AUDIT_tc.json"
  echo   deleted  AUDIT_tc.json
) else (
  echo   absent   AUDIT_tc.json
)
if exist "%P%\Fixed\my-weather-pal-2-main\tsconfig.testcheck2.json" (
  del /q "%P%\Fixed\my-weather-pal-2-main\tsconfig.testcheck2.json"
  echo   deleted  tsconfig.testcheck2.json
) else (
  echo   absent   tsconfig.testcheck2.json
)
if exist "%P%\Fixed\my-weather-pal-2-main\src\lib\__OLD_i18n_audit.test.ts" (
  del /q "%P%\Fixed\my-weather-pal-2-main\src\lib\__OLD_i18n_audit.test.ts"
  echo   deleted  THE LANDMINE - copied old test, vitest would have run it
) else (
  echo   absent   copied old test - already gone
)
echo.
echo   Two scratch files are TRACKED, so they need git rm, not del:
git rm -f --ignore-unmatch "Fixed\.probe-del" "Fixed\my-weather-pal-2-main\tsconfig.testcheck.json"
echo.

echo === [2/5] discard line-ending-only noise in old backups ===
git checkout -- "Fixed\backups-2026-12-06"
echo   done
echo.

echo === [3/5] the two files about to be committed ===
echo   %T1%
echo   %T2%
rem Identity of these two was verified outside this script, 2026-12-11: both
rem 594 lines, sha256 prefix 2fba7e5327c3cd40 after stripping CR. An in-script
rem comparison was tried and removed - it printed IDENTICAL for a deliberately
rem different pair, so a guard that cannot be proven to fail is worse than none.
rem If you edited either file since, diff them yourself before agreeing below.
git rev-parse --short HEAD
echo.
echo === [4/5] stage exactly two files ===
git add "%T1%" "%T2%"
if errorlevel 1 (
  echo [FAIL] git add failed. Nothing committed.
  goto :bail
)
git status --short
echo.
set /p "OK=Commit and push now? Press Enter for yes, Ctrl+C to abort: "

echo === [5/5] commit + push ===
git commit -m "Rewrite i18n tests. The old file threw ReferenceError - namespaces, languages and SUPPORTED_LANG_CODES were never imported or defined - and asserted 6 namespaces this codebase does not have. New suite guards the real 11 namespaces, 14 languages and 1033 keys. Removes scratch tsconfigs and .probe-del."
if errorlevel 1 (
  echo [FAIL] git commit failed. Nothing pushed.
  echo        Inspect local state:  git log --oneline -3
  goto :bail
)
git push origin main
if errorlevel 1 (
  echo [FAIL] Committed locally, but the push failed.
  echo        GitHub may hold commits this machine lacks. Run:
  echo          Fixed\root-tools\PULL_PUSH.bat
  goto :bail
)

echo.
echo [OK] Pushed. Then check GitHub Actions, workflow CI, job Tests - confirm
echo      it ran on the commit hash printed above, not on 3f863ee.
popd 2>nul
endlocal
pause
exit /b 0

:nofolder
echo [FAIL] Could not change into the repository folder.
goto :bail

rem Failure path. Used to be :end, which paused and fell off the end of the file
rem - exit 0 - so a refusal to commit looked exactly like a successful push.
rem Verified under Fixed\tools\sim_bat.mjs on 2026-12-17. Failures now exit 1.
:bail
popd 2>nul
echo.
echo [STOPPED] Nothing was committed and nothing was pushed. Exit code 1.
endlocal
pause
exit /b 1
