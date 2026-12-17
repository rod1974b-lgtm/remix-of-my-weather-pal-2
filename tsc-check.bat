@echo off
rem ============================================================
rem  tsc-check.bat - typecheck the ROOT tree (the tree Lovable builds)
rem  Keep it at <repo>\tsc-check.bat
rem
rem  2026-12-17 REWRITE. The old version was three lines:
rem      cd /d "C:\Users\LENOVO\Downloads\My Projects\My weather pal"
rem      npx tsc --noEmit
rem      pause
rem  Four problems, and together they made it worthless:
rem    1. Hardcoded absolute path. Move or rename the folder, a different drive
rem       letter, or a fresh clone elsewhere and the cd fails - then npx runs in
rem       whatever directory cmd happened to be in and typechecks nothing.
rem    2. The cd failure was never checked, so the script carried on.
rem    3. npx resolves "tsc" from npm if it is not installed locally, which can
rem       fetch a DIFFERENT TypeScript than the project's. It also masks a missing
rem       install. This calls the project's own node_modules\typescript instead,
rem       and says so when there is none.
rem    4. No errorlevel check and no RESULT line. Its normal output is silence
rem       followed by "Press any key", which looks identical whether the tree has
rem       0 errors or 1,900 - the exact failure mode that let the corrupted i18n
rem       files (1,921 TS1002 errors, tmp_apply_prettier.py) sit unnoticed.
rem
rem  Exit codes: 0 no type errors, 1 type errors, 2 cannot run.
rem  cmd.exe needs CRLF and ASCII. After editing:
rem    node Fixed\tools\paren_check.mjs tsc-check.bat
rem ============================================================
setlocal enabledelayedexpansion

set "HERE=%~dp0"

rem Resolve the tree from this file's own location instead of a remembered path.
set "TREE="
if exist "%HERE%package.json" set "TREE=%HERE%"
if not defined TREE if exist "%HERE%..\package.json" set "TREE=%HERE%.."
if not defined TREE if exist "%HERE%..\..\package.json" set "TREE=%HERE%..\.."

if not defined TREE (
  echo [ERROR] no package.json next to this script or in its two parent folders.
  echo         this script must stay in the folder it belongs to: "%HERE%"
  pause
  exit /b 2
)

pushd "%TREE%"
echo ================================================================
echo  TypeScript check - root tree
echo  tree : "%CD%"
echo ================================================================

if not exist "node_modules\typescript\bin\tsc" (
  echo.
  echo [ERROR] node_modules\typescript is not installed in this tree.
  echo         Run the install first - bun install - or use
  echo             Fixed\root-tools\VERIFY_ROOT.bat
  echo         which borrows Fixed\node_modules through a junction.
  popd
  pause
  exit /b 2
)

echo.
node "node_modules\typescript\bin\tsc" --noEmit -p tsconfig.json
set "TSC_RC=!errorlevel!"
echo.
if "!TSC_RC!"=="0" (
  echo [PASS] tsc --noEmit - no type errors.
) else (
  echo [FAIL] tsc --noEmit exited with code !TSC_RC!.
  echo        Read the messages above; they name the file and line.
)
popd
pause
if "!TSC_RC!"=="0" exit /b 0
exit /b 1
