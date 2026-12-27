# Medusa backend — two-brand development lab

A real Medusa **2.25.5** open-source core application. This directory was adapted from the [Medusa starter default](https://github.com/medusajs/medusa-starter-default), commit `9565d9d5487e470137c63824fe58c59a2098bde8`, with the pinned patched framework, current peer dependencies, and a custom seed.

## Boundaries

- Fictional catalogs, guests, prices, orders and warehouse; no real commerce.
- One France/EUR region, one physical test warehouse, two sales channels and separate publishable Store API keys. Catalog data is isolated by sales channel; this is **not** a tenant-security boundary for production administration. Admin users in this single instance are global.
- Only `pp_system_default` internal system payment provider and `manual_manual` shipping provider. Neither collects money or contacts logistics. No Stripe keys or external fulfillment/notification adapters are configured. Seeded shipping costs €8 / €16. Tax setup is for demonstration and does not attest production tax/VAT compliance.
- Product variants track stock, with 20 units initially per variant and allow_backorder=false. The fixture script does not reset inventory of existing items on reruns, to preserve legitimate test inventory changes.
- The API exists independently of the Next.js storefront. Public keys are not admin credentials. Admin UI at `/app`, Store APIs under `/store`, Admin APIs under `/admin`, authentication at `/auth/user/emailpass`.
- Local event bus, cache and locking are sufficient for this single-instance demonstration only. For multi-process or production deployments, configure real Redis-backed providers and server/worker topology, secure networking, object storage, backups, credentials, rate limiting, monitoring and tax/payment/logistics verification.

## Normal development (external PostgreSQL / Docker Compose)

Node.js >=22.22.0, PostgreSQL 17 recommended for parity, PostgreSQL connection reachable at `DATABASE_URL`.

```bash
cp .env.example .env
export MEDUSA_DISABLE_TELEMETRY=true
npm ci
npx --no-install medusa db:migrate
npm run seed                      # writes DEMO_CONFIG and DEMO_CONTRACT lines
npx --no-install medusa user -e demo-admin@example.invalid -p 'Demo-Only-Not-Production-2026!'
npm run dev                        # interactive development (watcher)
```

The parent Compose runner seeds via the same command, extracts `DEMO_CONFIG` into the storefront environment, then starts the services. For a non-watching development backend, run `NODE_ENV=development npx --no-install medusa start --types --host 127.0.0.1`. Logs should be outside source watchers. Use `<your-private-localhost>:9000/app` only in development. There is no email notification to the `.invalid` address.

The seed checks existing named fixture resources and handles; it reuses existing channel/region/stock/key records and does not recreate matching products. If a partial seed fails during initial bootstrap, prefer a fresh **disposable development** database rather than resetting any real database. Never seed production data blindly. Seed output is a machine-readable current contract, not hardcoded IDs. It includes public Store API keys, region, channel IDs, product handles, options, and test shipping prices.

## Free Docker-less development

For unprivileged cloud containers without Docker or installed PostgreSQL, the optional `runtime/` package uses `embedded-postgres@17.12.0-beta.19` to spawn a **real native PostgreSQL 17.12** server. This is not PGlite / in-memory JS. It listens only on 127.0.0.1 and disables Unix-domain sockets (some sandboxes cannot create sockets). The package is a development convenience, not a production database distribution/image.

```bash
npm ci
(cd runtime && npm ci)
bash scripts/start-native.sh
```

This orchestrates PG, migration, seed, fictional admin, and a non-watching Medusa backend in one shell, with writable `XDG_CONFIG_HOME` and `XDG_CACHE_HOME` under the ignored `runtime/data` area. `runtime/data/seed.log` contains `DEMO_CONFIG` and `DEMO_CONTRACT`. After a prior validated migration/seed with the same database, use `DEMO_SKIP_INIT=1` to skip bootstrap on quick restarts. HMR binds explicitly to localhost:9001 to avoid automatic interface enumeration in restricted shells, while the supported `ADMIN_DISABLED=true` switch can suppress the dashboard if a different sandbox disallows it (Store/Admin APIs remain available). Use `DEMO_PG_PORT`, `DEMO_PG_PASSWORD`, `PGDATA` if necessary (update backend `.env` too). Do not start simultaneous instances against the same `PGDATA`. If your environment isolates subprocesses by shell session, launch the frontend and tests as processes in this **same shell session**. Do not copy DB runtime data, credentials, caches or logs into source control. Terminate gracefully so PostgreSQL flushes and clears its pid file.

## Real integration tests (synthetic data only)

With the local app running (or from the same process environment), run:

```bash
npm run typecheck
node scripts/test-store.mjs
```

The test uses actual HTTP Medusa endpoints, not a commerce mock. It covers backend health, admin login, two sales-channel catalog isolation checks, actual EUR pricing and variants, admin product edit and restore, administrative inventory adjustment and restoration, guest carts, quantity updates, managed-stock rejection, address/shipping, internal payment sessions, order completion, Admin order retrieval and inventory reservation. The test creates fictional orders and reserves stock by design, so run on disposable development data only. It writes JSON evidence to `runtime/data/store-test-evidence.json`. Override `TEST_EVIDENCE_FILE` for a separate results directory and `DEMO_SEED_LOG` if using Docker. The test must never run on production.

## Production guard

The configuration fails fast in `NODE_ENV=production` if required URLs/CORS/secrets are absent, if default demo secrets are reused, or if JWT/cookie secrets are identical or too short. This is a guardrail, **not** a production-readiness guarantee. Strong production secrets must be generated and kept outside GitHub; remove development credentials and seed/test workflows from production. Neither this lab nor the mock payment provider is authorized for real payments.

Optional additional order-management checks, to be run only against a disposable database after `test-store.mjs` (captures via `pp_system_default` and fulfills/cancels synthetic orders internally, with no external fulfillment or notification adapter):

```bash
node scripts/test-admin-order.mjs
node scripts/test-cancel-order.mjs
```

The first only processes the exact authorized `.invalid` guest orders in the first test's evidence and refuses any non-system payment; it exercises capture, manual fulfillment and inventory stock decrement. The second creates a separate fresh synthetic order then cancels it, verifying authorization cancellation and reservation release while preserving stock. These scripts refuse hosts other than local demo HTTP services. The archived results under `tests/backend` contain 25 passing check groups; synthetic IDs but no tokens or credentials.
