@echo off
rem ============================================================
rem  tsc-check.bat - typecheck the ROOT tree from Fixed\root-tools
rem  Keep it at <repo>\Fixed\root-tools\tsc-check.bat
rem
rem  2026-12-17 REWRITE. The old version was identical to the root copy:
rem      cd /d "C:\Users\LENOVO\Downloads\My Projects\My weather pal"
rem      npx tsc --noEmit
rem      pause
rem  Hardcoded path, no check that the cd worked, npx instead of the project's
rem  own TypeScript, and no exit-code check - so it could not fail, and "no
rem  output" read as a pass. A check that cannot fail is not a check.
rem
rem  This resolves the root tree the way its siblings do (ROOT=%HERE%..\..),
rem  runs the root tree's own node_modules\typescript, and prints PASS/FAIL.
rem
rem  For more than a typecheck use VERIFY_ROOT.bat: same tree, eight stages,
rem  including lint, prettier, the PWA harnesses and a negative control.
rem
rem  Exit codes: 0 no type errors, 1 type errors, 2 cannot run.
rem  cmd.exe needs CRLF and ASCII. After editing:
rem    node Fixed\tools\paren_check.mjs Fixed\root-tools\tsc-check.bat
rem ============================================================
setlocal enabledelayedexpansion

set "HERE=%~dp0"

rem Same resolution order as VERIFY_ROOT.bat and the PUSH_*.bat scripts, so a
rem folder rename or a different drive letter does not silently retarget the check.
set "ROOT="
if exist "%HERE%..\..\package.json" set "ROOT=%HERE%..\.."
if not defined ROOT if exist "%HERE%..\package.json" set "ROOT=%HERE%.."

if not defined ROOT (
  echo [ERROR] could not find the root tree from "%HERE%"
  echo         expected package.json two folders up. This script belongs in
  echo         <repo>\Fixed\root-tools - move it back or run the root copy instead.
  pause
  exit /b 2
)

pushd "%ROOT%"
echo ================================================================
echo  TypeScript check - root tree (what Lovable and CI build)
echo  tree : "%CD%"
echo ================================================================

if not exist "node_modules\typescript\bin\tsc" (
  echo.
  echo [ERROR] the root tree has no node_modules\typescript.
  echo         Run             Fixed\root-tools\VERIFY_ROOT.bat
  echo         instead - it borrows Fixed\node_modules through a junction.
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
