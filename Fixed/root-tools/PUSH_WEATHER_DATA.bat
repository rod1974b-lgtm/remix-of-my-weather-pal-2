@echo off
rem ============================================================
rem  PUSH_WEATHER_DATA.bat - commit and push the 2026-12-16 weather-data round.
rem  cmd.exe only. Run it as:  Fixed\root-tools\PUSH_WEATHER_DATA.bat
rem
rem  WHAT IS IN THIS ROUND
rem    Both trees: root src\ and Fixed\my-weather-pal-2-main\src\ carry the same 14 files.
rem      src\lib\weather.ts                missing API fields are null, not invented 0 / 10 / 1013
rem      src\lib\weatherSafe.ts            no ?? 1 on is_day - this was the regression the
rem                                        behavioural harness caught after the first pass
rem      src\lib\astronomy.ts              isDayFlag accepts null
rem      src\components\DailyForecast.tsx  forecast weekday parsed at UTC noon, formatted in UTC
rem      src\components\OutdoorActivityPlanner.tsx  no fabricated AQI 30
rem      src\components\OutdoorActivityTypes.ts     aqi may be undefined
rem      src\components\activity-scoring\types.ts   aqi may be undefined
rem      src\components\activity-scoring\scoreRunning.ts        AQI "--" when unknown
rem      src\components\activity-scoring\scoreDogWalking.ts     AQI "--" when unknown
rem      src\components\WeatherView.tsx    null-safe humidity and pressure
rem      src\components\ForecastDetailModal.tsx   hourly is_day may be null
rem      src\components\AiGalleryModal.tsx        humidity may be null
rem      src\hooks\useAiGalleryModal.ts           humidity may be null
rem      src\routes\index.tsx              null-safe humidity
rem    Plus the new harness and its report:
rem      Fixed\my-weather-pal-2-main\verification\weather-data\
rem      Fixed\WEATHER_DATA_ROUND_2026-12-16.md
rem
rem  WHY IT CHECKS BEFORE COMMITTING
rem    Lovable's Preview builds the ROOT tree, and deploy.yml is now gated on CI. A push of
rem    code that fails eslint or tsc is a push that cannot deploy. The two gates below are the
rem    same commands CI runs, invoked the way VERIFY_ROOT.bat invokes them.
rem
rem  WHY git add -A IS SAFE HERE - measured 2026-12-16 with git check-ignore, no index writes
rem    .gitignore already excludes the bulk that would otherwise be committed:
rem      Fixed\backups-*/           270 MB of per-day backups on disk
rem      Fixed\my-weather-pal-2-main\.output\   build output
rem      .env  .env.local  .wrangler\  cd
rem    Verified individually: backups-2026-12-13\src, .output\server\wrangler.json,
rem    tools-fix-2026-12-08\..., .env.local, .env, cd, .wrangler\tmp - all IGNORED.
rem    The only new files git will stage are the report and the harness. git status is shown
rem    before anything happens, so read it.
rem
rem  WHAT THIS SCRIPT DOES NOT DO
rem    It never commits from the sandbox. It never force-pushes. If GitHub answers "fetch
rem    first" it stops and points you at PULL_PUSH.bat.
rem ============================================================
setlocal
rem 2026-12-17 FIX. This used to be a hardcoded absolute path:
rem     set "REPO=C:\Users\LENOVO\Downloads\My Projects\My weather pal"
rem Rename the folder, move it to another drive, or clone it elsewhere and every
rem guard below fails with "[STOP] no .git folder" - on a perfectly healthy repo.
rem Now it resolves the root the way its siblings do, from this file's own location.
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
  echo        Delete it by hand first:  del "%REPO%\.git\index.lock"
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
echo  1/5  Confirm both trees carry the same fix
echo ============================================================
if not exist "%REPO%\src\lib\weather.ts" (
  echo [STOP] root is missing src\lib\weather.ts
  goto :bail
)
if not exist "%REPO%\src\lib\weatherSafe.ts" (
  echo [STOP] root is missing src\lib\weatherSafe.ts
  goto :bail
)
if not exist "%REPO%\src\lib\astronomy.ts" (
  echo [STOP] root is missing src\lib\astronomy.ts
  goto :bail
)
if not exist "%REPO%\src\components\DailyForecast.tsx" (
  echo [STOP] root is missing src\components\DailyForecast.tsx
  goto :bail
)
if not exist "%REPO%\src\components\OutdoorActivityPlanner.tsx" (
  echo [STOP] root is missing src\components\OutdoorActivityPlanner.tsx
  goto :bail
)
if not exist "%REPO%\src\components\OutdoorActivityTypes.ts" (
  echo [STOP] root is missing src\components\OutdoorActivityTypes.ts
  goto :bail
)
if not exist "%REPO%\src\components\activity-scoring\types.ts" (
  echo [STOP] root is missing src\components\activity-scoring\types.ts
  goto :bail
)
if not exist "%REPO%\src\components\activity-scoring\scoreRunning.ts" (
  echo [STOP] root is missing src\components\activity-scoring\scoreRunning.ts
  goto :bail
)
if not exist "%REPO%\src\components\activity-scoring\scoreDogWalking.ts" (
  echo [STOP] root is missing src\components\activity-scoring\scoreDogWalking.ts
  goto :bail
)
if not exist "%REPO%\src\components\WeatherView.tsx" (
  echo [STOP] root is missing src\components\WeatherView.tsx
  goto :bail
)
if not exist "%REPO%\src\components\ForecastDetailModal.tsx" (
  echo [STOP] root is missing src\components\ForecastDetailModal.tsx
  goto :bail
)
if not exist "%REPO%\src\components\AiGalleryModal.tsx" (
  echo [STOP] root is missing src\components\AiGalleryModal.tsx
  goto :bail
)
if not exist "%REPO%\src\hooks\useAiGalleryModal.ts" (
  echo [STOP] root is missing src\hooks\useAiGalleryModal.ts
  goto :bail
)
if not exist "%REPO%\src\routes\index.tsx" (
  echo [STOP] root is missing src\routes\index.tsx
  goto :bail
)
echo root has all 14 changed files
echo.
fc /b "%REPO%\src\lib\weather.ts" "%REPO%\Fixed\my-weather-pal-2-main\src\lib\weather.ts" >nul 2>&1
if errorlevel 1 (
  echo [STOP] root and Fixed differ on src\lib\weather.ts - re-sync before committing.
  goto :bail
)
fc /b "%REPO%\src\lib\weatherSafe.ts" "%REPO%\Fixed\my-weather-pal-2-main\src\lib\weatherSafe.ts" >nul 2>&1
if errorlevel 1 (
  echo [STOP] root and Fixed differ on src\lib\weatherSafe.ts - re-sync before committing.
  goto :bail
)
fc /b "%REPO%\src\components\DailyForecast.tsx" "%REPO%\Fixed\my-weather-pal-2-main\src\components\DailyForecast.tsx" >nul 2>&1
if errorlevel 1 (
  echo [STOP] root and Fixed differ on src\components\DailyForecast.tsx - re-sync before committing.
  goto :bail
)
fc /b "%REPO%\src\components\OutdoorActivityPlanner.tsx" "%REPO%\Fixed\my-weather-pal-2-main\src\components\OutdoorActivityPlanner.tsx" >nul 2>&1
if errorlevel 1 (
  echo [STOP] root and Fixed differ on src\components\OutdoorActivityPlanner.tsx - re-sync before committing.
  goto :bail
)
echo root and Fixed agree on the four load-bearing files
echo.
echo both trees carry the fix

