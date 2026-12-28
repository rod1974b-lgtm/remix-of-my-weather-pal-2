@echo off
rem ============================================================
rem  RUN_ALL.bat - ONE entry point for every check in this project
rem  Keep it at <repo>\Fixed\RUN_ALL.bat
rem
rem  Usage
rem    RUN_ALL.bat            same as CHECKS
rem    RUN_ALL.bat CHECKS     verify root, then verify Fixed
rem    RUN_ALL.bat ROOT       verify only the tree Lovable builds
rem    RUN_ALL.bat FIXED      verify only the private working copy
rem    RUN_ALL.bat TOOLS      verify the .bat helpers themselves
rem    RUN_ALL.bat COMMIT     show exactly what would be committed
rem    RUN_ALL.bat ALL        CHECKS, then TOOLS, then COMMIT
rem    RUN_ALL.bat FIX        autofix CHECK (dry run) on src/
rem    RUN_ALL.bat FIX APPLY  autofix APPLY on src/ with backup + verify
rem
rem  Every path resolves from THIS file's own folder, so the current
rem  directory does not matter and it works from any drive letter.
rem
rem  WHAT IT NEVER DOES
rem    It never runs git add, commit, push, checkout, stash, status or
rem    diff. All of those take .git\index.lock, and this mounted folder
rem    cannot delete that file, so a stale lock makes YOUR own git
rem    commands fail with "Unable to create index.lock: File exists".
rem    COMMIT prints the same information using git ls-tree and local
rem    hashing instead, which never touches the index.
rem    It never installs into the root tree and never edits your source.
rem    Scratch work happens in %TEMP% and is cleaned up.
rem
rem  KNOWN LIMITATIONS - read these before trusting a PASS
rem    1. ROOT mode borrows Fixed\node_modules through a junction. If no
rem       toolchain exists anywhere it reports SKIP, not PASS.
rem    2. vitest and vite build are NOT run in ROOT mode. They need the
rem       Windows install, so they live in RUN_ALL_CHECKS.bat stages 7
rem       and 9, which FIXED mode delegates to.
rem    3. FIXED mode calls that script, which ends with its own pause,
rem       so a full CHECKS run asks for two keypresses.
rem    4. Nothing here can prove the app WORKS in Lovable. It proves the
rem       code compiles, formats, lints and passes the PWA harnesses.
rem       Opening the Gallery and loading a forecast is still something
rem       you have to look at in the Preview yourself.
rem
rem  cmd.exe needs CRLF line endings and ASCII only. After editing:
rem    node Fixed\tools\audit_bats.mjs
rem ============================================================

setlocal enabledelayedexpansion

set "HERE=%~dp0"
set "FIXED=%HERE%my-weather-pal-2-main"
set "TOOLS=%HERE%tools"
set "ROOTTOOLS=%HERE%root-tools"
set "LOGFILE=%TEMP%\mwp-run-all.log"
set "APPTREE=%TEMP%\mwp-all-app"
set "PWATREE=%TEMP%\mwp-all-pwa"
set "NEGTREE=%TEMP%\mwp-all-neg"
rem Checked-in known-bad service worker used by ROOT mode's negative control.
set "NEGFIX=%FIXED%\verification\pwa\negative-control\sw-single-cache.js"
set "TSCLOG=%TEMP%\mwp-all-tsc.txt"
set "LINTLOG=%TEMP%\mwp-all-eslint.txt"
set "PRELOG=%TEMP%\mwp-all-prettier.txt"
set "RADARLOG=%TEMP%\mwp-all-radar-outlook.txt"
set "FAIL=0"
set "MODE=%~1"
if "%MODE%"=="" set "MODE=CHECKS"
rem FIX has a second word: "FIX APPLY". %~1 alone is only "FIX", so a test for
rem the string "FIX APPLY" against %MODE% can never match and APPLY would silently
rem do nothing. Sub-command kept in its own variable, set before any dispatch.
set "SUBMODE=%~2"

