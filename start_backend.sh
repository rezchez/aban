#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API_DIR="$SCRIPT_DIR/hesabixAPI"

cd "$API_DIR"

if [ ! -d ".venv" ]; then
  echo "محیط مجازی .venv یافت نشد. لطفاً ابتدا setup_native.sh را اجرا کنید."
  exit 1
fi

source .venv/bin/activate
echo "Starting Hesabix API on http://localhost:8000 ..."
echo "Swagger docs at: http://localhost:8000/docs"
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
