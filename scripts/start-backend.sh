#!/usr/bin/env bash
# Start the backend on a brand-new SQLite database, so every test run starts
# from the same empty state (data left by earlier runs changes results, e.g.
# the "popular tags" test). backend/dev.db is left untouched.
# Usage: scripts/start-backend.sh   (Ctrl+C to stop)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$ROOT/.testdb"
export DATABASE_URL="file:$ROOT/.testdb/run-$(date +%Y%m%d-%H%M%S).db"
# Same development-only secret as `make run` in backend/Makefile.
export JWT_SECRET='dxLmhnE0pRY2+vUlu+i5Pxh8LTxLBTgBWdp82W74mMs='

cd "$ROOT/backend"
bun x prisma db push >/dev/null
echo "Using fresh database: $DATABASE_URL"
exec bun run dev
