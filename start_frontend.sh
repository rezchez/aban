#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if ! command -v flutter >/dev/null 2>&1; then
  for candidate in "/opt/flutter/bin" "/snap/bin" "$HOME/snap/flutter/current/flutter/bin" "$HOME/snap/flutter/common/flutter/bin"; do
    if [ -x "${candidate}/flutter" ]; then
      export PATH="${candidate}:$PATH"
      break
    fi
  done
fi

if ! command -v flutter >/dev/null 2>&1; then
  echo "خطا: Flutter یافت نشد. لطفاً آن را نصب کنید:"
  echo "  sudo snap install flutter --classic"
  exit 1
fi

echo "Starting Hesabix UI (Flutter Web)..."
exec bash run_web.sh --port 8080 --mode debug
