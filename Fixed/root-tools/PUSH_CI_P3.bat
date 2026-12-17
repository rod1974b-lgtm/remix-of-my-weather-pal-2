@echo off
rem ============================================================
rem  PUSH_CI_P3.bat - commit and push the 2026-12-15 CI/infra round.
rem  cmd.exe only. Run it as:  Fixed\root-tools\PUSH_CI_P3.bat
rem
rem  WHY THIS EXISTS
rem    Fixed\push-ci-cd.bat and PUSH_TO_GITHUB.sh only push commits that already
rem    exist; they add nothing and check nothing. This round changed 94 tracked
rem    files, and if any of them is broken the push makes GitHub's Deploy think
rem    that code is good. So this script proves the tree is clean BEFORE it
rem    commits, using the same three commands CI runs.
rem
rem  WHAT IT DOES
rem    0. Refuses to run while .git\index.lock exists. That lock makes every
rem       later git command fail and only you can delete it.
rem    1. Deletes 3 stray files at the repo root that a bad copy created during
rem       this round. Verified 2026-12-15: the root ci.yml and the root
rem       import-my-weather-pal-2026-10-01.md are byte-identical to the real
rem       ones, and the root deploy.yml is the OLD UNGATED 965-byte version
rem       while the real gated one is .github\workflows\deploy.yml (4,518 bytes).
rem       Leaving a stale ungated deploy.yml at the root invites an edit to the
rem       wrong file, which is the exact bug this round was about.
rem    2. Item 1 of the round: removes verification\pwa\pwa\ (9 files, 4 of them
rem       .dbg) and the 4 tracked .dbg files under Fixed\...\verification\pwa\.
rem       Nothing imports them - proven three ways in Fixed\CI_INFRA_P3_2026-12-15.md.
rem       Everything deleted here is tracked in git, so "git checkout -- ." can
rem       bring any of it back.
rem    3. Runs the CI gates BEFORE committing, and stops on the first failure:
rem         node node_modules\eslint\bin\eslint.js .
rem         node node_modules\typescript\bin\tsc --noEmit -p tsconfig.json
rem       Measured 2026-12-15 in this working tree: eslint . = 0 errors / 1
rem       warning (exit 0), tsc --noEmit = 0 errors. At HEAD those same commands
rem       gave 85 errors, because eslint.config.js loads the prettier plugin -
rem       which is why formatting had to be fixed before the Deploy gate made
rem       any sense. Invocation form copied from VERIFY_ROOT.bat, which uses
rem       these exact node paths.
rem    4. Shows exactly what will be committed, then asks.
rem    5. git add -A, commit, push. If GitHub answers "fetch first" (Lovable
rem       pushed to main), it stops and points you at PULL_PUSH.bat rather than
rem       letting you force anything.
rem
rem  WHY git add -A IS SAFE RIGHT NOW (measured 2026-12-15, read-only)
rem    Untracked-and-not-ignored: 7 files, all small. Modified tracked: 94.
rem    Deleted tracked: 0. .gitignore already covers Fixed\backups-*/,
rem    Fixed\tools-fix*/, Fixed\tools-*.zip, .axeprobe*.mjs, cd - so the 113 MB
rem    backup archives are not commit candidates. Read the status list anyway.
rem
rem  WHAT THIS SCRIPT DELIBERATELY DOES NOT GATE ON
rem    A whole-working-tree "prettier --check ." Run it yourself and it reports
rem    problems that are not real, for two measured reasons:
rem      1. CI never runs prettier. Its steps are "bun run lint", which is
rem         eslint, and the eslint config already applies prettier rules to
rem         ts, tsx, js and mjs files.
rem      2. In the working tree prettier descends into the nested Fixed folder
rem         and the backup folders, and it flags CRLF-only differences on text
rem         files whose git blobs are stored as LF - package.json, and ci.yml
rem         until this round. The same check passes on a fresh clone. This is
rem         the CRLF trap recorded on 2026-12-10.
rem    Step 3 therefore checks prettier only on the files this round touched.
rem ============================================================
setlocal
rem 2026-12-17 FIX. Was a hardcoded absolute path:
rem     set "REPO=C:\Users\LENOVO\Downloads\My Projects\My weather pal"
rem Rename the folder or move drives and every guard fails with "[STOP] no .git
rem folder" on a healthy repo. Resolved from this file's own location instead,
rem like VERIFY_ROOT.bat and PULL_PUSH.bat do.
set "HERE=%~dp0"
set "REPO="
if exist "%HERE%..\..\package.json" set "REPO=%HERE%..\.."
if not defined REPO if exist "%HERE%..\package.json" set "REPO=%HERE%.."
if not defined REPO (
  echo [STOP] could not find the repo root from "%HERE%"
  echo        expected package.json two folders up. This script belongs in
  echo        <repo>\Fixed\root-tools.
  goto :bail
)

if not exist "%REPO%\.git" (
  echo [STOP] no .git folder at "%REPO%"
  goto :bail
)
if exist "%REPO%\.git\index.lock" (
  echo [STOP] .git\index.lock exists. Every git command will fail while it is there.
  echo        Remove it by hand first:  del "%REPO%\.git\index.lock"
  goto :bail
)
where node >nul 2>&1
if errorlevel 1 (
  echo [STOP] node is not on PATH, so the gates cannot run.
  goto :bail
)

cd /d "%REPO%"
if errorlevel 1 (
  echo [STOP] could not cd into "%REPO%"
  goto :bail
)

