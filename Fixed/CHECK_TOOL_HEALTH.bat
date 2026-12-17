@echo off
rem ============================================================
rem  CHECK_TOOL_HEALTH.bat - prove the toolchain itself is sound
rem  Keep it at <repo>\Fixed\CHECK_TOOL_HEALTH.bat
rem
rem  2026-12-17. Written for one reason: every defect found in this
rem  round was a TOOL that looked fine until someone ran it. A broken
rem  harness is worse than no harness - it reports "no problem found"
rem  instead of "this check is dead". This script is the cheapest way
rem  to find out whether any green you are about to trust is real.
rem
rem  It runs six checks, in increasing order of depth:
rem    1. check-tools.mjs       - every tool script PARSES (67 files)
rem    2. paren_check.mjs       - every .bat is readable by cmd.exe
rem    3. paren_check --selftest - the detector provably detects (14/0)
rem    4. audit_bats.mjs        - structural audit of all 19 .bat tools
rem    5. sim_bat_selftest.mjs  - the cmd simulator provably simulates (22/0)
rem    6. deploy_gate_test.mjs  - the deploy.yml CI gate provably blocks (10/0)
rem
rem  Any failure STOPS the run. A failed tool-health check means every
rem  other green today is unproven - fix that first.
rem
rem  Runtime: roughly 30 seconds. Needs node on PATH. Nothing writes
rem  into the repo; scratch goes to %TEMP%.
rem
rem  cmd.exe needs CRLF and ASCII. After editing:
rem    node Fixed\tools\paren_check.mjs Fixed\CHECK_TOOL_HEALTH.bat
rem ============================================================
setlocal enabledelayedexpansion

set "HERE=%~dp0"
set "TOOLS=%HERE%tools"
set "FAIL=0"

if not exist "%TOOLS%\check-tools.mjs" (
  echo [ERROR] Fixed\tools not found next to this script.
  echo         This file belongs at ^<repo^>\Fixed\CHECK_TOOL_HEALTH.bat
  pause
  exit /b 2
)

echo ================================================================
echo  TOOL HEALTH - 6 checks. A failure here un-trusts every green.
echo ================================================================
echo.

echo [1/6] node --check on every tool script
node "%TOOLS%\check-tools.mjs"
if errorlevel 1 (
  echo [FAIL] a tool script does not parse. Fix it before anything else.
  set "FAIL=1"
  goto :summary
)
echo.

echo [2/6] paren_check - cmd.exe can read every .bat
node "%TOOLS%\paren_check.mjs"
if errorlevel 1 (
  echo [FAIL] a .bat has lines cmd.exe cannot read. Run: node Fixed\tools\paren_check.mjs --fix
  set "FAIL=1"
  goto :summary
)
echo.

echo [3/6] paren_check selftest - the detector provably detects
node "%TOOLS%\paren_check.mjs" --selftest
if errorlevel 1 (
  echo [FAIL] the paren detector failed its own selftest.
  set "FAIL=1"
  goto :summary
)
echo.

echo [4/6] audit_bats - structural audit of all .bat tools
node "%TOOLS%\audit_bats.mjs"
if errorlevel 1 (
  echo [FAIL] a .bat has a structural problem, or an expected tool is missing.
  set "FAIL=1"
  goto :summary
)
echo.

echo [5/6] sim_bat selftest - the simulator provably simulates
node "%TOOLS%\sim_bat_selftest.mjs"
if errorlevel 1 (
  echo [FAIL] the cmd simulator failed its own selftest - do not trust sim results.
  set "FAIL=1"
  goto :summary
)
echo.

echo [6/6] deploy_gate_test - the CI gate provably blocks
node "%TOOLS%\deploy_gate_test.mjs"
if errorlevel 1 (
  echo [FAIL] the deploy.yml gate failed its negative controls - CI can deploy broken code.
  set "FAIL=1"
  goto :summary
)

:summary
echo.
echo ================================================================
if "%FAIL%"=="0" (
  echo  [PASS] ALL 6 TOOL-HEALTH CHECKS PASSED.
  echo  The toolchain is trustworthy. Any green you get today is real.
  endlocal
  exit /b 0
) else (
  echo  [FAIL] %FAIL% OR MORE CHECKS FAILED - see above.
  echo  Fix the named tool first. Other results today are unproven.
  endlocal
  exit /b 1
)
