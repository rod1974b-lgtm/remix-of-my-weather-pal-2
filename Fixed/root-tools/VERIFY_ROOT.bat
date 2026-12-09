@echo off
rem ============================================================
rem  VERIFY_ROOT.bat - check the ROOT tree, the one Lovable builds
rem  Keep this file inside Fixed\root-tools. Every path resolves
rem  from this script's own folder, so the current directory does
rem  not matter.
rem
rem  WHY THIS EXISTS
rem    RUN_ALL_CHECKS.bat verifies Fixed\my-weather-pal-2-main.
rem    Lovable's Preview builds the ROOT folder, and root has no
rem    node_modules of its own, so nothing you had could typecheck
rem    or lint the tree you actually look at in Lovable. This
rem    borrows the Fixed tree's toolchain through a junction
rem    (mklink /J needs no admin rights) and checks root without
rem    installing anything into root.
rem
rem  SAFE BY CONSTRUCTION
rem    Nothing here commits, pushes, installs, or edits your files.
rem    It only reads root, runs read-mode git (git show), and works
rem    in scratch folders under %TEMP%. The junction is removed with
rem    plain rmdir before the scratch folder is removed, and stage
rem    7 re-checks that Fixed\node_modules still exists afterwards.
rem
rem  cmd.exe needs CRLF line endings and ASCII only. Verified with
rem  Fixed\tools\audit_bats.mjs. If you edit this file, re-run
rem  Fixed\tools\sim_bat_selftest.mjs and audit_bats.mjs afterwards.
rem ============================================================

setlocal enabledelayedexpansion

set "HERE=%~dp0"
set "ROOT=%HERE%..\.."
set "FIXED=%HERE%..\my-weather-pal-2-main"
set "APPTREE=%TEMP%\mwp-rootcheck-app"
set "PWATREE=%TEMP%\mwp-rootcheck-pwa"
set "NEGTREE=%TEMP%\mwp-rootcheck-neg"
set "TSCLOG=%TEMP%\mwp-root-tsc.txt"
set "LINTLOG=%TEMP%\mwp-root-eslint.txt"
set "PRELOG=%TEMP%\mwp-root-prettier.txt"
set "FAIL=0"

if not exist "%ROOT%\package.json" (
  echo [ERROR] root tree not found at "%ROOT%"
  echo         this script must stay inside Fixed\root-tools
  pause
  exit /b 1
)
where node >nul 2>&1
if errorlevel 1 (
  echo [FAIL] node is not installed
  pause
  exit /b 1
)
if not exist "%FIXED%\node_modules\typescript\bin\tsc" (
  echo [FAIL] no toolchain at "%FIXED%\node_modules"
  echo        run Fixed\my-weather-pal-2-main\RUN_ALL_CHECKS.bat first
  pause
  exit /b 1
)

echo ================================================================
echo   VERIFY ROOT
echo   tree   : "%ROOT%"
echo   toolchain: "%FIXED%\node_modules"
echo ================================================================

rem ============================================================
rem [1/8] scratch copy of root (minus the nested Fixed folder)
rem CI's `eslint .` sees root AND the nested Fixed\ that git checks
rem out inside it. Here the scratch holds only root's own code, so a
rem PASS here means root's own code is clean and stage 6 proves the
rem config keeps Fixed\ out of the way in the real tree.
rem ============================================================
echo.
echo [1/8] Building scratch copies in %TEMP%
if exist "%APPTREE%\node_modules" rmdir "%APPTREE%\node_modules"
if exist "%APPTREE%" rmdir /s /q "%APPTREE%"
if exist "%PWATREE%" rmdir /s /q "%PWATREE%"
if exist "%NEGTREE%" rmdir /s /q "%NEGTREE%"
mkdir "%APPTREE%"
if errorlevel 1 (
  echo [FAIL] cannot create "%APPTREE%"
  goto report
)
xcopy /i /q /y "%ROOT%\src" "%APPTREE%\src" >nul
xcopy /i /q /y "%ROOT%\public" "%APPTREE%\public" >nul
copy /y "%ROOT%\tsconfig.json" "%APPTREE%\" >nul
copy /y "%ROOT%\package.json" "%APPTREE%\" >nul
copy /y "%ROOT%\eslint.config.js" "%APPTREE%\" >nul
copy /y "%ROOT%\.prettierrc" "%APPTREE%\" >nul
copy /y "%ROOT%\.prettierignore" "%APPTREE%\" >nul
copy /y "%ROOT%\vite.config.ts" "%APPTREE%\" >nul
copy /y "%ROOT%\vitest.config.ts" "%APPTREE%\" >nul
mklink /J "%APPTREE%\node_modules" "%FIXED%\node_modules" >nul
if errorlevel 1 (
  echo [FAIL] mklink /J failed - cannot borrow the toolchain
  set "FAIL=1"
  goto report
)