echo.
echo ============================================================
echo  1/6  Remove the three stray copies at the repo root
echo ============================================================
if exist "ci.yml"                               del "ci.yml"
if exist "deploy.yml"                           del "deploy.yml"
if exist "import-my-weather-pal-2026-10-01.md" del "import-my-weather-pal-2026-10-01.md"
echo done

echo.
echo ============================================================
echo  2/6  Item 1 - doubled harness folder and debug leftovers
echo ============================================================
if exist "verification\pwa\pwa" (
  rmdir /s /q "verification\pwa\pwa"
  echo removed verification\pwa\pwa
)
if not exist "verification\pwa\pwa" (
  echo verification\pwa\pwa is gone
)
if exist "Fixed\my-weather-pal-2-main\verification\pwa\.dbg.mjs"  del "Fixed\my-weather-pal-2-main\verification\pwa\.dbg.mjs"
if exist "Fixed\my-weather-pal-2-main\verification\pwa\.dbg2.mjs" del "Fixed\my-weather-pal-2-main\verification\pwa\.dbg2.mjs"
if exist "Fixed\my-weather-pal-2-main\verification\pwa\.dbg3.mjs" del "Fixed\my-weather-pal-2-main\verification\pwa\.dbg3.mjs"
if exist "Fixed\my-weather-pal-2-main\verification\pwa\.dbg4.mjs" del "Fixed\my-weather-pal-2-main\verification\pwa\.dbg4.mjs"
echo done

echo.
echo ============================================================
echo  3/6  Gates - these are CI's own steps, run before committing
echo ============================================================
echo --- eslint . ---
node node_modules\eslint\bin\eslint.js .
if errorlevel 1 (
  echo [STOP] eslint failed. Nothing has been committed or pushed.
  goto :bail
)
echo --- tsc --noEmit -p tsconfig.json ---
node node_modules\typescript\bin\tsc --noEmit -p tsconfig.json
if errorlevel 1 (
  echo [STOP] typecheck failed. Nothing has been committed or pushed.
  goto :bail
)
echo --- prettier --check on the files this round touched ---
node node_modules\prettier\bin\prettier.cjs --check .github src public verification AGENTS.md AUDIT_REPORT.md PRODUCTION_TEMPLATE.md COPY_FIXED_VERSION.md CODE_HEALTH_BATCH_P2_2026_12_15.md new_checklist_2026-12-11.md roadmap.md egress-allowlist.json CI_INFRA_BATCH_P3_2026_12_15.md
if errorlevel 1 (
  echo [STOP] prettier failed on a file this round changed.
  goto :bail
)
echo all gates passed

echo.
echo ============================================================
echo  4/6  What is about to be committed
echo ============================================================
git status --short
echo.
echo Commits already local and not yet on GitHub:
git rev-list --count origin/main..HEAD
echo Commits this script will create: 1

echo.
set /p confirm="Commit and push everything listed above? (y/N): "
if /i not "%confirm%"=="y" (
  echo Aborted. Steps 1 and 2 already removed the stray and leftover files;
  echo nothing was committed, so no code left this machine.
  goto :bail
)

echo.
echo ============================================================
echo  5/6  Commit
echo ============================================================
git add -A
if errorlevel 1 (
  echo [STOP] git add failed.
  goto :bail
)
git commit -m "ci: gate deploy.yml on CI success and pin the tested SHA; format the whole tree so eslint and prettier pass; drop verification/pwa/pwa and dbg leftovers"
if errorlevel 1 (
  echo [STOP] git commit failed - nothing was pushed.
  goto :bail
)

echo.
echo ============================================================
echo  6/6  Push
echo ============================================================
git push origin main > "%TEMP%\mwp-push-ci-p3.log" 2>&1
set "RC=%errorlevel%"
type "%TEMP%\mwp-push-ci-p3.log"
if not "%RC%"=="0" (
  echo.
  echo [REJECTED] The push did not go through. Your commit is still local - nothing is lost.
  findstr /i /c:"fetch first" "%TEMP%\mwp-push-ci-p3.log" >nul
  if not errorlevel 1 (
    echo.
    echo GitHub has commits this machine does not have - Lovable pushed to main.
    echo Run this instead, it merges keeping our version and then pushes:
    echo     Fixed\root-tools\PULL_PUSH.bat
  ) else (
    echo That is not a "fetch first" problem. Check credentials, network, or proxy.
  )
  goto :bail
)

echo.
echo Pushed. GitHub Actions runs CI, and Deploy only runs if CI passed.
echo.
echo EXPECT THIS: the push that installs the new deploy.yml does not itself trigger
echo a Deploy - GitHub reads the copy on the default branch, so the gate takes
echo effect from the push AFTER this one. Open Actions and confirm you now see a
echo job named "Confirm CI passed for this commit" in the Deploy workflow.
pause
endlocal
exit /b 0

rem ============================================================
rem 2026-12-17 FIX. Every [STOP] jumped to :end, which printed a blank line,
rem paused, and fell off the end of the file - exit 0. A run that refused to
rem commit and a run that pushed looked identical to anything reading the exit
rem code. Refusals now go to :bail and exit 1; only the path that actually
rem pushed exits 0.
rem ============================================================
:bail
echo.
echo [STOPPED] This script stopped before committing or pushing. Exit code 1.
echo           Read the [STOP] line above, fix it, and run it again.
pause
endlocal
exit /b 1
endlocal
