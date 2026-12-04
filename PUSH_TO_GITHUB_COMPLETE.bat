@echo off
setlocal enabledelayedexpansion

echo ================================================================
echo   COMPLETE PROJECT PUSH - Start to Finish
echo ================================================================
echo.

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
) else (
    echo [+] Git repository already exists.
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
REM Step 3: Stage all files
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
) else (
    echo [+] Commit created.
)

REM -----------------------------------------------------------------
REM Step 5: Set remote origin
REM -----------------------------------------------------------------
set /p repo_url="Enter target GitHub repository URL (e.g. https://github.com/user/repo.git): "
if "%repo_url%"=="" (
    echo [!] ERROR: No repository URL provided.
    goto end
)

REM Remove existing origin if present, then add new one
git remote remove origin 2>nul
git remote add origin "%repo_url%"
if errorlevel 1 (
    echo [!] ERROR: Failed to add remote origin.
    goto end
)
echo [+] Remote origin added: %repo_url%

REM -----------------------------------------------------------------
REM Step 6: Push to GitHub
REM -----------------------------------------------------------------
echo [+] Renaming branch to master...
git branch -M master

echo [+] Pushing to GitHub...
git push -u origin master

if errorlevel 1 (
    echo [=] Push to master failed. Trying main branch...
    git branch -M main
    git push -u origin main
    if errorlevel 1 (
        echo [!] ERROR: Push failed. Check your credentials and repository URL.
        goto end
    )
)

echo.
echo ================================================================
echo   SUCCESS! Your project has been pushed to GitHub.
echo ================================================================
echo     Repository: %repo_url%
echo     Branch: master (or main if fallback was used)
echo ================================================================

:end
pause
endlocal
