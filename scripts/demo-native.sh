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
back_pid=''; front_pid=''; mock_pid=''
if [[ "${1:-}" == "--paypal-test" || "${1:-}" == "--liserelle-test" ]]; then
  export PAYPAL_SANDBOX_MODE=mock PAYPAL_MOCK_TEST_CONTROL=true ADMIN_DISABLED=true
  export PAYPAL_MOCK_PORT="${PAYPAL_MOCK_PORT:-9100}" PAYPAL_STOREFRONT_ORIGIN=http://127.0.0.1:3000
  if [[ -n "${PAYPAL_SANDBOX_CLIENT_ID:-}${PAYPAL_SANDBOX_CLIENT_SECRET:-}${PAYPAL_SANDBOX_WEBHOOK_ID:-}" ]]; then echo 'Mock test rejects external sandbox credentials'; exit 1; fi
  export PAYPAL_STATE_SECRET="$(node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))')"
  export PAYPAL_MOCK_TOKEN="$(node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))')"
  if [[ "${1:-}" == "--liserelle-test" ]]; then
    export PAYPAL_ALLOWED_BRANDS=orvel,veyrun,liserelle
    export INVOICE_PREVIEW_ENABLED=1 INVOICE_TAX_MODE=import_due INVOICE_STORE_DIR="$ROOT/.runtime/invoice-private-$(date +%s)"
    export INVOICE_SELLER_NAME='Vendeur Exemple TEST' INVOICE_SELLER_ADDRESS_LINES='["Adresse fictive 1","Ville Exemple"]'
  fi
  export PGDATA="${PAYPAL_TEST_PGDATA:-$ROOT/.runtime/paypal-mock-db-$(date +%s)}"
  [[ "$PGDATA" == "$ROOT/.runtime/paypal-mock-db-"* ]] || { echo "Mock test database must stay under .runtime/paypal-mock-db-*"; exit 1; }
fi
cleanup() {
  [[ -z "$front_pid" ]] || kill "$front_pid" 2>/dev/null || true
  [[ -z "$back_pid" ]] || kill "$back_pid" 2>/dev/null || true
  [[ -z "$front_pid" ]] || wait "$front_pid" 2>/dev/null || true
  [[ -z "$back_pid" ]] || wait "$back_pid" 2>/dev/null || true
  [[ -z "$mock_pid" ]] || kill "$mock_pid" 2>/dev/null || true
  [[ -z "$mock_pid" ]] || wait "$mock_pid" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
wait_http() {
  local url="$1" pid="$2" log="$3"
  for _ in $(seq 1 600); do
    if curl --noproxy '*' -sf --max-time 20 "$url" >/dev/null; then return; fi
    if ! kill -0 "$pid" 2>/dev/null; then tail -80 "$log"; return 1; fi
    sleep 1
  done
  tail -80 "$log"; return 1
}
if [[ "${PAYPAL_SANDBOX_MODE:-off}" == mock ]]; then
  node apps/commerce/scripts/paypal-mock.mjs >.runtime/paypal-mock.log 2>&1 & mock_pid=$!
  wait_http "http://127.0.0.1:${PAYPAL_MOCK_PORT:-9100}/health" "$mock_pid" .runtime/paypal-mock.log
fi
bash apps/commerce/scripts/start-native.sh >.runtime/backend.log 2>&1 & back_pid=$!
wait_http http://127.0.0.1:9000/health "$back_pid" .runtime/backend.log
node scripts/import-demo-config.mjs apps/commerce/runtime/data/seed.log apps/storefront/.env.local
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
    [[ "${DEMO_REUSE_NEXT_BUILD:-0}" == 1 && -f .next/standalone/server.js ]] || npm run build
    mkdir -p .next/standalone/public; cp -a public/. .next/standalone/public/
    mkdir -p .next/standalone/.next
    mkdir -p .next/standalone/.next/static; cp -a .next/static/. .next/standalone/.next/static/
    HOSTNAME=127.0.0.1 PORT=3000 node --env-file=.env.local .next/standalone/server.js
  ) >.runtime/frontend.log 2>&1 & front_pid=$!
fi
wait_http http://127.0.0.1:3000/orvel "$front_pid" .runtime/frontend.log
echo "DEMO READY: ORVÉL http://127.0.0.1:3000/orvel | VEYRUN http://127.0.0.1:3000/veyrun"
if [[ "${1:-}" == "--paypal-test" || "${1:-}" == "--liserelle-test" ]]; then
  [[ -d node_modules ]] || npm ci --no-fund
  export DEMO_SEED_LOG="$ROOT/apps/commerce/runtime/data/seed.log"
  export PAYPAL_TEST_EVIDENCE_FILE="$ROOT/.runtime/paypal-backend-evidence.json"
  node apps/commerce/scripts/test-paypal.mjs
  browser_status=0
  if [[ "${1:-}" == "--liserelle-test" ]]; then
    npm run test:e2e -- tests/paypal-browser.spec.ts tests/liserelle.spec.ts || browser_status=$?
  else
    npm run test:e2e -- tests/paypal-browser.spec.ts || browser_status=$?
  fi
  node scripts/summarize-browser-tests.mjs test-results/results.json .runtime/paypal-browser-summary.json
  [[ "$browser_status" == 0 ]] || exit "$browser_status"
elif [[ "${1:-}" == "--test" ]]; then
  [[ -d node_modules ]] || npm ci --no-fund
  npm run test:e2e
  [[ "${RUN_LIGHTHOUSE:-0}" != 1 ]] || npm run audit:lighthouse
else
  wait "$front_pid"
fi