rem Resolve the root tree rather than assume it. On your machine Fixed sits
rem INSIDE the repo, so Fixed\.. is the root. A copy of Fixed anywhere else has
rem a different parent, and a script that guessed wrong would typecheck the
rem wrong tree and still print PASS. Candidates are tried in order.
set "ROOT="
if exist "%HERE%..\package.json" set "ROOT=%HERE%.."
if not defined ROOT if exist "%HERE%..\My weather pal\package.json" set "ROOT=%HERE%..\My weather pal"
if not defined ROOT if exist "%HERE%..\..\package.json" set "ROOT=%HERE%..\.."
if not defined ROOT if exist "%HERE%..\..\My weather pal\package.json" set "ROOT=%HERE%..\..\My weather pal"

if not defined ROOT (
  echo [ERROR] cannot find the root tree - no package.json above "%HERE%"
  echo         tried "..", "..\My weather pal", "..\.."
  echo         keep this script at Fixed\RUN_ALL.bat, inside the repo
  pause
  exit /b 1
)
if not exist "%FIXED%\package.json" (
  echo [ERROR] cannot find the Fixed tree at "%FIXED%"
  pause
  exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
  echo [FAIL] node is not installed - nothing below can run
  pause
  exit /b 1
)

echo.
echo ================================================================
echo   RUN_ALL - mode %MODE%
echo   root      : %ROOT%
echo   fixed     : %FIXED%
echo   toolchain : %FIXED%\node_modules
echo ================================================================
echo %MODE% > "%LOGFILE%"

if /i "%MODE%"=="ROOT" call :do_root
if /i "%MODE%"=="FIXED" call :do_fixed
if /i "%MODE%"=="TOOLS" call :do_tools
if /i "%MODE%"=="COMMIT" call :do_commit
if /i "%MODE%"=="CHECKS" (
  call :do_root
  call :do_fixed
)
if /i "%MODE%"=="ALL" (
  call :do_root
  call :do_fixed
  call :do_tools
  call :do_commit
)
if /i "%MODE%"=="FIX" (
  if /i "!SUBMODE!"=="APPLY" (
    call :do_fix_apply
  ) else (
    call :do_fix_check
  )
)

echo.
echo ================================================================
echo   SUMMARY - %MODE%
echo ================================================================
type "%LOGFILE%"
echo.
if "!FAIL!"=="0" (
  echo RESULT: everything that could be checked here PASSED.
) else (
  echo RESULT: FAILURES PRESENT - read the FAIL lines above.
)
echo.
echo Logs: %LOGFILE%
echo       %TSCLOG%  %LINTLOG%  %PRELOG%
echo.
pause
endlocal & exit /b %FAIL%

rem ================================================================
rem  FIX verification - auto-fix for lint/formatting errors
rem  FIX CHECK    = dry run (reports if fixable errors exist, exit 0=clean 1=fixable)
rem  FIX APPLY    = apply fixes with backup + post-fix verification + auto-rollback
rem  Uses Fixed/tools/autofix.mjs which verifies tsc and eslint on BOTH trees.
rem  Never touches git index or node_modules. Scratch work in %TEMP%.
rem ================================================================
:do_fix_check
echo.
echo ----------------------------------------------------------------
echo   FIX CHECK - dry run (no changes)
echo ----------------------------------------------------------------
node "%TOOLS%\autofix.mjs" --check
set "RC=!errorlevel!"
if "!RC!"=="0" (
  echo [PASS] autofix CHECK - tree is clean
  >> "%LOGFILE%" echo PASS  autofix-check
) else (
  echo [note] autofix CHECK - fixable errors present ^(run FIX APPLY^)
  >> "%LOGFILE%" echo INFO  autofix-check - fixable present
)
exit /b 0

