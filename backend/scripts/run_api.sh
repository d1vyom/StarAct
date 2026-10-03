#!/usr/bin/env bash
# Dev helper: run the StarAct API on port 8000 with reload-free startup.
set -euo pipefail
cd "$(dirname "$0")/.."
exec python3 -m uvicorn app.main:app --host 127.0.0.1 --port 8000 "$@"
