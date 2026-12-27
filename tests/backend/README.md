# Backend integration evidence (2026-12-27)

Tests were run in a single unprivileged shell on native PostgreSQL 17.12 with Medusa 2.25.5, using two distinct publishable Store API keys and actual HTTP endpoints. Data and transactions are fictional; no paid services or external payment provider. The test completed with exit code 0 and 19 assertions/check groups passing (`store-test-evidence.json`). It verifies that one brand's Store key retrieves only its three products, cannot fetch a cross-brand handle, and each variant carries the actual EUR price. Each checkout uses current data, reserves 1 unit and creates a real persisted Medusa order with a simulated authorization using `pp_system_default`. The two orders were pending, authorized, and not fulfilled. This is development-only evidence, not proof of production payment, shipment, taxation, or tenant-level authorization.

Reproduce from `apps/commerce` using local PostgreSQL/Docker or `scripts/start-native.sh`, then `node scripts/test-store.mjs` in the same process environment. `npm run typecheck` passed too. The native admin dashboard server successfully started with configured loopback HMR, but browser UI tests belong to separate evidence and are not claimed here.

## Extended order lifecycle

Using the same database and the exact two orders from the first test, `scripts/test-admin-order.mjs` passed four additional real HTTP check groups: internal capture for each brand (`authorized` → `captured`, verified provider `pp_system_default`), manual fulfillment (`not_fulfilled` → `fulfilled`, `no_notification:true`) and the resulting tracked stock/reservation changes (stock 20→19, reserved 1→0 for each). No physical shipment. See `admin-order-evidence.json`. This script deliberately requires pending, authorized orders from the preceding fixture test; it will refuse to process them again after fulfillment.

`scripts/test-cancel-order.mjs` passed two more real HTTP check groups on a separate new fictional order: initial authorization and reservation (0→1), then Admin cancellation (`status=canceled`, `payment_status=canceled`, system payment canceled, reserved 1→0, stocked 20→20). See `cancel-test-evidence.json`.

Combined: **25 backend check groups passed**, all using Medusa/PostgreSQL and no real payment or carrier API. The extended validation used an independent local server/PG port and a dashboard-disabled configuration because it exercised the Admin HTTP API, not the dashboard UI. The storefront/browser tests are reported separately.