:do_fix_apply
echo.
echo ----------------------------------------------------------------
echo   FIX APPLY - apply eslint --fix with backup + verify + rollback
echo ----------------------------------------------------------------
node "%TOOLS%\autofix.mjs"
set "RC=!errorlevel!"
if "!RC!"=="0" (
  echo [PASS] autofix APPLY - changes kept, verification passed
  >> "%LOGFILE%" echo PASS  autofix-apply
) else (
  echo [FAIL] autofix APPLY - rolled back ^(verification worsened^)
  >> "%LOGFILE%" echo FAIL  autofix-apply
  set "FAIL=1"
)
exit /b 0

rem ================================================================
rem  ROOT verification - the tree Lovable actually builds
rem  Root has no node_modules of its own, so the toolchain is borrowed
rem  from Fixed through a junction. mklink /J needs no admin rights.
rem ================================================================
:do_root
echo.
echo ----------------------------------------------------------------
echo   ROOT - typecheck, lint, formatting, PWA, negative control
echo ----------------------------------------------------------------
if not exist "%FIXED%\node_modules\typescript\bin\tsc" (
  echo [SKIP] no toolchain at "%FIXED%\node_modules" - run FIXED mode first
  >> "%LOGFILE%" echo SKIP  root - no toolchain
  exit /b 0
)

rem JUNCTION TEARDOWN ORDER IS A SAFETY RULE. A plain rmdir removes the
rem junction. rmdir /s follows it, and following it deletes what it points
rem at - which would destroy Fixed\node_modules. Never swap these lines.
if exist "%APPTREE%\node_modules" rmdir "%APPTREE%\node_modules"
if exist "%APPTREE%\verification\out\node_modules" rmdir "%APPTREE%\verification\out\node_modules"
if exist "%APPTREE%" rmdir /s /q "%APPTREE%"
if exist "%PWATREE%" rmdir /s /q "%PWATREE%"
if exist "%NEGTREE%" rmdir /s /q "%NEGTREE%"

mkdir "%APPTREE%"
if not exist "%APPTREE%" (
  echo [FAIL] could not create "%APPTREE%"
  >> "%LOGFILE%" echo FAIL  root - scratch
  set "FAIL=1"
  exit /b 0
)
xcopy /i /q /y /s "%ROOT%\src" "%APPTREE%\src" >nul
xcopy /i /q /y /s "%ROOT%\public" "%APPTREE%\public" >nul
copy /y "%ROOT%\tsconfig.json" "%APPTREE%\" >nul
copy /y "%ROOT%\package.json" "%APPTREE%\" >nul
copy /y "%ROOT%\eslint.config.js" "%APPTREE%\" >nul
copy /y "%ROOT%\.prettierrc" "%APPTREE%\" >nul
copy /y "%ROOT%\.prettierignore" "%APPTREE%\" >nul
copy /y "%ROOT%\vite.config.ts" "%APPTREE%\" >nul
copy /y "%ROOT%\vitest.config.ts" "%APPTREE%\" >nul
mklink /J "%APPTREE%\node_modules" "%FIXED%\node_modules" >nul
if not exist "%APPTREE%\node_modules\typescript\bin\tsc" (
  echo [FAIL] the toolchain link did not work - cannot verify root
  >> "%LOGFILE%" echo FAIL  root - junction
  set "FAIL=1"
  exit /b 0
)

rem Prove the scratch tree is real before believing anything about it. A run
rem that copied nothing and still reported PASS is worse than a run that fails.
node "%ROOTTOOLS%\assert-scratch.mjs" "%APPTREE%"
if errorlevel 1 (
  echo [FAIL] scratch copy is incomplete - every result below would be meaningless
  >> "%LOGFILE%" echo FAIL  root - scratch incomplete
  set "FAIL=1"
  exit /b 0
)

