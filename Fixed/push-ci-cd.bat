@echo off
cd /d "C:\Users\LENOVO\Downloads\My Projects\My weather pal\Fixed\my-weather-pal-fixed-v2"

echo Checking git status...
git status

echo Adding ci-cd.yml...
git add .github/workflows/ci-cd.yml

echo Enter commit message (or press Enter for default):
set /p commitMsg=

if "%commitMsg%"=="" (
    set commitMsg="Add CI/CD workflow with Bun"
)

echo Committing...
git commit -m "%commitMsg%"

echo Pushing to GitHub...
git push

echo.
echo Done! The CI/CD workflow file has been pushed to GitHub.
pause