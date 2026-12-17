@echo off
rem ===========================================================================
rem  My Weather Pal - Quick Pre-Deploy (Essential Checks Only)
rem  Keep it at <repo>\Fixed\my-weather-pal-2-main\predeploy-simple.bat
rem
rem  Runs: install -> typecheck -> lint -> test -> build
rem  Use for quick verification during development.
rem
rem  2026-12-17 FIX - this script used to report success after a failed check.
rem  The subroutine ended every failure with `exit /b 1`, but inside a CALL that
rem  only returns from the subroutine. The five call :run lines checked nothing,
rem  so a failing stage returned errorlevel 1 and execution carried on to the
rem  bottom, printing
rem      ALL ESSENTIAL CHECKS PASSED [OK]
rem      Ready to deploy.
rem  and exiting 0. Proven 2026-12-17 under Fixed\tools\sim_bat.mjs with a stage
rem  wired to a script that exits 1: the run printed
rem      [X] FAILED: ESLint + Prettier
rem  then immediately printed "ALL ESSENTIAL CHECKS PASSED" and exited 0. A
rem  pre-deploy gate that green-lights a failure is worse than no gate.
rem  Each stage is now followed by `if errorlevel 1 goto :fail`, which is what
rem  the longer predeploy.bat already did correctly.
rem
rem  npm vs bun: this script uses npm while CI and bun.lock use bun, so it can
rem  install a different dependency tree than the one CI tests. Left as-is on
rem  purpose - switching package managers re-resolves every dependency and that
rem  is your call, not a bug fix. See TOOLS_GUIDE_2026-12-17.md.
rem
rem  cmd.exe needs CRLF and ASCII. After editing:
rem    node Fixed\tools\paren_check.mjs Fixed\my-weather-pal-2-main\predeploy-simple.bat
rem  (note: :: comment lines are legal cmd comments but paren_check and audit_bats
rem   only treat rem lines as comments, so this file uses rem in its header.)
rem ===========================================================================

setlocal enabledelayedexpansion

for /f %%a in ('echo prompt $E ^| cmd') do set "ESC=%%a"
set "GREEN=%ESC%[92m"
set "RED=%ESC%[91m"
set "YELLOW=%ESC%[93m"
set "CYAN=%ESC%[96m"
set "RESET=%ESC%[0m"
set "BOLD=%ESC%[1m"

call :printHeader "Quick Pre-Deploy Check"
echo.

if not exist "package.json" (
    echo %RED%  [X] Run from project root ^(package.json not found^)%RESET%
    exit /b 1
)

rem Every stage must be followed by its own errorlevel check. `exit /b 1` inside
rem :run only returns from the subroutine; it does NOT stop this script. Without
rem the checks below, a failed stage fell through to the "ALL PASSED" banner.
rem Written as multi-line blocks, not `if errorlevel 1 goto :fail`, on purpose:
rem Fixed\tools\sim_bat.mjs cannot execute the single-line form - it lists it as an
rem UNHANDLED construct and skips it, which is how a guard becomes a false green.
rem In block form the simulator can prove the stop actually fires.
call :run "npm ci --legacy-peer-deps" "Install dependencies"
if errorlevel 1 (
  goto :fail
)
call :run "npx tsc --noEmit" "TypeScript type-check"
if errorlevel 1 (
  goto :fail
)
call :run "npm run lint" "ESLint + Prettier"
if errorlevel 1 (
  goto :fail
)
call :run "npm run test:run" "Unit tests"
if errorlevel 1 (
  goto :fail
)
call :run "npm run build" "Production build"
if errorlevel 1 (
  goto :fail
)

echo.
call :printHeader "ALL ESSENTIAL CHECKS PASSED [OK]"
echo %GREEN%%BOLD%Ready to deploy.%RESET%
exit /b 0

rem The failure path. Prints what stopped the run and exits 1, so a caller or a
rem CI step reading the exit code gets the same answer the screen gives.
:fail
echo.
call :printHeader "PRE-DEPLOY STOPPED [X]"
echo %RED%%BOLD%A check above failed. Nothing here says the build is ready.%RESET%
echo Fix it, then run this script again.
exit /b 1

:run
echo %CYAN%  > %~1%RESET%
%~1
if errorlevel 1 (
    echo %RED%  [X] FAILED: %~2%RESET%
    exit /b 1
)
echo %GREEN%  [OK] %~2%RESET%
goto :eof

:printHeader
echo %CYAN%%BOLD%========================================%RESET%
echo %CYAN%%BOLD% %~1 %RESET%
echo %CYAN%%BOLD%========================================%RESET%
goto :eof