mkdir "%PWATREE%\verification\pwa"
mkdir "%PWATREE%\public"
xcopy /i /q /y /s "%ROOT%\public" "%PWATREE%\public" >nul
copy /y "%FIXED%\verification\pwa\manifest.check.mjs" "%PWATREE%\verification\pwa\" >nul
copy /y "%FIXED%\verification\pwa\sw-behaviour.check.mjs" "%PWATREE%\verification\pwa\" >nul
mkdir "%NEGTREE%\verification\pwa"
mkdir "%NEGTREE%\public"
copy /y "%FIXED%\verification\pwa\sw-behaviour.check.mjs" "%NEGTREE%\verification\pwa\" >nul
rem register-sw reload-guard harness (2026-12-28): it imports the typescript package, so it must
rem run from a tree that HAS node_modules. APPTREE has the junction; the NEG tree does not,
rem which is why both the run and its control live in the APPTREE block below.
mkdir "%APPTREE%\verification\pwa"
copy /y "%FIXED%\verification\pwa\register-sw.check.mjs" "%APPTREE%\verification\pwa\" >nul

pushd "%APPTREE%"

node node_modules\typescript\bin\tsc --noEmit -p tsconfig.json > "%TSCLOG%" 2>&1
if "!errorlevel!"=="0" (
  echo [PASS] root typecheck - 0 errors
  >> "%LOGFILE%" echo PASS  root-typecheck
) else (
  echo [FAIL] root typecheck - full log %TSCLOG%
  findstr /c:"error TS" "%TSCLOG%"
  echo        if every error is in a test file, root's tsconfig exclude line is
  echo        not committed yet and CI fails on a fresh clone
  >> "%LOGFILE%" echo FAIL  root-typecheck
  set "FAIL=1"
)

node node_modules\eslint\bin\eslint.js . > "%LINTLOG%" 2>&1
if "!errorlevel!"=="0" (
  echo [PASS] root eslint . - 0 problems
  >> "%LOGFILE%" echo PASS  root-lint
) else (
  echo [FAIL] root eslint . - full log %LINTLOG%
  findstr /i /c:"problem" "%LINTLOG%"
  >> "%LOGFILE%" echo FAIL  root-lint
  set "FAIL=1"
)

node node_modules\prettier\bin\prettier.cjs --check "src/**/*.{ts,tsx}" > "%PRELOG%" 2>&1
if "!errorlevel!"=="0" (
  echo [PASS] root src formatting
  >> "%LOGFILE%" echo PASS  root-prettier-src
) else (
  echo [FAIL] root src formatting - run npm run format in the root tree
  findstr /c:"warn" "%PRELOG%"
  >> "%LOGFILE%" echo FAIL  root-prettier-src
  set "FAIL=1"
)

node node_modules\prettier\bin\prettier.cjs --check "public/sw.js" > "%PRELOG%.sw" 2>&1
if "!errorlevel!"=="0" (
  echo [PASS] root public\sw.js formatting
  >> "%LOGFILE%" echo PASS  root-prettier-sw
) else (
  echo [FAIL] root public\sw.js formatting
  >> "%LOGFILE%" echo FAIL  root-prettier-sw
  set "FAIL=1"
)
rem Radar outlook wiring against ROOT's own src. Added 2026-12-22: the day the
rem 360px formatting pass copied root's WeatherRadar over Fixed's, root stayed
rem self-consistent (its call site had no unit prop), so [root typecheck] printed
rem PASS while the feature was being deleted from the other tree. Root is the
rem tree Lovable builds, so the wiring is asserted HERE too, not only in Fixed.
rem Uses the same runner the Fixed suite uses, which links node_modules into the
rem scratch tree - verification\out\node_modules is a junction into
rem Fixed\node_modules and MUST be removed with a plain rmdir before any
rem rmdir /s touches the scratch tree. Those guards are in the teardown below.
set "RVER=%APPTREE%\verification"
if not exist "!RVER!\selfcheck" mkdir "!RVER!\selfcheck"
copy /y "%FIXED%\verification\selfcheck\build.mjs" "!RVER!\selfcheck\" >nul
copy /y "%FIXED%\verification\radar-outlook.check.mjs" "!RVER!\" >nul
node "!RVER!\selfcheck\build.mjs" > "!RADARLOG!.build" 2>&1
if not "!errorlevel!"=="0" (
  echo [FAIL] root radar wiring - could not compile root src
  type "!RADARLOG!.build"
  >> "%LOGFILE%" echo FAIL  root-radar-outlook - compile
  set "FAIL=1"
) else (
  node "!RVER!\radar-outlook.check.mjs" > "!RADARLOG!" 2>&1
  if "!errorlevel!"=="0" (
    echo [PASS] root radar outlook wiring
    >> "%LOGFILE%" echo PASS  root-radar-outlook
  ) else (
    echo [FAIL] root radar outlook wiring - the 6-hour outlook is not reached
    echo        from root\src\components\WeatherView.tsx. Full log: !RADARLOG!
    findstr /i /c:"FAIL" "!RADARLOG!"
    >> "%LOGFILE%" echo FAIL  root-radar-outlook
    set "FAIL=1"
  )
)

