@echo off
setlocal enabledelayedexpansion

echo ================================================================
echo   COMPLETE PROJECT PUSH - Start to Finish (All Branches)
echo ================================================================

REM -----------------------------------------------------------------
REM Step 0: Check git is available
REM -----------------------------------------------------------------
where git >nul 2>&1
if errorlevel 1 (
    echo [!] ERROR: Git is not installed or not in PATH.
    echo     Please install Git from https://git-scm.com/
    goto end
)
echo [+] Git found.

REM -----------------------------------------------------------------
REM Step 1: Check if we're in a git repo
REM -----------------------------------------------------------------
git status >nul 2>&1
if errorlevel 1 (
    echo [+] No git repository found. Initializing new repo...
    git init
    if errorlevel 1 (
        echo [!] ERROR: git init failed.
        goto end
    )
    echo [+] Git repository initialized.
)

REM -----------------------------------------------------------------
REM Step 2: Configure user identity (prompt if missing)
REM -----------------------------------------------------------------
git config user.name >nul 2>&1
if errorlevel 1 (
    set /p git_name="Enter your Git user name: "
    if not "%git_name%"=="" git config user.name "%git_name%"
)

git config user.email >nul 2>&1
if errorlevel 1 (
    set /p git_email="Enter your Git user email: "
    if not "%git_email%"=="" git config user.email "%git_email%"
)

echo [+] Git identity configured.

REM -----------------------------------------------------------------
REM Step 3: Get current branch
REM -----------------------------------------------------------------
for /f "tokens=*" %%a in ('git branch --show-current 2^>nul') do set current_branch=%%a

REM -----------------------------------------------------------------
REM Step 3: Ask which branch to push to
REM -----------------------------------------------------------------
echo [+] Current branch: %current_branch%
set /p target_branch="Enter branch name to push to (or press Enter for current): "
if "%target_branch%"=="" set target_branch=%current_branch%

REM Check if target branch exists
git show-ref --verify --quiet refs/heads/%target_branch% 2>nul
if errorlevel 1 (
    echo [+] Branch "%target_branch%" not found.
    echo [+] Creating branch...
    git branch %target_branch%
    if errorlevel 1 (
        echo [!] ERROR: Failed to create branch %target_branch%
        goto end
    )
)

REM Switch to target branch if different from current
if /i not "%current_branch%"=="%target_branch%" (
    echo [+] Switching to branch %target_branch%...
    git checkout %target_branch%
    if errorlevel 1 (
        echo [!] ERROR: Failed to checkout %target_branch%
        goto end
    )
)

REM -----------------------------------------------------------------
REM Step 4: Stage all files
REM -----------------------------------------------------------------
echo [+] Staging all files...
git add .
if errorlevel 1 (
    echo [!] ERROR: git add failed.
    goto end
)
echo [+] Files staged.

REM -----------------------------------------------------------------
REM Step 4: Commit changes
REM -----------------------------------------------------------------
set /p commit_msg="Enter commit message: "
if "%commit_msg%"=="" set commit_msg=Initial commit

echo [+] Committing changes...
git commit -m "%commit_msg%"
if errorlevel 1 (
    echo [=] No changes to commit or commit failed. Continuing...
)

REM -----------------------------------------------------------------
REM Step 5: Push to the target branch
REM -----------------------------------------------------------------
echo [+] Pushing to %target_branch%...
git push -u origin %target_branch%

if errorlevel 1 (
    echo [!] ERROR: Push failed.
    goto end
)

echo.
echo ================================================================
echo   SUCCESS! Pushed to %target_branch% branch.
echo ================================================================

:end
pause
endlocal