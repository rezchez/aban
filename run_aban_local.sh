#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PG_BIN="/home/hosein/hesabix_env/bin"
PG_DATA="/home/hosein/hesabix_data"
PG_LOG="/home/hosein/hesabix_pg.log"
UVICORN_BIN="/home/hosein/hesabix_env/bin/uvicorn"
NODE_BIN="/home/hosein/.local/node/bin"

API_DIR="$ROOT_DIR/abanAPI"
FRONTEND_DIR="$ROOT_DIR/frontend"
API_LOG="/tmp/aban_api.log"
FRONTEND_LOG="/tmp/aban_frontend.log"

if [[ "${1:-}" == "--stop" ]]; then
  echo "Stopping Aban local services..."
  pkill -f "uvicorn app.main:app --host 0.0.0.0 --port 8000" 2>/dev/null || true
  pkill -f "next dev --turbopack -p 3005" 2>/dev/null || true
  if "$PG_BIN/pg_isready" -h localhost -p 5432 >/dev/null 2>&1; then
    "$PG_BIN/pg_ctl" -D "$PG_DATA" stop >/dev/null 2>&1 || true
  fi
  echo "Stopped."
  exit 0
fi

echo "=== Starting Aban Local Environment ==="

# 1. PostgreSQL
if "$PG_BIN/pg_isready" -h localhost -p 5432 >/dev/null 2>&1; then
  echo "[OK] PostgreSQL is already running on port 5432."
else
  echo "[..] Starting PostgreSQL..."
  "$PG_BIN/pg_ctl" -D "$PG_DATA" -l "$PG_LOG" start
  "$PG_BIN/pg_isready" -h localhost -p 5432 >/dev/null 2>&1
  echo "[OK] PostgreSQL started on port 5432."
fi

# 2. FastAPI Backend (port 8000)
if ss -tln 2>/dev/null | grep -q ":8000 "; then
  echo "[OK] FastAPI backend is already running on port 8000."
else
  echo "[..] Starting FastAPI backend on http://0.0.0.0:8000 ..."
  (
    cd "$API_DIR"
    nohup "$UVICORN_BIN" app.main:app --host 0.0.0.0 --port 8000 --reload >"$API_LOG" 2>&1 &
  )
  sleep 2
  echo "[OK] FastAPI started (log: $API_LOG)."
fi

# 3. Next.js Frontend (port 3005)
if ss -tln 2>/dev/null | grep -q ":3005 "; then
  echo "[OK] Next.js frontend is already running on port 3005."
else
  echo "[..] Starting Next.js frontend on http://localhost:3005 ..."
  (
    cd "$FRONTEND_DIR"
    export PATH="$HOME/.bun/bin:$NODE_BIN:$PATH"
    if command -v bun >/dev/null 2>&1; then
      nohup bun run dev >"$FRONTEND_LOG" 2>&1 &
    else
      nohup npm run dev >"$FRONTEND_LOG" 2>&1 &
    fi
  )
  sleep 2
  echo "[OK] Next.js started (log: $FRONTEND_LOG)."
fi

echo ""
echo "Aban Local is ready:"
echo "  Frontend: http://localhost:3005"
echo "  Backend:  http://localhost:8000"
echo "  Stop all: $ROOT_DIR/run_aban_local.sh --stop"
