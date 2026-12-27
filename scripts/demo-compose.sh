#!/usr/bin/env bash
# Explicitly local, synthetic data only. No providers beyond Medusa system payment.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v docker >/dev/null || { echo "Docker unavailable; use scripts/demo-native.sh"; exit 1; }
docker compose version >/dev/null
command -v node >/dev/null || { echo "Node >=22.22.0 required for configuration parsing"; exit 1; }
if [[ ! -f .env ]]; then
  (umask 077; node -e '
  const { randomBytes }=require("node:crypto");
  for (const k of ["POSTGRES_PASSWORD","JWT_SECRET","COOKIE_SECRET","STOREFRONT_SESSION_SECRET","MEDUSA_DEMO_ADMIN_PASSWORD"]) console.log(k+"="+randomBytes(32).toString("hex"));
  console.log("MEDUSA_DEMO_ADMIN_EMAIL=demo-admin@example.invalid");
  console.log("NEXT_PUBLIC_SITE_URL=http://localhost:3000");
  ' > .env)
fi
# Do not automatically delete or overwrite persistent databases.
docker compose config --quiet
docker compose up -d --wait database
docker compose build commerce storefront
docker compose run --rm commerce npx medusa db:migrate
tmp="$(mktemp)"; trap 'rm -f "$tmp"' EXIT
docker compose run --rm commerce npm run seed | tee "$tmp"
mkdir -p .runtime
install -m 600 "$tmp" .runtime/compose-seed.log
node scripts/import-demo-config.mjs "$tmp" .env
# Idempotent seed may find an existing admin; if already present, preserve account.
set -a; source .env; set +a
docker compose run --rm commerce npx medusa user -e "${MEDUSA_DEMO_ADMIN_EMAIL}" -p "${MEDUSA_DEMO_ADMIN_PASSWORD}" || echo "Demo admin may already exist; verify login locally."
docker compose up -d --wait commerce storefront
printf '%s\n' 'ORVÉL: http://localhost:3000/orvel' 'VEYRUN: http://localhost:3000/veyrun' 'Demo Admin: http://localhost:9000/app' 'Local administrator credentials are in ignored .env; do not share this file.'
