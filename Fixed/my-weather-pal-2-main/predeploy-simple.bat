@echo off
:: =============================================================================
:: My Weather Pal - Quick Pre-Deploy (Essential Checks Only)
:: =============================================================================
:: Runs: install -> typecheck -> lint -> test -> build
:: Use for quick verification during development.
:: =============================================================================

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

call :run "npm ci --legacy-peer-deps" "Install dependencies"
call :run "npx tsc --noEmit" "TypeScript type-check"
call :run "npm run lint" "ESLint + Prettier"
call :run "npm run test:run" "Unit tests"
call :run "npm run build" "Production build"

echo.
call :printHeader "ALL ESSENTIAL CHECKS PASSED [OK]"
echo %GREEN%%BOLD%Ready to deploy.%RESET%
exit /b 0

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