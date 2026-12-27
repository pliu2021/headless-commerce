# Development runbook (development only)

This repository contains two fictional brands and a real commerce engine. No real goods, card details, cash collection, external fulfillment, or outbound customer emails are configured. The user must approve a separate production deployment plan before public sales.

## Standard: Docker Compose

Requirements: a local Docker Engine with Compose v2 plugin, Node >=22.22.0 for the setup helper, npm 11.21.3 (the image explicitly pins this package manager), sufficient disk for dependency builds, free ports 3000/9000. The Docker-free cloud environment lacks the Docker daemon; an independent GitHub-hosted Ubuntu Docker [CI run 52113126850](https://github.com/pliu2021/headless-commerce/actions/runs/52113126850) succeeded on [commit 7059d86](https://github.com/pliu2021/headless-commerce/commit/7059d869850022be3186e3722fa177deb86e09bf): 5/5 Chromium tests and 25/25 backend lifecycle check groups. The image uses the standalone production-mode Next runtime, but all runtime data and integrations remain demo-only. The native run is separate evidence.

```bash
git clone https://github.com/pliu2021/headless-commerce.git
cd headless-commerce
bash scripts/demo-compose.sh
```

The helper creates private ignored `.env` with random development credentials, starts PostgreSQL, builds images, migrates and idempotently seeds Medusa, imports generated Store publishable keys and channel/region values, and starts the two localhost-bound services. It never removes database volumes. Open:

- ORVÉL: http://localhost:3000/orvel
- VEYRUN: http://localhost:3000/veyrun
- Admin: http://localhost:9000/app (local generated demo credentials from ignored `.env`).

Storefront readiness checks both actual seeded brand catalogs and server session configuration, not the always-renderable design preview. No Redis is needed for this single-instance demo; Medusa uses local event/caching/locking implementations. Docker Compose does not expose PostgreSQL. App ports bind localhost. Do not open these ports to the internet or use the mock provider in production.

Stop: `docker compose down` (data retained). Do not use `down -v` unless deliberately resetting a disposable test database after backup.

## Free no-Docker fallback (Linux x64 / supported embedded-postgres platform)

In the current cloud environment this mode runs **native PostgreSQL**, Medusa, and Next in one command session; it is not an in-memory commerce mock. PostgreSQL binaries come from the pinned embedded-postgres package, with application data in ignored `.runtime/postgres-db`. Existing data is not automatically deleted.

```bash
bash scripts/demo-native.sh
```

Demo only. If Chromium isn't available, install Playwright's browser with `npx playwright install chromium` in your own supported environment. The cloud computer's system Chromium wrapper lacked the binary and the official Playwright download returned 403; the verified free fallback is a pinned npm-packaged Chromium 158, extracted locally without privilege. Use:
```bash
export PLAYWRIGHT_CHROMIUM_EXECUTABLE="$(bash scripts/install-fallback-browser.sh)"
```
Browser automated verification:

```bash
# Starts both apps in the same process, uses genuine live APIs, and stops after tests.
RUN_LIGHTHOUSE=1 bash scripts/demo-native.sh --test
# Or if Compose/services already run:
npm ci
npm run test:e2e
npm run audit:lighthouse
```

On constrained cloud computers, a shell command may have a private network/process session. To avoid a false failure, run PostgreSQL, backend, frontend and automated browser in the same command session with script above. For a custom verified Chromium executable, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE`; otherwise Playwright uses its installed browser. The no-sandbox flag is only for the isolated development test subprocess, not a production browser/security recommendation.

## Provider and test data

Medusa region France/EUR; two sales channels and separate publishable capabilities. Catalog has six fictional products / twelve managed variants. Stock initially 20 per variant, no backorder. Standard €8 and express €16 are fabricated delivery options and do not call a carrier. Explicit simulated order confirmation uses only internal `pp_system_default` (system/manual). Admin records authorize and reserve inventory but do not transfer funds. Never enter private real-world customer details in the demo; use example.invalid.

Original artwork is local and generated/illustrated for these fictional products. Reconfigure brand slug, art direction, design tokens, and backend channel fixtures to add another brand; no need to duplicate checkout. Demo configuration and environment variables are documented in the root and app-level example files. Copy these templates locally, not into public secrets.

## Tests

- `npm run test:e2e`: two brand flows, live cart vs backend, verified Admin order, quantity/removal, checkout and simulation, cross-brand isolation, baseline security, three responsive viewport sizes, HTML + schema + noindex, and automated accessibility.
- `npm run audit:lighthouse`: local lab metrics. Deliberate noindex can reduce SEO score; no field CWV or production SLA implied. Snapshots only.
- Backend direct integration tests are in `apps/commerce/scripts/test-store.mjs`, with documented evidence under `tests/backend/`; the internal capture, fulfillment and cancellation scripts validate the rest of the lifecycle.
- CI uses the free standard GitHub-hosted Ubuntu runner for this public repository ([billing documentation](https://docs.github.com/en/actions/concepts/billing-and-usage)); synthetic-only fixtures and uploaded reports. CI status is not a substitute for actually checking its result.
- Source code does not contain real credentials. Do not upload .env, .runtime, databases, browser cookie dumps, dependency directories or private user data.

## Before production (not authorized yet)

Real logistics/tax/payments and cross-border compliance, domain/TLS, reverse proxy, server/worker separation, distributed-state provider, media storage, backup/restore drills, session/order ownership, rate-limit and dependency security review, privacy documentation, email, refunds/returns, accessibility manual validation and real telemetry. This is a risk checklist only; the remaining HIGH `tar` transitive dependency advisory is a production blocker. No production provisioning or purchases are proposed until the user approves the development results.
