@echo off
rem ============================================================
rem  My Weather Pal - FULL VERIFICATION SUITE
rem  Target tree: Fixed\my-weather-pal-2-main
rem
rem  Double-click it, or run it from cmd. Every path resolves to
rem  this script's own folder, so the current directory does not
rem  matter.
rem
rem  Stages
rem    1 node present
rem    2 SELF-TEST of the scanner  (canary: pure logic, no deps)
rem    3 COMPILE src to runnable .mjs   selfcheck\build.mjs
rem    4 STATIC i18n scan              selfcheck\scan.test.mjs
rem    5 SECURITY validators plus CSP  security\storage-security.check.mjs
rem    6 TYPE-CHECK the app            tsc --noEmit -p tsconfig.json
rem    7 RENDER plus axe suite         vitest run
rem    8 LINT report (advisory only)   eslint src --quiet
rem    9 BUILD                         vite build
rem
rem  Each stage prints PASS / FAIL / SKIP and appends a line to
rem  verification\selfcheck\.last-run.log
rem
rem  Exit code is 1 if any hard stage failed. Lint stays advisory, but the
rem  reason it used to give is no longer true. Until 2026-12-09 this header said
rem  "this tree carries thousands of pre-existing eslint problems, so a lint pass
rem  is not achievable" - that was left over from before the cleanup and it trained
rem  everyone to ignore stage 8. Measured 2026-12-17: eslint src is 0 errors.
rem  Stage 8 is advisory now only because it reports src, not the whole tree, and
rem  CI lints "." - see root eslint.config.js and .prettierignore. A stage-8 PASS
rem  is real signal, not noise.
rem
rem  KEEPING THIS FILE SAFE TO RUN
rem    cmd.exe needs CRLF line endings. Saved as LF-only the body
rem    gets chopped into fragments and you see errors like
rem      'IFICATION' is not recognized as an internal or external command
rem    Save this file with CRLF endings, ASCII only. Stage output
rem    goes through temp files, so no codepage switch is needed.
rem ============================================================

setlocal enabledelayedexpansion

set "HERE=%~dp0"
set "PROJECT=%HERE%"
set "SRC=%PROJECT%src"
set "OUT=%PROJECT%verification\out"
set "SELFCHECK=%PROJECT%verification\selfcheck"
set "LOGFILE=%SELFCHECK%\.last-run.log"
set "TSCLOG=%TEMP%\mwp-tsc.txt"
set "ESLINTLOG=%TEMP%\mwp-eslint.txt"
set "BUILDLOG=%TEMP%\mwp-build.txt"
set "FAIL=0"

if not exist "%PROJECT%package.json" (
  echo [ERROR] No package.json at "%PROJECT%"
  echo         This .bat has to stay inside Fixed\my-weather-pal-2-main
  pause
  exit /b 1
)

cd /d "%PROJECT%"

rem --- find node -------------------------------------------------
where node >nul 2>&1
if errorlevel 1 (
  echo [FAIL] node not found on PATH. Install Node.js first.
  pause
  exit /b 1
)
for /f "tokens=*" %%v in ('node --version 2^>nul') do set "NODE_VER=%%v"

> "%LOGFILE%" echo My Weather Pal verification - %date% %time% - node %NODE_VER%
echo My Weather Pal verification suite - node %NODE_VER%
echo Project: %PROJECT%

rem ============================================================
rem [1/9] scanner self-test
rem Canary stage. If the scanner is wrong no later number means
rem anything, so a failure here stops the run.
rem ============================================================
echo.
echo [1/9] Scanner self-test - pure logic, no deps
node "%SELFCHECK%\selftest.mjs" > "%TEMP%\mwp-selftest.txt" 2>&1
set "RC=!errorlevel!"
type "%TEMP%\mwp-selftest.txt"
if not "!RC!"=="0" (
  echo [FAIL] selftest - scanner cannot be trusted. Stopping.
  >> "%LOGFILE%" echo FAIL  selftest
  set "FAIL=1"
  goto :report
)
echo [PASS] selftest
>> "%LOGFILE%" echo PASS  selftest