rem Harness scratch. These harnesses resolve their target tree as
rem "two levels above their own folder", so they must sit above a
rem copy of ROOT's public\ or they silently test Fixed instead.
mkdir "%PWATREE%\verification\pwa"
mkdir "%PWATREE%\public"
xcopy /i /q /y "%ROOT%\public" "%PWATREE%\public" >nul
copy /y "%FIXED%\verification\pwa\manifest.check.mjs" "%PWATREE%\verification\pwa\" >nul
copy /y "%FIXED%\verification\pwa\sw-behaviour.check.mjs" "%PWATREE%\verification\pwa\" >nul
mkdir "%NEGTREE%\verification\pwa"
mkdir "%NEGTREE%\public"
copy /y "%FIXED%\verification\pwa\sw-behaviour.check.mjs" "%NEGTREE%\verification\pwa\" >nul
echo   scratch ready

rem ============================================================
rem [2/8] typecheck - root's own tsconfig
rem Expect 0. If instead you get errors that are ALL in *.test.ts
rem files, root's tsconfig "exclude" line has not been committed yet
rem and CI's `bunx tsc --noEmit` will fail on a fresh clone.
rem ============================================================
echo.
echo [2/8] Root typecheck - tsc --noEmit -p tsconfig.json
pushd "%APPTREE%"
node node_modules\typescript\bin\tsc --noEmit -p tsconfig.json > "%TSCLOG%" 2>&1
set "RC=!errorlevel!"
popd
if "!RC!"=="0" (
  echo [PASS] 0 type errors
) else (
  echo [FAIL] typecheck - see %TSCLOG%
  findstr /c:"error TS" "%TSCLOG%"
  set "FAIL=1"
)

rem ============================================================
rem [3/8] lint - mirrors CI's `bun run lint`, which is `eslint .`
rem ============================================================
echo.
echo [3/8] Root lint - eslint .
pushd "%APPTREE%"
node node_modules\eslint\bin\eslint.js . > "%LINTLOG%" 2>&1
set "RC=!errorlevel!"
popd
if "!RC!"=="0" (
  echo [PASS] eslint . - 0 problems
) else (
  echo [FAIL] eslint . - see %LINTLOG%
  findstr /i /c:"problem" "%LINTLOG%"
  set "FAIL=1"
)

rem ============================================================
rem [4/8] formatting - the rule that produced 8,320 of the old 8,334
rem ============================================================
echo.
echo [4/8] Root formatting - prettier --check
pushd "%APPTREE%"
node node_modules\prettier\bin\prettier.cjs --check "src/**/*.{ts,tsx}" > "%PRELOG%" 2>&1
set "RC1=!errorlevel!"
node node_modules\prettier\bin\prettier.cjs --check "public/sw.js" > "%PRELOG%.sw" 2>&1
set "RC2=!errorlevel!"
popd
if "!RC1!"=="0" (
  echo [PASS] src formatting clean
) else (
  echo [FAIL] src formatting
  findstr /c:"[warn]" "%PRELOG%"
  set "FAIL=1"
)
if "!RC2!"=="0" (
  echo [PASS] public\sw.js formatting clean
) else (
  echo [FAIL] public\sw.js formatting
  set "FAIL=1"
)

rem ============================================================
rem [5/8] PWA harnesses against ROOT's own public\
rem manifest.check.mjs resolves icon paths against its own tree, so
rem this is genuinely root's manifest and root's icons.
rem ============================================================
echo.
echo [5/8] PWA harnesses against root's public\
pushd "%PWATREE%"
node verification\pwa\manifest.check.mjs > "%TEMP%\mwp-manifest.txt" 2>&1
set "RC=!errorlevel!"
if "!RC!"=="0" (
  echo [PASS] manifest
) else (
  echo [FAIL] manifest
  type "%TEMP%\mwp-manifest.txt"
  set "FAIL=1"
)
node verification\pwa\sw-behaviour.check.mjs > "%TEMP%\mwp-sw.txt" 2>&1
set "RC=!errorlevel!"
if "!RC!"=="0" (
  echo [PASS] service worker behaviour
) else (
  echo [FAIL] service worker behaviour
  type "%TEMP%\mwp-sw.txt"
  set "FAIL=1"
)
popd

