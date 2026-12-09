#!/usr/bin/env bash
# Run both official suites and our tests with one injected bug (or none) and save the reports.
# Usage: scripts/eval-bug.sh baseline     # unmodified app
#        scripts/eval-bug.sh B07          # applies bugs/B07.patch, reverts it afterwards
# Results go to results/<ID>/ (api/report.json, e2e.json, ours.json); compare with scripts/compare.ts.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ID="${1:?usage: scripts/eval-bug.sh <baseline|BXX>}"
OUT="$ROOT/results/$ID"
API="http://localhost:3000/api"

if lsof -nP -iTCP:3000 -sTCP:LISTEN >/dev/null; then
  echo "Port 3000 is in use. Stop your backend first." >&2
  exit 1
fi

if [ "$ID" != baseline ]; then
  PATCH="$ROOT/bugs/$ID.patch"
  git -C "$ROOT" apply "$PATCH"
  echo "Applied $ID"
fi

stop_backend() {
  lsof -t -nP -iTCP:3000 -sTCP:LISTEN | xargs kill 2>/dev/null || true
  while lsof -nP -iTCP:3000 -sTCP:LISTEN >/dev/null; do sleep 0.5; done
}

cleanup() {
  stop_backend
  if [ "$ID" != baseline ]; then
    git -C "$ROOT" apply -R "$PATCH" && echo "Reverted $ID"
  fi
}
trap cleanup EXIT

# Each suite gets its own fresh database, since leftover data changes results.
start_backend() {
  "$ROOT/scripts/start-backend.sh" > "$OUT/backend-$1.log" 2>&1 &
  for _ in $(seq 1 60); do
    curl -sf "$API/tags" >/dev/null && return 0
    sleep 1
  done
  echo "Backend did not start, see $OUT/backend-$1.log" >&2
  exit 1
}

rm -rf "$OUT" && mkdir -p "$OUT/api"

echo "== API suite (Hurl)"
start_backend api
hurl --test --jobs 1 --error-format long \
  --variable "host=http://localhost:3000" --variable "uid=$(date +%s)$$" \
  --report-json "$OUT/api" \
  "$ROOT"/frontend/realworld/specs/api/hurl/*.hurl > "$OUT/api.log" 2>&1 || true
tail -4 "$OUT/api.log"
stop_backend

echo "== E2E suite (Playwright)"
start_backend e2e
PLAYWRIGHT_JSON_OUTPUT_NAME="$OUT/e2e.json" \
  "$ROOT/scripts/run-e2e.sh" --reporter=line,json > "$OUT/e2e.log" 2>&1 || true
grep -E '^\s+[0-9]+ (passed|failed|flaky)' "$OUT/e2e.log" || true
stop_backend

echo "== Our tests (tests/e2e)"
start_backend ours
PLAYWRIGHT_JSON_OUTPUT_NAME="$OUT/ours.json" \
  "$ROOT/scripts/run-e2e.sh" -c playwright.ours.config.ts --reporter=line,json > "$OUT/ours.log" 2>&1 || true
grep -E '^\s+[0-9]+ (passed|failed|flaky)' "$OUT/ours.log" || true
