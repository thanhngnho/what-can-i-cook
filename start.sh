#!/usr/bin/env bash
# Install, build, and run the complete app with one local server.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
ROOT="$PWD"
if ! command -v python3 >/dev/null || ! command -v npm >/dev/null; then
  echo "Please install Python 3.10+ and Node.js 20.19+ (or 22+) before running this script."
  exit 1
fi
python3 -c 'import sys; assert sys.version_info >= (3,10), "Python 3.10 or newer required"'
echo "Preparing Python backend..."
cd "$ROOT/backend"
if [ ! -d .venv ]; then python3 -m venv .venv; fi
.venv/bin/python -m pip install -r requirements.txt
echo "Building React frontend..."
cd "$ROOT/frontend"
npm ci
npm run build
cd "$ROOT/backend"
PORT="${PORT:-8000}"
echo ""
echo "Open http://127.0.0.1:$PORT in your browser. Keep this terminal open."
echo "Press Ctrl+C to stop the server."
exec .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port "$PORT"
