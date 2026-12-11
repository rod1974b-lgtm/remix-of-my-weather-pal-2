@echo off
REM Push the commit Claude prepared on 2026-12-06 (4e9d0b2) to GitHub / Lovable.
REM
REM Claude could not push: github.com is not reachable from its sandbox
REM (git push returns "Received HTTP code 403 from proxy after CONNECT").
REM The commit is already made locally; main is ahead of origin/main by 1.
REM
REM RECOMMENDED: build first, then push. This commit was verified only by
REM tsc --noEmit (app code, 0 errors). `vite build` and `vitest run` were never
REM executed against it, so confirm the build before letting Lovable render it.

setlocal
cd /d "C:\Users\LENOVO\Downloads\My Projects\My weather pal"

echo ================================================
echo  1. Local state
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
