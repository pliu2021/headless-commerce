# Storefront — Commerce Atelier

A reusable Next.js storefront for two original fictional brands: **ORVÉL** (audio concept objects) and **VEYRUN** (outdoor equipment concepts).

## Development

Requires Node ≥22.22 and a running, seeded Medusa v2 Store API. See root project instructions for setting up the actual PostgreSQL-backed Medusa server.

```sh
npm ci
cp .env.example .env.local
# Fill local Medusa publishable keys, optional region/channel IDs, and a random 32+ byte secret.
npm run dev
```

Open `http://localhost:3000`. Use `/orvel` or `/veyrun`; each includes home, collection, product, bag, guest checkout, and private order confirmation. Click **Use demo details** at checkout to avoid entering any actual personal details. Choose a Medusa shipping method and confirm the explicit simulated-order checkbox. There is no card UI, Stripe account, real payment provider, shipment or production transaction.

## Architecture / extension

* `lib/brands.ts` defines brand identity, product handle presentation mapping, editorial copy, and image art. `app/[brand]/layout.tsx` validates the brand and applies theme. CSS uses reusable custom properties and component styles; independent themes avoid duplicated commerce logic.
* `public/art/` contains six original vector product design studies authored for this project; product illustrations do not claim to depict actual physical goods.
* `lib/medusa.ts` is the server-only Store transport. The catalog SSR obtains actual Medusa products, regional price calculations in major currency units, inventory and variant metadata. Missing service/key returns an explicit design-preview notice, no fabricated price or active buy action.
* `app/api/[brand]/commerce/route.ts` is a same-origin JSON-only whitelist, not an unrestricted backend proxy. It validates variant against the brand's actual live catalog, uses Medusa for cart prices, quantity, shipping, inventory, internal system payment and order creation. Only a valid HMAC-backed HttpOnly brand/purpose-scoped cart cookie can mutate existing cart.
* `lib/session.ts` signs and verifies session tokens with `STOREFRONT_SESSION_SECRET`; signatures use constant-time comparison. Private order confirmation requires the brand's authenticated order cookie issued by a successful complete-cart response. Medusa backend security still needs direct Store API hardening and production authorization policies; this is not multi-tenant isolation merely because there are two channels.
* Route-specific canonical paths, semantic HTML, accessible labels, visible keyboard focus, reduced motion, Brand/Product/BreadcrumbList/WebSite structured data and sitemap are implemented. Actual publication is deliberately disabled via `robots.txt`, robots metadata and `X-Robots-Tag`; no SEO indexing or generative engine visibility is claimed in this demo.
* Basic defensive headers (nosniff, deny framing, origin referrer, restricted browser permissions, production CSP) and no local storage of personal checkout data; use HTTPS, secure cookies, rate limiting, secret management and data-governance review before a genuine deployment.

## Tests

```sh
npm run typecheck
npm run lint
npm test
NEXT_TELEMETRY_DISABLED=1 npm run build
npm run start
```

Root project contains combined backend and browser E2E tests. Storefront's unit tests verify HMAC session scope, forge/tamper/expiry rejection, Medusa pricing/inventory interpretation, and safe JSON-LD script escaping.

For deployment, `next.config.ts` sets standalone output. Copy the application `public/` and `.next/static/` to matching directories inside the standalone runtime before starting its generated `server.js` or run from the full application's dependencies with `npm run start`. See root Compose for complete configuration.
