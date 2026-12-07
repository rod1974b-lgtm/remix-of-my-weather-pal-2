@echo off
setlocal enabledelayedexpansion

echo ================================================================
echo   UNIVERSAL NODE.JS DEV RUNNER - Start to Finish
echo ================================================================
echo.

REM -----------------------------------------------------------------
REM Step 1: Check for Node.js
REM -----------------------------------------------------------------
node -v >nul 2>&1
if errorlevel 1 (
    echo [!] ERROR: Node.js is not installed.
    echo     Please install it from https://nodejs.org/
    goto end
)
echo [+] Node.js found.

REM -----------------------------------------------------------------
REM Step 2: Identify Project & Package Manager
REM -----------------------------------------------------------------
if not exist "package.json" (
    echo [!] ERROR: No package.json found in this folder.
    echo     This script must be run from the root of a Node.js project.
    goto end
)

set PM=npm
if exist "bun.lock" set PM=bun
if exist "bun.lockb" set PM=bun
if exist "pnpm-lock.yaml" set PM=pnpm
if exist "yarn.lock" set PM=yarn

echo [+] Detected project type. Using package manager: %PM%

REM -----------------------------------------------------------------
REM Step 3: Check for Environment Variables
REM -----------------------------------------------------------------
if not exist ".env" (
    if exist ".env.example" (
        echo [!] WARNING: .env file missing, but .env.example exists.
        set /p create_env="Create .env from .env.example now? (y/n): "
        if /i "!create_env!"=="y" (
            copy .env.example .env
            echo [+] Created .env file. Please edit it with your real keys.
        )
    ) else (
        echo [=] Note: No .env or .env.example found.
    )
)

REM -----------------------------------------------------------------
REM Step 4: Maintenance / Force Reinstall
REM -----------------------------------------------------------------
if exist "node_modules" (
    set /p clean_start="node_modules exists. Force a clean reinstall? (y/n): "
    if /i "!clean_start!"=="y" (
        echo [+] Removing old node_modules...
        rmdir /s /q node_modules 2>nul
        if exist "package-lock.json" del /f /q package-lock.json 2>nul
        if exist "pnpm-lock.yaml" del /f /q pnpm-lock.yaml 2>nul
        if exist "yarn.lock" del /f /q yarn.lock 2>nul
        if exist "bun.lock" del /f /q bun.lock 2>nul
    )
)

REM -----------------------------------------------------------------
REM Step 5: Install Dependencies
REM -----------------------------------------------------------------
if not exist "node_modules" (
    echo [+] Installing dependencies with %PM%...
    if "%PM%"=="npm" npm install
    if "%PM%"=="bun" bun install
    if "%PM%"=="pnpm" pnpm install
    if "%PM%"=="yarn" yarn install

    if errorlevel 1 (
        echo [!] ERROR: Dependency installation failed.
        goto end
    )
)

REM -----------------------------------------------------------------
REM Step 6: Launch Dev Server
REM -----------------------------------------------------------------
echo.
echo [+] Launching development server...
echo [=] Press Ctrl+C to stop the server when finished.
echo.

if "%PM%"=="npm" npm run dev
if "%PM%"=="bun" bun dev
if "%PM%"=="pnpm" pnpm dev
if "%PM%"=="yarn" yarn dev

:end
echo.
echo ================================================================
echo   Session ended.
echo ================================================================
pause
endlocal