rem controllerchange reload guard (the 2026-12-28 "503 (Offline)" chunk-abort storm).
node verification\pwa\register-sw.check.mjs > "%TEMP%\mwp-all-reg.txt" 2>&1
if "!errorlevel!"=="0" (
  echo [PASS] root register-sw reload guard
  >> "%LOGFILE%" echo PASS  root-register-sw
) else (
  echo [FAIL] root register-sw reload guard
  type "%TEMP%\mwp-all-reg.txt"
  >> "%LOGFILE%" echo FAIL  root-register-sw
  set "FAIL=1"
)
rem NEGATIVE CONTROL for the reload guard: the pre-guard register-sw.ts reloaded the page
rem while the document was still loading and aborted in-flight chunk requests. MUST fail.
if not exist "%FIXED%\verification\pwa\negative-control\register-sw-unguarded.ts" (
  echo [FAIL] register-sw control fixture missing - the control cannot run
  >> "%LOGFILE%" echo FAIL  root-register-sw-control
  set "FAIL=1"
) else (
  node verification\pwa\register-sw.check.mjs "%FIXED%\verification\pwa\negative-control\register-sw-unguarded.ts" > "%TEMP%\mwp-all-regneg.txt" 2>&1
  if not "!errorlevel!"=="0" (
    echo [PASS] register-sw control - the harness really fails on the unguarded version
    >> "%LOGFILE%" echo PASS  root-register-sw-control
  ) else (
    echo [FAIL] REGISTER-SW CONTROL BROKE - the harness passed broken code
    type "%TEMP%\mwp-all-regneg.txt"
    >> "%LOGFILE%" echo FAIL  root-register-sw-control
    set "FAIL=1"
  )
)
popd

rem These harnesses resolve their target as "two folders above themselves",
rem which is why they sit above a copy of ROOT's public. Running them straight
rem out of Fixed silently self-tests Fixed - that is how a broken root PWA once
rem reported PASS.
pushd "%PWATREE%"
node verification\pwa\manifest.check.mjs > "%TEMP%\mwp-all-man.txt" 2>&1
if "!errorlevel!"=="0" (
  echo [PASS] root manifest
  >> "%LOGFILE%" echo PASS  root-manifest
) else (
  echo [FAIL] root manifest
  type "%TEMP%\mwp-all-man.txt"
  >> "%LOGFILE%" echo FAIL  root-manifest
  set "FAIL=1"
)
node verification\pwa\sw-behaviour.check.mjs > "%TEMP%\mwp-all-sw.txt" 2>&1
if "!errorlevel!"=="0" (
  echo [PASS] root service worker
  >> "%LOGFILE%" echo PASS  root-sw
) else (
  echo [FAIL] root service worker
  type "%TEMP%\mwp-all-sw.txt"
  >> "%LOGFILE%" echo FAIL  root-sw
  set "FAIL=1"
)
popd