rem ================================================================
rem [6/8] NEGATIVE CONTROL - a check that cannot fail proves nothing
rem Same harness, run against the sw.js that is COMMITTED at HEAD:
rem one shared cache, the eviction defect this suite exists to catch.
rem It MUST fail. If it passes, the harness is broken and the PASS in
rem stage 5 is meaningless. Uses read-only git (git show) only - never
rem status, add or commit, because those leave a .git\index.lock that
rem only you can delete.
rem ================================================================
echo.
echo [6/8] Negative control - HEAD's committed sw.js must FAIL
pushd "%ROOT%"
git show HEAD:public/sw.js > "%NEGTREE%\public\sw.js" 2>nul
popd
if not exist "%NEGTREE%\public\sw.js" (
  echo [SKIP] git show HEAD:public/sw.js unavailable
  echo        run this from a git clone, or read the note below
) else (
  pushd "%NEGTREE%"
  node verification\pwa\sw-behaviour.check.mjs > "%TEMP%\mwp-sw-neg.txt" 2>&1
  set "RC=!errorlevel!"
  popd
  if not "!RC!"=="0" (
    echo [PASS] harness genuinely fails on the old single-cache worker
  ) else (
    echo [FAIL] NEGATIVE CONTROL FAILED - the harness passed broken code
    type "%TEMP%\mwp-sw-neg.txt"
    set "FAIL=1"
  )
)

rem ================================================================
rem [7/8] config guard - eslint must ignore Fixed\
rem In CI the checkout contains the nested Fixed\ working copy, which
rem contributed 17,244 of root's 17,268 lint problems. Without this
rem entry CI's lint step can never pass no matter what src looks like.
rem ================================================================
echo.
echo [7/8] Config guard - eslint ignores Fixed\
node -e "const fs=require('fs');const s=fs.readFileSync(process.argv[1],'utf8');const m=/ignores:\s*\[([^\]]*)\]/.exec(s);if(!m){console.log('   no ignores array found');process.exit(1)}if(!/Fixed/.test(m[1])){console.log('   Fixed is NOT in the ignores list');process.exit(1)}console.log('   ignores = ['+m[1].trim()+']');process.exit(0)" "%ROOT%\eslint.config.js"
if errorlevel 1 (
  echo [FAIL] eslint.config.js does not ignore the nested Fixed working copy
  set "FAIL=1"
) else (
  echo [PASS] nested Fixed\ is excluded from eslint
)

rem ================================================================
rem [8/8] tear down the scratch, then prove nothing was damaged
rem The junction is removed with plain rmdir FIRST. Removing a junction
rem with /s is the classic way to destroy the folder it points at.
rem ================================================================
:report
echo.
echo [8/8] Cleaning scratch
if exist "%APPTREE%\node_modules" rmdir "%APPTREE%\node_modules"
if exist "%APPTREE%" rmdir /s /q "%APPTREE%"
if exist "%PWATREE%" rmdir /s /q "%PWATREE%"
if exist "%NEGTREE%" rmdir /s /q "%NEGTREE%"
if exist "%FIXED%\node_modules\typescript\bin\tsc" (
  echo   toolchain intact - Fixed\node_modules untouched
) else (
  echo   [ALARM] Fixed\node_modules is missing after the run - report this
  set "FAIL=1"
)

echo.
echo ================================================================
echo  SUMMARY
echo ================================================================
if "!FAIL!"=="0" (
  echo RESULT: ROOT PASSES EVERY CHECK. Commit it, then check Lovable.
) else (
  echo RESULT: ROOT HAS FAILURES - fix them before committing.
)
echo.
echo NOT covered by this script - run them yourself:
echo   vitest render plus axe  : Fixed\my-weather-pal-2-main\RUN_ALL_CHECKS.bat stage 6
echo   vite build              : same script, stage 8
echo   storage security checks : same script, stage 4 (its negative control 2
echo                             needs node_modules in the sabotaged copy, so it
echo                             only runs where a real install exists)
echo   git add and git push    : must be done by you on Windows
echo.
pause
endlocal & exit /b %FAIL%
