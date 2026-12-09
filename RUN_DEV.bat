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

REM Step 4: Install Dependencies (only if missing - safer default)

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

) else (

    echo [=] node_modules exists. Use 'npm run reinstall' or delete node_modules to force reinstall.

)



REM -----------------------------------------------------------------

REM Step 5: Launch Dev Server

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