rem ============================================================
rem [2/9] compile src to runnable modules
rem ============================================================
echo.
echo [2/9] Compiling src to runnable .mjs using the project's own tsc
node "%SELFCHECK%\build.mjs" > "%TEMP%\mwp-compile.txt" 2>&1
set "RC=!errorlevel!"
type "%TEMP%\mwp-compile.txt"
if not "!RC!"=="0" (
  echo [FAIL] compile failed - no self-check can run.
  >> "%LOGFILE%" echo FAIL  compile
  set "FAIL=1"
  goto :report
)
echo [PASS] compile
>> "%LOGFILE%" echo PASS  compile

rem ============================================================
rem [3/9] static i18n scan
rem Absolute paths are passed because the scanner has to import its compiled
rem modules by path. scan.test.mjs now resolves the paths itself and imports
rem them via pathToFileURL, so it works with either form and on Windows too
rem (a raw "C:/..." import specifier makes Node throw
rem ERR_UNSUPPORTED_ESM_URL_SCHEME).
rem ============================================================
echo.
echo [3/9] Static i18n scan - unguarded missing keys, radar shadowing
node "%SELFCHECK%\scan.test.mjs" "%SRC%" "%OUT%" > "%TEMP%\mwp-scan.txt" 2>&1
set "RC=!errorlevel!"
type "%TEMP%\mwp-scan.txt"
if not "!RC!"=="0" (
  echo [FAIL] static scan found unguarded missing keys.
  >> "%LOGFILE%" echo FAIL  static-scan
  set "FAIL=1"
) else (
  echo [PASS] static scan
  >> "%LOGFILE%" echo PASS  static-scan
)

rem ============================================================
rem [NEW] SECURITY validators plus CSP - runs the REAL compiled modules
rem   Asserts: allow-listed preferences, JSON payload validation (the
rem   alert-config bug), image-reference checks for values that reach
rem   <img src> or url(...), the CSP host list, and the RainViewer
rem   tile-host allow-list.
rem   Two NEGATIVE CONTROLS are built in: the stage re-creates the pre-fix
rem   alert-config logic and proves it is broken, then re-runs every
rem   assertion against a sabotaged copy of the validators. If a control
rem   fails to fail, this stage reports FAIL on purpose - a check that
rem   cannot fail is not evidence of anything.
rem   Runs after the compile stage because it imports those modules.
rem ============================================================
echo.
echo [4/9] Security validators plus CSP - storageSchema, CSP, radar host
node "%PROJECT%verification\security\storage-security.check.mjs" > "%TEMP%\mwp-security.txt" 2>&1
set "RC=!errorlevel!"
type "%TEMP%\mwp-security.txt"
if not "!RC!"=="0" (
  echo [FAIL] security check - see the FAIL or NEGATIVE CONTROL lines above.
  >> "%LOGFILE%" echo FAIL  security-validators
  set "FAIL=1"
) else (
  echo [PASS] security validators plus CSP
  >> "%LOGFILE%" echo PASS  security-validators
)

rem ============================================================
rem [5/9] strict typecheck - the real gate
rem Errors are printed. The previous version sent them to nul, so
rem a failure gave you the word FAIL and nothing else.
rem ============================================================
echo.
echo [5/9] Type-check - tsc --noEmit against tsconfig.json
set "HAVE_TSC=0"
if exist "%PROJECT%node_modules\typescript\bin\tsc" set "HAVE_TSC=1"
if "!HAVE_TSC!"=="0" (
  echo [FAIL] typescript is not installed - run npm install
  >> "%LOGFILE%" echo FAIL  type-check - typescript missing
  set "FAIL=1"
) else (
  node "%PROJECT%node_modules\typescript\bin\tsc" --noEmit -p "%PROJECT%tsconfig.json" > "%TSCLOG%" 2>&1
  set "RC=!errorlevel!"
  if not "!RC!"=="0" (
    echo [FAIL] type-check reported errors:
    type "%TSCLOG%"
    echo full log: %TSCLOG%
    >> "%LOGFILE%" echo FAIL  type-check
    set "FAIL=1"
  ) else (
    echo [PASS] type-check - 0 errors
    >> "%LOGFILE%" echo PASS  type-check
  )
)

