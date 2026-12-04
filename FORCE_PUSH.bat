@echo off
setlocal enabledelayedexpansion

echo ================================================================
echo   FORCE PUSH OVERRIDE - Start to Finish
echo ================================================================

where git >nul 2>&1
if errorlevel 1 (
    echo [!] ERROR: Git is not installed.
    goto end
)

set /p repo_url="Enter target GitHub repository URL: "
if "%repo_url%"=="" goto end

git remote remove origin 2>nul
git remote add origin "%repo_url%"

for /f "tokens=*" %%a in ('git branch --show-current 2^>nul') do set current_branch=%%a
if "%current_branch%"=="" set current_branch=main

echo [+] Staging and committing all files...
git add .
set /p commit_msg="Enter commit message: "
if "%commit_msg%"=="" set commit_msg=Update project
git commit -m "%commit_msg%"

echo [+] Force pushing to origin %current_branch%...
git push -u origin %current_branch% --force

if errorlevel 1 (
    echo [!] Force push failed.
) else (
    echo.
    echo ================================================================
    echo   SUCCESS! Force pushed to GitHub.
    echo ================================================================
)

:end
pause
endlocal