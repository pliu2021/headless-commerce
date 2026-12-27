# Architecture and upstream research

Research snapshot: 2026-12-27. Version locks live with each app. We do not rely on paid Medusa enterprise modules or Medusa Cloud.

## Stack and licensing

| Component | Selected baseline | Upstream / license |
|---|---|---|
| Commerce | Medusa v2.25.5; 2.25.4 is the critical v2 query-string DoS patch, 2.25.5 includes subsequent migration | [Release](https://github.com/medusajs/medusa/releases/tag/v2.25.5), [patch](https://github.com/medusajs/medusa/releases/tag/v2.25.4), [LICENSE](https://github.com/medusajs/medusa/blob/develop/LICENSE). MIT core; commercial EE components including RBAC, OIDC and audit not treated as MIT. |
| Runtime | Node >=22.22.0; cloud host has Node 24, production compatibility must follow pinned package engines | [Medusa create app](https://docs.medusajs.com/resources/create-medusa-app) |
| DB | PostgreSQL 17 (real native DB for no-Docker cloud fallback) | [PostgreSQL license](https://www.postgresql.org/about/licence/) |
| Frontend | Next.js 16.x, React, TypeScript, Tailwind 4.x; exact locks in application | [Next releases](https://github.com/vercel/next.js/releases/latest), [Tailwind releases](https://github.com/tailwindlabs/tailwindcss/releases/latest), MIT for Next/React/Tailwind, TypeScript Apache-2.0 |
| Event/caching | Development shared process; only introduce distributed state when necessary | [Medusa deployment](https://docs.medusajs.com/learn/deployment/general); Redis versions license-dependent ([Redis](https://redis.io/legal/licenses/)); evaluate BSD-3-Clause [Valkey](https://github.com/valkey-io/valkey/blob/unstable/COPYING) with compatibility tests, not an assumed drop-in. |
| Payment | Medusa system/manual provider `pp_system_default`, synthetic payment session only | [Complete cart](https://docs.medusajs.com/resources/storefront-development/checkout/complete-cart) |

The repository's original code is MIT. Tool-generated assets are original demo assets; no third-party brand logos/content. Dependencies are not vendored, their own licenses/notice requirements continue to apply. Retain the lockfiles and audit transitive licensing before distribution.

## Topology

```mermaid
flowchart LR
  Browser --> Next[Next.js server / brand router]
  Next --> Proxy[Store API adapter / guest cart session]
  Proxy --> Medusa[Medusa v2: store + admin + workflows]
  Admin[Demo operator] --> Medusa
  Medusa --> Postgres[(PostgreSQL)]
  Medusa -. future .-> Redis[(Distributed state)]
  Medusa -. future .-> Payment[Stripe adapter]
  Medusa -. future .-> Logistics[Warehouse & carrier adapters]
```

Actual endpoints: Store products / regions; carts; line items; shipping addresses/methods; payment collections and sessions; complete cart. API writes go to Medusa, not a frontend JSON file. Region uses EUR major currency units in v2 (e.g. amount:349 = €349, not cents); verify against response and [Pricing concepts](https://docs.medusajs.com/resources/commerce-modules/pricing/concepts).

Storefront shares commerce library/components; brands supply identity, navigation, editorial content, media and design tokens, not checkout behavior. Keep per-brand cart IDs/key scoped; do not expose admin credentials in browser. A sales channel can scope inventory and products; it does not confer strict customer/tenant isolation. See [variant inventory](https://docs.medusajs.com/resources/commerce-modules/product/variant-inventory), [cart API](https://docs.medusajs.com/resources/storefront-development/cart) and [secure order retrieval](https://docs.medusajs.com/resources/commerce-modules/order/secure-order-retrieval).

## Runtime choices

Local developer target: Docker Compose with PostgreSQL + Medusa + Next. Do not expose DB/Redis on public network; app ports bind loopback. On cloud host, Docker CLI and daemon are absent; run actual native PostgreSQL and Node processes unprivileged, verify in live browser. Both modes use the same schema/API and source. Docker Compose was independently exercised by GitHub-hosted Ubuntu [CI run 52113126850](https://github.com/pliu2021/headless-commerce/actions/runs/52113126850) at [commit 7059d86](https://github.com/pliu2021/headless-commerce/commit/7059d869850022be3186e3722fa177deb86e09bf): 5/5 Chromium and 25/25 backend lifecycle checks passed. The storefront image builds standalone Next.js in production mode, receives demo keys/session secret at runtime and checks both real seeded catalogs for readiness. This is a validated development reproduction path, not a claim that Docker ran on the cloud computer or that live production is approved.

Production proposal comes **after** user approval. At that stage evaluate dedicated server/worker, Redis-compatible event/workflow/cache/locking provider, DB/asset backup/restore test, object storage, TLS, domain, secure proxy, rate limits, email, tax/compliance, ongoing costs. Official docs recommend dedicated resources and [Next self-hosting](https://nextjs.org/docs/app/guides/self-hosting). RAM estimate 4 GB+ for combined stack is a planning hypothesis, not verified production capacity.

## SEO/GEO (not a promise of search rank)

SSR product text; stable URLs, canonical metadata, per-brand sitemap, readable product facts/FAQ, schema Product/Offer, Organization and Breadcrumb with real prices and stock, no fake reviews. Preview is noindex (robots/header); production indexability requires explicit change + canonical public URLs. Structured data escape script content. Test HTML and mobile. Reference: [Next metadata](https://nextjs.org/docs/app/getting-started/metadata-and-og-images), [JSON-LD](https://nextjs.org/docs/app/guides/json-ld), [Google product schema](https://developers.google.com/search/docs/appearance/structured-data/product), [Google AI search guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).

## Security and operations

- Explicit mock provider only, no card fields, no Stripe/warehouse/fulfillment network APIs, no email to real persons.
- Test data uses `.test` or `.invalid` email/address placeholders; no private personal information. No secrets in lockfiles, public commits, preview or screenshots.
- Use publishable channel keys via a constrained server API adapter; private admin/DB credentials only on backend. Public order endpoints mustn't disclose random-order IDs; use owner/signed server cart session enforcement in the demo; implement production customer order authorization and rate limits before launch.
- Disable telemetry for demo, review npm vulnerability reports; do not assume MIT means secure. Use pinned versions and CI scan, secrets detection, lockfile review, CSP and TLS at production proxy. No unverified purchase, deployment or business/legal recommendations.
- Locale/region composition and separate inventory by channel now; real multi-tenancy, data retention/privacy rights, payments, legal terms and tax are explicit future work.