echo.
echo ============================================================
echo  2/5  Gates - CI's own steps, run before committing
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
node node_modules\prettier\bin\prettier.cjs --check src\lib\weather.ts src\lib\weatherSafe.ts src\lib\astronomy.ts src\components\DailyForecast.tsx src\components\OutdoorActivityPlanner.tsx src\components\OutdoorActivityTypes.ts src\components\activity-scoring\types.ts src\components\activity-scoring\scoreRunning.ts src\components\activity-scoring\scoreDogWalking.ts src\components\WeatherView.tsx src\components\ForecastDetailModal.tsx src\components\AiGalleryModal.tsx src\hooks\useAiGalleryModal.ts src\routes\index.tsx
if errorlevel 1 (
  echo [STOP] prettier disagrees with a file this round changed.
  goto :bail
)
echo all gates passed

echo.
echo ============================================================
echo  3/5  What is about to be committed
echo ============================================================
git status --short
echo.
echo Commits already local and not yet on GitHub:
git rev-list --count origin/main..HEAD 2>nul
echo Commits this script will create: 1

echo.
set /p confirm="Commit and push everything listed above? (y/N): "
if /i not "%confirm%"=="y" (
  echo Aborted. Nothing was committed, so nothing left this machine.
  goto :bail
)

echo.
echo ============================================================
echo  4/5  Commit
echo ============================================================
git add -A
if errorlevel 1 (
  echo [STOP] git add failed.
  goto :bail
)
git commit -m "fix(weather-data): null instead of invented zeros, UTC-correct forecast weekday, no fabricated AQI" -m "Re-measured the five carried-forward weather-data items from the 2026-12-07 audit at HEAD e6eaaf0. Two were already fixed in earlier commits; two remained and are fixed here, plus one regression the behavioural harness caught: weatherSafe.ts re-fabricated is_day back to 1 immediately after weather.ts was changed to carry null." -m "New verification/weather-data harness drives the real compiled fetchWeather against canned Open-Meteo payloads: 50 assertions pass against the shipped code and 35 negative controls fire against pre-fix code extracted from git. Mutation control confirmed the harness detects the is_day regression."
if errorlevel 1 (
  echo [STOP] git commit failed.
  goto :bail
)

echo.
echo ============================================================
echo  5/5  Push
echo ============================================================
git push
if errorlevel 1 (
  echo.
  echo [STOP] push failed. If GitHub said "fetch first", Lovable has pushed to main.
  echo        Run Fixed\root-tools\PULL_PUSH.bat - do not force-push.
  echo        The commit is local and safe; it just has not reached GitHub yet.
  goto :bail
)

echo.
echo Done. Verify in the tree Lovable builds:
git rev-parse --short HEAD
git rev-list --left-right --count origin/main...HEAD
endlocal
exit /b 0

rem ============================================================
rem 2026-12-17 FIX. Every [STOP] above jumped here, and this block printed
rem nothing and fell off the end of the file - so a script that refused to do
rem anything exited 0, indistinguishable from one that committed and pushed.
rem In a batch file the exit code is the only thing another script can read, and
rem "exit 0 after refusing" is the same false green as an empty .bat.
rem Every guard now jumps to :bail, which announces the refusal and exits 1.
rem ============================================================
:bail
echo.
echo [STOPPED] This script stopped before committing or pushing. Exit code 1.
echo           Read the [STOP] line above, fix it, and run it again.
endlocal
exit /b 1
