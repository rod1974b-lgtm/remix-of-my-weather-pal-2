@echo off
rem ===========================================================================
rem  PUSH_I18N_TEST.bat - commit and push the rewritten i18n tests  2026-12-11
rem
rem  Double-click it, or run from cmd. It does not matter which folder cmd was
rem  opened in: every path below is built from this file's own location, and
rem  the script changes into the repository first. That matters - an earlier
rem  attempt at these commands failed for everyone because they were typed from
rem  C:\Users\LENOVO, which is not the repository.
rem
rem  WHY
rem    A commit landed mid-edit, 3f863ee, and captured this test at an
rem    intermediate state. HEAD still holds root's BROKEN 277-line i18n.test.ts
rem    and a 567-line Fixed copy. The final 594-line file is on disk in both
rem    trees. This also removes scratch left by the verification tools - above
rem    all the copied old test under Fixed, whose name matches vitest's include
rem    pattern, so vitest would collect it and throw.
rem
rem  WHAT IT NEVER DOES
rem    No git add -A. It stages exactly two files. It never deletes a backups
rem    folder and never touches anything in src except that one test file.
rem  Save as CRLF, ASCII only - cmd cannot parse an LF-only batch file.
rem ===========================================================================
setlocal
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
  goto :end
)
if exist "%P%\.git\index.lock" (
  echo [STOP] .git\index.lock exists - an earlier git command did not finish.
  echo        Run:  del ".git\index.lock"   then run this again.
  goto :end
)
if not exist "%T1%" (
  echo [FAIL] missing  %T1%
  goto :end
)
if not exist "%T2%" (
  echo [FAIL] missing  %T2%
  goto :end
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
  goto :end
)
git status --short
echo.
set /p "OK=Commit and push now? Press Enter for yes, Ctrl+C to abort: "

echo === [5/5] commit + push ===
git commit -m "Rewrite i18n tests. The old file threw ReferenceError - namespaces, languages and SUPPORTED_LANG_CODES were never imported or defined - and asserted 6 namespaces this codebase does not have. New suite guards the real 11 namespaces, 14 languages and 1033 keys. Removes scratch tsconfigs and .probe-del."
if errorlevel 1 (
  echo [FAIL] git commit failed. Nothing pushed.
  echo        Inspect local state:  git log --oneline -3
  goto :end
)
git push origin main
if errorlevel 1 (
  echo [FAIL] Committed locally, but the push failed.
  echo        GitHub may hold commits this machine lacks. Run:
  echo          Fixed\root-tools\PULL_PUSH.bat
  goto :end
)

echo.
echo [OK] Pushed. Then check GitHub Actions, workflow CI, job Tests - confirm
echo      it ran on the commit hash printed above, not on 3f863ee.
goto :end

:nofolder
echo [FAIL] Could not change into the repository folder.
goto :end
:end
popd 2>nul
endlocal
pause
