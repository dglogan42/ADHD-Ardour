#!/usr/bin/env bash
# One-shot: publish adhd-vibes-control to GitHub.
# Run AFTER installing git:  sudo apt install -y git
# Auth: when prompted for a password, paste a GitHub Personal Access Token
# (Settings > Developer settings > Tokens), not your account password.
set -euo pipefail

cd "$(dirname "$0")"   # the project directory, wherever this script lives
REMOTE="https://github.com/dglogan42/ADHD-Ardour.git"

# Init once; .gitignore already excludes node_modules/, dist/, *.log
[ -d .git ] || git init

# Identity (only sets if missing; tweak if you prefer different values)
git config user.name  >/dev/null 2>&1 || git config user.name  "dglogan42"
git config user.email >/dev/null 2>&1 || git config user.email "david_logan_nz@outlook.com"

git add -A
git diff --cached --quiet || git commit -m "Initial commit: ADHD Vibes Ardour control surface"
git branch -M main

# Add the remote, or update it if it already points somewhere
if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$REMOTE"
else
  git remote add origin "$REMOTE"
fi

git push -u origin main
echo "Pushed to $REMOTE"
