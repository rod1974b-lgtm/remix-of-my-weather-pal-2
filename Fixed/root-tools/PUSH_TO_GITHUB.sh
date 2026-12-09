#!/bin/bash
# Push local commits to GitHub - safe version that doesn't reinitialize the repo
set -euo pipefail

cd "/c/Users/LENOVO/Downloads/My Projects/My weather pal"

echo "=== Current branch and status ==="
git status -sb
echo
echo "=== Commits ahead of origin/main ==="
git log --oneline origin/main..HEAD
echo

read -p "Proceed with push to origin/main? (y/N): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Aborted."
    exit 1
fi

echo "Pushing to origin/main..."
git push origin main

if [ $? -eq 0 ]; then
    echo
    echo "Done. Lovable should now show the updated code."
    echo "Give it a minute, then reload the editor and check the rendered app."
else
    echo
    echo "PUSH FAILED. The commits are still local; try again or check network/credentials."
    exit 1
fi