@echo off
setlocal enabledelayedexpansion

echo ========================================
echo   Push Any Project to Any GitHub Repo
echo ========================================
echo.

REM Check if we're in a git repo
git status >nul 2>&1
if errorlevel 1 (
    echo [+] No git repo found. Initializing...
    git init
    if errorlevel 1 (
        echo [!] ERROR: git init failed.
        goto end
    )
)

REM Get target repository URL
set /p repo_url="Enter target repository URL (e.g. https://github.com/user/repo.git): "
if "%repo_url%"=="" (
    echo [!] ERROR: No URL provided.
    goto end
)

REM Get git user name (optional)
set /p git_name="Enter git user name (or press Enter to keep current): "
if not "%git_name%"=="" (
    git config user.name "%git_name%"
)

REM Get git user email (optional)
set /p git_email="Enter git user email (or press Enter to keep current): "
if not "%git_email%"=="" (
    git config user.email "%git_email%"
)

REM Stage all files
echo [+] Staging all files...
git add .
if errorlevel 1 (
    echo [!] ERROR: git add failed.
    goto end
)

REM Commit message
set /p commit_msg="Enter commit message: "
if "%commit_msg%"=="" (
    set commit_msg=Automated commit
)

echo [+] Committing changes...
git commit -m "%commit_msg%"
if errorlevel 1 (
    echo [!] Commit may have had nothing to change, or failed.
)

REM Remove existing origin if present, then add new one
git remote remove origin 2>nul
git remote add origin "%repo_url%"
if errorlevel 1 (
    echo [!] ERROR: Failed to add remote origin.
    goto end
)

REM Push to master/main
echo [+] Pushing to remote...
git branch -M master
git push -u origin master
if errorlevel 1 (
    echo [!] Push to master failed. Trying main...
    git branch -M main
    git push -u origin main
)

echo.
echo ========================================
echo   Done! Your project is now on GitHub.
echo ========================================

:end
pause
endlocal