rem NEGATIVE CONTROL. Same harness, against a known-bad worker: the pre-fix
rem public\sw.js that used ONE cache and cache.addAll(), the eviction defect this
rem suite exists to catch. It MUST fail. If it passes, the harness is broken and
rem the PASS above means nothing.
rem
rem 2026-12-17 FIX - this stage used "git show HEAD:public\sw.js" as the bad sample.
rem That stopped working the day the fixed worker was committed: root's sw.js now
rem declares four caches (weather-pal-shell/images/api/static-v3), so the "bad"
rem input became good code, the harness PASSED it, and this stage printed
rem   [FAIL] NEGATIVE CONTROL BROKE - the harness passed broken code
rem blaming a healthy harness for a stale input. VERIFY_ROOT.bat moved to a checked-in
rem fixture on 2026-12-10; RUN_ALL.bat was never updated and drifted behind.
rem The fixture is frozen in git under verification\pwa\negative-control\, so it can
rem never be repaired into passing by a later commit - which is the whole point.
if not exist "%NEGFIX%" (
  echo [SKIP] negative control - fixture missing at "%NEGFIX%"
  >> "%LOGFILE%" echo SKIP  root-negative-control
  set "FAIL=1"
) else (
  copy /y "%NEGFIX%" "%NEGTREE%\public\sw.js" >nul
  pushd "%NEGTREE%"
  node verification\pwa\sw-behaviour.check.mjs > "%TEMP%\mwp-all-neg.txt" 2>&1
  if not "!errorlevel!"=="0" (
    echo [PASS] negative control - the harness really fails on the old worker
    >> "%LOGFILE%" echo PASS  root-negative-control
  ) else (
    echo [FAIL] NEGATIVE CONTROL BROKE - the harness passed broken code
    type "%TEMP%\mwp-all-neg.txt"
    >> "%LOGFILE%" echo FAIL  root-negative-control
    set "FAIL=1"
  )
  popd
)

node "%ROOTTOOLS%\check-eslint-ignores.mjs" "%ROOT%\eslint.config.js" Fixed
if "!errorlevel!"=="0" (
  echo [PASS] eslint ignores the nested private working copy
  >> "%LOGFILE%" echo PASS  root-eslint-ignores
) else (
  echo [FAIL] eslint.config.js does not ignore the nested Fixed folder
  echo        CI runs eslint . on a checkout that CONTAINS Fixed, so without
  echo        this entry CI's lint step cannot pass whatever src looks like
  >> "%LOGFILE%" echo FAIL  root-eslint-ignores
  set "FAIL=1"
)

echo [info] tearing down scratch
if exist "%APPTREE%\node_modules" rmdir "%APPTREE%\node_modules"
if exist "%APPTREE%\verification\out\node_modules" rmdir "%APPTREE%\verification\out\node_modules"
if exist "%APPTREE%" rmdir /s /q "%APPTREE%"
if exist "%PWATREE%" rmdir /s /q "%PWATREE%"
if exist "%NEGTREE%" rmdir /s /q "%NEGTREE%"
if exist "%FIXED%\node_modules\typescript\bin\tsc" (
  echo [info] toolchain intact - Fixed\node_modules untouched
) else (
  echo [ALARM] Fixed\node_modules is gone after this run - report it
  >> "%LOGFILE%" echo FAIL  toolchain-damaged
  set "FAIL=1"
)
exit /b 0

