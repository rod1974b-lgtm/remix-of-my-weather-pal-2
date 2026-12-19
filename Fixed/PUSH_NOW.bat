@echo off
REM Push the commit Claude prepared on 2026-12-06 (4e9d0b2) to GitHub / Lovable.
REM
REM CLAUDE-REFUSAL: This script is DEAD and MUST NOT RUN.
REM   - It runs `git status` (line 18) which creates .git/index.lock on this mount.
REM     The sandbox CANNOT delete that lock - only the user can (del .git\index.lock).
REM     Every run leaves the user's own git commands broken.
REM   - It does a bare `git push origin main` (line 55). Lovable commits to the same
REM     branch, so the remote is never inside our history and the push is ALWAYS
REM     rejected with "fetch first".
REM   - It was written for a single commit (4e9d0b2) that is already in history.
REM
REM USE INSTEAD: Fixed\root-tools\PULL_PUSH.bat
REM   1. Commits your current work (if any)
REM   2. Fetches GitHub's real state
REM   3. Merges with -X ours (our version wins on conflicts)
REM   4. Runs VERIFY_ROOT.bat (proves the tree Lovable builds is clean)
REM   5. Pushes
REM
REM If you really, really want to run this anyway, set FORCE_PUSH_NOW=1
REM before calling it. You will still need to delete .git\index.lock afterwards.

if not defined FORCE_PUSH_NOW (
  echo ================================================================
  echo  REFUSAL: PUSH_NOW.bat is disabled
  echo ================================================================
  echo This script runs 'git status' which leaves an unrecoverable index.lock
  echo and does a bare push that Lovable's same-branch commits reject.
  echo.
  echo Use: Fixed\root-tools\PULL_PUSH.bat
  echo ^(or set FORCE_PUSH_NOW=1 and accept the lock cleanup yourself^)
  echo ================================================================
  pause
  exit /b 1
)

REM RECOMMENDED: build first, then push. This commit was verified only by
REM tsc --noEmit (app code, 0 errors). `vite build` and `vitest run` were never
REM executed against it, so confirm the build before letting Lovable render it.

setlocal
cd /d "C:\Users\LENOVO\Downloads\My Projects\My weather pal"

echo ================================================
echo  1. Local state (FORCED - index.lock will be created)
echo ================================================
git status -sb
echo.
echo Commits that would be pushed:
git log --oneline origin/main..HEAD
echo.

echo ================================================
echo  2. Build check (do NOT skip this)
echo ================================================
echo Running: bun run build
call bun run build
if errorlevel 1 (
  echo.
  echo BUILD FAILED. Nothing was pushed.
  echo Fix the build, or run: git reset --hard origin/main
  echo ^(that discards commit 4e9d0b2 - src\ edits stay on disk as uncommitted changes.^)
  pause
  exit /b 1
)

echo.
echo ================================================
echo  3. Type check
echo ================================================
call bunx tsc --noEmit -p Fixed\my-weather-pal-2-main\verification\tsconfig.appcheck.json
if errorlevel 1 (
  echo.
  echo APP TYPE CHECK FAILED. Nothing was pushed.
  pause
  exit /b 1
)

echo.
echo ================================================
echo  4. Push to main
echo ================================================
echo (normal fast-forward push - no force, no history rewrite)
git push origin main
if errorlevel 1 (
  echo.
  echo PUSH FAILED. The commit is still local; try again or check network/credentials.
  pause
  exit /b 1
)

echo.
echo Done. Lovable should now show the i18n namespace fix and the rest of src\.
echo Give it a minute, then reload the editor and check the rendered app.
pause
