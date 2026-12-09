#!/bin/bash
# Push local commits to GitHub - safe version that doesn't reinitialize the repo
# 2026-12-09: added fast-forward failure handling. Lovable commits to the same
# branch, so a bare push is rejected with "fetch first". This script now detects
# that exact message and tells you exactly what to do (run the PULL_PUSH helper).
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
git push origin main 2>&1 | tee "/tmp/mwp-push.log"
RC=${PIPESTATUS[0]}

if [ $RC -ne 0 ]; then
    echo
    echo "================================================================"
    echo "  PUSH REJECTED"
    echo "================================================================"
    cat "/tmp/mwp-push.log"
    echo

    # Detect the exact Lovable-on-same-branch rejection
    if grep -qi "fetch first" "/tmp/mwp-push.log"; then
        echo "GitHub has commits this machine does not have (Lovable pushed to main)."
        echo "A bare push cannot work - the remote is not inside our history."
        echo
        echo "The fix is to bring those commits in, keep OUR version where both sides"
        echo "edited the same file, and then push. Run this instead:"
        echo
        echo "    cd \"/c/Users/LENOVO/Downloads/My Projects/My weather pal\""
        echo "    cmd /c Fixed\\root-tools\\PULL_PUSH.bat"
        echo
        echo "PULL_PUSH.bat will:"
        echo "  1. Commit your current work (if any)"
        echo "  2. Fetch GitHub's real state"
        echo "  3. Merge with -X ours  (our version wins on conflicts)"
        echo "  4. Run VERIFY_ROOT.bat  (proves the tree Lovable builds is clean)"
        echo "  5. Push"
        echo
        echo "If you already committed and just want the merge+push, run PULL_PUSH.bat"
        echo "directly - it detects what's already done."
    else
        echo "Network, credentials, or proxy problem. The commits are still local."
    fi

    echo "================================================================"
    exit 1
fi

echo
echo "Done. Lovable should now show the updated code."
echo "Give it a minute, then reload the editor and check the rendered app."