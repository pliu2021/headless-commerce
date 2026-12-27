#!/usr/bin/env bash
# Docker-free local development only. Runs real PostgreSQL in this process session.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -f .env ]]; then cp .env.example .env; fi
mkdir -p runtime/data
export XDG_CONFIG_HOME="$(pwd)/runtime/data/config"
export XDG_CACHE_HOME="$(pwd)/runtime/data/cache"
export MEDUSA_DISABLE_TELEMETRY=true
PG_LOG="$(pwd)/runtime/data/postgres.log"
: > "$PG_LOG"
node runtime/pg.mjs > "$PG_LOG" 2>&1 & pg_pid=$!
backend_pid=''
cleanup() {
  if [[ -n "$backend_pid" ]]; then kill "$backend_pid" 2>/dev/null || true; wait "$backend_pid" 2>/dev/null || true; fi
  kill "$pg_pid" 2>/dev/null || true
  wait "$pg_pid" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
for _ in $(seq 1 60); do
  if grep -q '^PG READY' "$PG_LOG"; then break; fi
  kill -0 "$pg_pid" || { cat "$PG_LOG"; exit 1; }
  sleep 1
done
grep -q '^PG READY' "$PG_LOG" || { cat "$PG_LOG"; exit 1; }
printf 'Real PostgreSQL ready\n'
if [[ "${DEMO_SKIP_INIT:-0}" != 1 ]]; then
./node_modules/.bin/medusa db:migrate
npm run seed | tee runtime/data/seed.log
# Fixed fictional account for localhost demonstration. Never use outside development.
./node_modules/.bin/medusa user -e "${MEDUSA_DEMO_ADMIN_EMAIL:-demo-admin@example.invalid}" -p "${MEDUSA_DEMO_ADMIN_PASSWORD:-Demo-Only-Not-Production-2026!}" || printf '\nAdmin account may already exist; verify via /auth/user/emailpass.\n'
else
  test -s runtime/data/seed.log || { echo "No prior seed log; remove DEMO_SKIP_INIT"; exit 1; }
fi
# Explicit loopback avoids Vite auto-port discovery in restricted sandboxes.
export HMR_PORT="${HMR_PORT:-9001}" HMR_HOST=127.0.0.1 HMR_BIND_HOST=127.0.0.1
NODE_ENV=development ./node_modules/.bin/medusa start --types --host 127.0.0.1 & backend_pid=$!
wait "$backend_pid"
