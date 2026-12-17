@echo off
rem ============================================================
rem  tsc-check.bat - typecheck the FIXED private working copy
rem  Keep it at <repo>\Fixed\my-weather-pal-2-main\tsc-check.bat
rem
rem  2026-12-17 REWRITE. The old version was:
rem      cd /d "C:\Users\LENOVO\Downloads\My Projects\My weather pal\Fixed\my-weather-pal-2-main"
rem      npx tsc --noEmit
rem      pause
rem  It hardcoded an absolute path, never checked that the cd worked, used npx
rem  (which can pull a different TypeScript than the project's), and checked no
rem  exit code - so silence plus "Press any key" looked the same with 0 errors as
rem  with 1,900. This version resolves its own tree, calls the tree's own
rem  node_modules\typescript, and prints PASS or FAIL with the exit code.
rem
rem  Exit codes: 0 no type errors, 1 type errors, 2 cannot run.
rem  For the ROOT tree - the one Lovable and CI build - use
rem      Fixed\root-tools\VERIFY_ROOT.bat
rem  instead. This one only proves the private copy compiles.
rem
rem  cmd.exe needs CRLF and ASCII. After editing:
rem    node Fixed\tools\paren_check.mjs Fixed\my-weather-pal-2-main\tsc-check.bat
rem ============================================================
setlocal enabledelayedexpansion

set "HERE=%~dp0"

set "TREE="
if exist "%HERE%package.json" set "TREE=%HERE%"
if not defined TREE if exist "%HERE%..\package.json" set "TREE=%HERE%.."

if not defined TREE (
  echo [ERROR] no package.json next to this script or in its parent folder.
  echo         this script must stay inside the project folder: "%HERE%"
  pause
  exit /b 2
)

pushd "%TREE%"
echo ================================================================
echo  TypeScript check - Fixed working copy
echo  tree : "%CD%"
echo ================================================================

if not exist "node_modules\typescript\bin\tsc" (
  echo.
  echo [ERROR] node_modules\typescript is not installed in this tree.
  echo         Run the install first - bun install.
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
