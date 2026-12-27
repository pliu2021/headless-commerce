#!/usr/bin/env bash
# Actual PostgreSQL/Medusa/Next in one process session when Docker isn't available.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
mkdir -p .runtime
export XDG_CONFIG_HOME="$ROOT/.runtime/config" XDG_CACHE_HOME="$ROOT/.runtime/cache"
export MEDUSA_DISABLE_TELEMETRY=true NEXT_TELEMETRY_DISABLED=1
export npm_config_cache="${npm_config_cache:-$ROOT/.runtime/npm-cache}"
for d in apps/commerce apps/commerce/runtime apps/storefront; do
  [[ -d "$d/node_modules" ]] || npm ci --prefix "$d" --no-fund
done
# Use a dedicated test database directory for this process, avoiding interference
# with other developer sessions; a caller can explicitly specify persistent PGDATA.
export PGDATA="${PGDATA:-$ROOT/.runtime/postgres-db}"
back_pid=''; front_pid=''
cleanup() {
  [[ -z "$front_pid" ]] || kill "$front_pid" 2>/dev/null || true
  [[ -z "$back_pid" ]] || kill "$back_pid" 2>/dev/null || true
  [[ -z "$front_pid" ]] || wait "$front_pid" 2>/dev/null || true
  [[ -z "$back_pid" ]] || wait "$back_pid" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
bash apps/commerce/scripts/start-native.sh >.runtime/backend.log 2>&1 & back_pid=$!
wait_http() {
  local url="$1" pid="$2" log="$3"
  for _ in $(seq 1 240); do
    if curl --noproxy '*' -sf --max-time 2 "$url" >/dev/null; then return; fi
    if ! kill -0 "$pid" 2>/dev/null; then tail -80 "$log"; return 1; fi
    sleep 1
  done
  tail -80 "$log"; return 1
}
wait_http http://127.0.0.1:9000/health "$back_pid" .runtime/backend.log
node scripts/import-demo-config.mjs .runtime/backend.log apps/storefront/.env.local
if ! grep -q '^STOREFRONT_SESSION_SECRET=' apps/storefront/.env.local; then
  node -e 'console.log("STOREFRONT_SESSION_SECRET="+require("node:crypto").randomBytes(32).toString("hex"))' >> apps/storefront/.env.local
fi
# Build the storefront by default so quality checks use actual production-mode
# Next output; still demo-only because backend, provider and data are synthetic.
if [[ "${DEMO_NEXT_DEV:-0}" == 1 ]]; then
  (cd apps/storefront && npm run dev) >.runtime/frontend.log 2>&1 & front_pid=$!
else
  (
    cd apps/storefront
    npm run build
    mkdir -p .next/standalone/public; cp -a public/. .next/standalone/public/
    mkdir -p .next/standalone/.next
    mkdir -p .next/standalone/.next/static; cp -a .next/static/. .next/standalone/.next/static/
    HOSTNAME=127.0.0.1 PORT=3000 node --env-file=.env.local .next/standalone/server.js
  ) >.runtime/frontend.log 2>&1 & front_pid=$!
fi
wait_http http://127.0.0.1:3000/orvel "$front_pid" .runtime/frontend.log
echo "DEMO READY: ORVÉL http://127.0.0.1:3000/orvel | VEYRUN http://127.0.0.1:3000/veyrun"
if [[ "${1:-}" == "--test" ]]; then
  [[ -d node_modules ]] || npm ci --no-fund
  npm run test:e2e
  [[ "${RUN_LIGHTHOUSE:-0}" != 1 ]] || npm run audit:lighthouse
else
  wait "$front_pid"
fi