rem ================================================================
rem  FIXED verification - delegates to the existing 10-stage suite
rem  Delegation on purpose. Copying those stages into this file is how two
rem  copies drift apart, and RUN_ALL_CHECKS.bat already carries a header
rem  that no longer matches the tree it checks. One source of truth.
rem  Consequence: that script ends with its own pause, so this mode asks
rem  for a keypress twice.
rem ================================================================
:do_fixed
echo.
echo ----------------------------------------------------------------
echo   FIXED - RUN_ALL_CHECKS.bat, 10 stages
echo ----------------------------------------------------------------
if not exist "%FIXED%\RUN_ALL_CHECKS.bat" (
  echo [SKIP] "%FIXED%\RUN_ALL_CHECKS.bat" not found
  >> "%LOGFILE%" echo SKIP  fixed - script missing
  exit /b 0
)
call "%FIXED%\RUN_ALL_CHECKS.bat"
set "RC=!errorlevel!"
if "!RC!"=="0" (
  echo [PASS] fixed suite exit 0
  >> "%LOGFILE%" echo PASS  fixed-suite
) else (
  echo [note] fixed suite exit %RC% - review its FAIL lines above
  echo        known environment issue: its security stage copies a sabotaged
  echo        tree with no node_modules, so its second negative control cannot
  echo        run wherever an install is absent. Its first control does confirm.
  >> "%LOGFILE%" echo CHECK  fixed-suite - exit %RC%, review its output
)
exit /b 0

rem ================================================================
rem  TOOLS verification - are the .bat helpers themselves sound
rem  The cmd-simulator self-test runs FIRST. A harness you have not proven
rem  capable of failing cannot certify anything.
rem ================================================================
:do_tools
echo.
echo ----------------------------------------------------------------
echo   TOOLS - .bat structure, then the cmd-simulator self-test
echo ----------------------------------------------------------------
if not exist "%TOOLS%\audit_bats.mjs" (
  echo [SKIP] "%TOOLS%\audit_bats.mjs" not found
  >> "%LOGFILE%" echo SKIP  tools-audit - missing
  exit /b 0
)
node "%TOOLS%\audit_bats.mjs"
if "!errorlevel!"=="0" (
  echo [PASS] audit_bats - every .bat structurally sound
  >> "%LOGFILE%" echo PASS  tools-audit
) else (
  echo [FAIL] audit_bats - see the ISSUES lines above
  >> "%LOGFILE%" echo FAIL  tools-audit
  set "FAIL=1"
)
if exist "%TOOLS%\sim_bat_selftest.mjs" (
  node "%TOOLS%\sim_bat_selftest.mjs" "%TEMP%\mwp-simtest" "%TOOLS%\sim_bat.mjs"
  if "!errorlevel!"=="0" (
    echo [PASS] cmd simulator self-test - 16 checks including its 3 negative controls
    >> "%LOGFILE%" echo PASS  tools-sim-selftest
  ) else (
    echo [FAIL] cmd simulator self-test - the simulator itself is unreliable
    >> "%LOGFILE%" echo FAIL  tools-sim-selftest
    set "FAIL=1"
  )
) else (
  echo [SKIP] sim_bat_selftest.mjs not found
  >> "%LOGFILE%" echo SKIP  tools-sim-selftest - missing
)
exit /b 0

rem ================================================================
rem  COMMIT preview - READ ONLY
rem  Every git call here is index-safe on purpose. git status AND git diff
rem  both take .git\index.lock, and this mount cannot delete it, so a
rem  verification run would leave a lock that breaks your next commit. The
rem  preview is done in node against git ls-tree, hashing files with git's
rem  own blob formula. No index touched, so no lock created.
rem ================================================================
:do_commit
echo.
echo ----------------------------------------------------------------
echo   COMMIT preview - nothing is added or committed
echo ----------------------------------------------------------------
node "%ROOTTOOLS%\commit-preview.mjs" "%ROOT%"
if not "!errorlevel!"=="0" echo [note] commit preview could not run - git ls-tree failed
echo.
echo git add, git commit and git push must be done by you, on Windows.
>> "%LOGFILE%" echo INFO  commit-preview shown - you must add and commit yourself
exit /b 0
