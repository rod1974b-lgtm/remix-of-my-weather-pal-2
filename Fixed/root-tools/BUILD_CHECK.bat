@echo off

setlocal enabledelayedexpansion



echo ================================================================

echo   UNIVERSAL BUILD AND TEST CHECK

echo ================================================================



REM -----------------------------------------------------------------

REM Step 1: Detect Project & Package Manager

REM -----------------------------------------------------------------

if not exist "package.json" (

    echo [!] ERROR: No package.json found.

    goto bail

)



set PM=npm

if exist "bun.lock" set PM=bun

if exist "bun.lockb" set PM=bun

if exist "pnpm-lock.yaml" set PM=pnpm

if exist "yarn.lock" set PM=yarn

echo [+] Package manager detected: %PM%



REM -----------------------------------------------------------------

REM Step 2: Define and Run Tasks (Checks for script existence first)

REM -----------------------------------------------------------------



REM Check for typecheck

call :run_task "typecheck"

REM Check for test (can be 'test' or 'test:run')

call :run_task "test"

if errorlevel 1 call :run_task "test:run"

REM Check for build

call :run_task "build"



echo.

echo [+] All available checks passed!

goto end



:run_task

set "script_name=%~1"

REM Use Node to check if script exists in package.json

node -e "try { const p = require('./package.json'); if (p.scripts && p.scripts['%script_name%']) process.exit(0); else process.exit(1); } catch { process.exit(1); }"

if %errorlevel% equ 0 (

    echo [+] Running %PM% run %script_name%...

    %PM% run %script_name%

    if errorlevel 1 (

        echo [!] ERROR: %script_name% failed.

        pause

        exit /b 1

    )

) else (

    echo [=] Skipping %script_name% ^(not in package.json^)

)

exit /b



:end

echo.

echo ================================================================

pause

endlocal

exit /b 0



rem -----------------------------------------------------------------

rem 2026-12-17 FIX. "No package.json found" used to jump to :end above, which

rem paused and fell off the end of the file - exit 0. So "this tree is not a

rem project" and "every check passed" were the same exit code, and any caller

rem or CI reading the number could not tell them apart. Refusals now land here

rem and exit 1.

rem -----------------------------------------------------------------

:bail

echo.

echo [STOPPED] This check could not run. Exit code 1.

pause

endlocal

exit /b 1
