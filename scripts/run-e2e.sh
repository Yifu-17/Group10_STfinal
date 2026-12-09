#!/usr/bin/env bash
# Run the official RealWorld E2E suite against the local backend.
# Requires the backend to be running (cd backend && make run).
# Usage: scripts/run-e2e.sh [extra playwright args]
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export API_BASE="${API_BASE:-http://localhost:3000/api}"
# Lets our tests in tests/ import @playwright/test from frontend/node_modules.
export NODE_PATH="$ROOT/frontend/node_modules"

bun "$ROOT/scripts/seed.ts"
cd "$ROOT/frontend"
bunx playwright test --grep-invert @security "$@"