rem ============================================================
rem [6/9] render plus axe suite
rem The filter passed to vitest is the bare name render.test.ts, deliberately
rem not a full path: vitest reads positional filters as regular expressions, and
rem a Windows path full of backslashes is not a usable one there.
rem ============================================================
echo.
echo [6/9] Render plus axe suite - vitest run, this can take a minute
set "HAVE_VITEST=1"
if not exist "%SELFCHECK%\render.test.ts" (
  echo [FAIL] render.test.ts is missing
  set "HAVE_VITEST=0"
)
if not exist "%PROJECT%node_modules\vitest\vitest.mjs" (
  echo [FAIL] vitest is not installed - run npm install
  set "HAVE_VITEST=0"
)
if "!HAVE_VITEST!"=="0" (
  >> "%LOGFILE%" echo FAIL  render-axe - suite or vitest missing
  set "FAIL=1"
) else (
  node "%PROJECT%node_modules\vitest\vitest.mjs" run render.test.ts --config "%SELFCHECK%\vitest.config.ts" > "%TEMP%\mwp-render.txt" 2>&1
  set "RC=!errorlevel!"
  type "%TEMP%\mwp-render.txt"
  if not "!RC!"=="0" (
    echo [FAIL] render plus axe suite failed.
    >> "%LOGFILE%" echo FAIL  render-axe
    set "FAIL=1"
  ) else (
    echo [PASS] render plus axe
    >> "%LOGFILE%" echo PASS  render-axe
  )
)

rem ============================================================
rem [7/9] lint report - advisory
rem The previous version passed --no-warn, which eslint 9 rejects
rem outright with "Invalid option '--warn'", so this stage printed
rem a usage error instead of any lint result. eslint 9 already
rem reports warnings; --quiet keeps errors only.
rem ============================================================
echo.
echo [7/9] Lint report - advisory only
set "HAVE_ESLINT=0"
if exist "%PROJECT%node_modules\eslint\bin\eslint.js" set "HAVE_ESLINT=1"
if "!HAVE_ESLINT!"=="0" (
  echo   eslint is not installed - skipping
  >> "%LOGFILE%" echo SKIP  lint - eslint not installed
) else (
  node "%PROJECT%node_modules\eslint\bin\eslint.js" "%SRC%" --quiet > "%ESLINTLOG%" 2>&1
  set "RC=!errorlevel!"
  if "!RC!"=="0" (
    echo   lint clean
    >> "%LOGFILE%" echo PASS  lint
  ) else (
    findstr /i /c:"problem" "%ESLINTLOG%"
    echo   lint problems are advisory here - full log: %ESLINTLOG%
    >> "%LOGFILE%" echo SKIP  lint-report - advisory
  )
)

rem ============================================================
rem [8/9] build - the "it actually builds" gate
rem ============================================================
echo.
echo [8/9] Build - vite build
set "HAVE_VITE=0"
if exist "%PROJECT%node_modules\vite\bin\vite.js" set "HAVE_VITE=1"
if "!HAVE_VITE!"=="0" (
  echo [FAIL] vite is not installed - run npm install
  >> "%LOGFILE%" echo FAIL  build - vite missing
  set "FAIL=1"
) else (
  node "%PROJECT%node_modules\vite\bin\vite.js" build --config "%PROJECT%vite.config.ts" > "%BUILDLOG%" 2>&1
  set "RC=!errorlevel!"
  type "%BUILDLOG%"
  if not "!RC!"=="0" (
    echo [FAIL] build failed - full log: %BUILDLOG%
    >> "%LOGFILE%" echo FAIL  build
    set "FAIL=1"
  ) else (
    echo [PASS] build
    >> "%LOGFILE%" echo PASS  build
  )
)

rem ============================================================
rem [9/9] summary
rem ============================================================
:report
echo.
echo ============================================================
echo  SUMMARY  [9/9]
echo ============================================================
type "%LOGFILE%"
echo.
if "!FAIL!"=="0" (
  echo RESULT: ALL HARD CHECKS PASSED.
) else (
  echo RESULT: FAILURES PRESENT - review the FAIL lines above.
)
echo.
echo Logs: %LOGFILE%
echo       %TSCLOG%   %ESLINTLOG%   %BUILDLOG%
echo.
pause
endlocal & exit /b %FAIL%
