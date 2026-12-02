#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

pkg update -y
pkg install -y nodejs-lts git

PROJECT_DIR="${PROJECT_DIR:-$HOME/fallen-bot}"
if [ ! -d "$PROJECT_DIR/.git" ]; then
  echo "Clone or copy the FALLEN project into $PROJECT_DIR first."
  exit 1
fi

cd "$PROJECT_DIR"
npm ci
mkdir -p database auth
[ -f .env ] || cp .env.example .env

if command -v termux-wake-lock >/dev/null 2>&1; then termux-wake-lock || true; fi
printf '\nFALLEN is ready. Edit .env, then run: npm start\n'
