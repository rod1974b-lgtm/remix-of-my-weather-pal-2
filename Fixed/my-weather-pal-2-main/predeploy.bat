@echo off
:: =============================================================================
:: My Weather Pal - Pre-Deploy Verification Script (Windows)
:: =============================================================================
:: Runs the full pre-deploy checklist automatically.
:: Usage: double-click this file, or run `predeploy.bat` from project root.
:: Exit codes: 0 = success, 1 = failure (check output above)
:: =============================================================================

setlocal enabledelayedexpansion

:: Colors for output (requires Windows 10+ / VT100 support)
for /f %%a in ('echo prompt $E ^| cmd') do set "ESC=%%a"
if not defined ESC set "ESC=["
set "GREEN=%ESC%[92m"
set "RED=%ESC%[91m"
set "YELLOW=%ESC%[93m"
set "CYAN=%ESC%[96m"
set "RESET=%ESC%[0m"
set "BOLD=%ESC%[1m"

:: Helper functions
call :printHeader "My Weather Pal - Pre-Deploy Verification"
echo.

:: -----------------------------------------------------------------------------
:: 1. PREREQUISITE CHECKS
:: -----------------------------------------------------------------------------
call :printStep "1/7" "Checking prerequisites..."

where node >nul 2>&1
if errorlevel 1 (
    call :printError "Node.js not found in PATH. Install from https://nodejs.org/"
    goto :fail
)
for /f "tokens=*" %%v in ('node --version') do set NODE_VER=%%v
call :printOK "Node.js %NODE_VER% found"

where npm >nul 2>&1
if errorlevel 1 (
    call :printError "npm not found in PATH."
    goto :fail
)
for /f "tokens=*" %%v in ('npm --version') do set NPM_VER=%%v
call :printOK "npm %NPM_VER% found"

:: Check package.json exists
if not exist "package.json" (
    call :printError "package.json not found. Run from project root."
    goto :fail
)
call :printOK "package.json found"
echo.

:: -----------------------------------------------------------------------------
:: 2. CLEAN INSTALL
:: -----------------------------------------------------------------------------
call :printStep "2/7" "Clean installing dependencies (npm ci)..."
call :runCmd "npm ci --legacy-peer-deps"
if errorlevel 1 goto :fail
call :printOK "Dependencies installed"
echo.

:: -----------------------------------------------------------------------------
:: 3. TYPESCRIPT TYPE CHECK
:: -----------------------------------------------------------------------------
call :printStep "3/7" "TypeScript strict type-check (tsc --noEmit)..."
call :runCmd "npx tsc --noEmit"
if errorlevel 1 goto :fail
call :printOK "TypeScript: 0 errors"
echo.

:: -----------------------------------------------------------------------------
:: 4. LINT & FORMAT
:: -----------------------------------------------------------------------------
call :printStep "4/7" "ESLint + Prettier..."
call :runCmd "npm run lint"
if errorlevel 1 goto :fail
call :printOK "Lint & format: passed"
echo.

:: -----------------------------------------------------------------------------
:: 5. UNIT TESTS
:: -----------------------------------------------------------------------------
call :printStep "5/7" "Unit tests (vitest run)..."
call :runCmd "npm run test:run"
if errorlevel 1 goto :fail
call :printOK "Unit tests: passed"
echo.

:: -----------------------------------------------------------------------------
:: 6. PRODUCTION BUILD
:: -----------------------------------------------------------------------------
call :printStep "6/7" "Production build (vite build)..."
call :runCmd "npm run build"
if errorlevel 1 goto :fail
call :printOK "Build: succeeded"
echo.

:: -----------------------------------------------------------------------------
:: 7. BUNDLE ANALYSIS (optional - runs only if ANALYZE=true)
:: -----------------------------------------------------------------------------
call :printStep "7/7" "Bundle analysis (ANALYZE=true npm run build)..."
call :runCmd "set ANALYZE=true && npm run build"
if errorlevel 1 (
    call :printWarn "Bundle analysis failed (non-blocking). Check manually with: ANALYZE=true npm run build"
) else (
    call :printOK "Bundle analysis: stats.html generated in dist/"
)
echo.

:: -----------------------------------------------------------------------------
:: SUCCESS
:: -----------------------------------------------------------------------------
call :printHeader "ALL CHECKS PASSED [OK]"
echo %GREEN%%BOLD%Ready for production deployment.%RESET%
echo.
echo Next steps:
echo   1. Review dist/stats.html for bundle size
echo   2. Run 'npm run preview' to test production build locally
echo   3. Deploy dist/ to your hosting platform
echo.
exit /b 0

:: -----------------------------------------------------------------------------
:: FAILURE HANDLER
:: -----------------------------------------------------------------------------
:fail
echo.
call :printHeader "PRE-DEPLOY FAILED [X]"
echo %RED%%BOLD%Fix the errors above before deploying.%RESET%
echo.
exit /b 1

:: -----------------------------------------------------------------------------
:: HELPER ROUTINES
:: -----------------------------------------------------------------------------
:printHeader
echo %CYAN%%BOLD%================================================================================%RESET%
echo %CYAN%%BOLD% %~1 %RESET%
echo %CYAN%%BOLD%================================================================================%RESET%
goto :eof

:printStep
echo %YELLOW%%BOLD%[STEP %~1]%RESET% %~2
goto :eof

:printOK
echo %GREEN%  [OK] %~1%RESET%
goto :eof

:printError
echo %RED%  [X] ERROR: %~1%RESET%
goto :eof

:printWarn
echo %YELLOW%  [!] WARNING: %~1%RESET%
goto :eof

:runCmd
echo %CYAN%  > %~1%RESET%
%~1
exit /b %errorlevel%