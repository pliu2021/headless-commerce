# Development verification — initial milestone

Date: 2026-12-27. The user has authorized development and synthetic testing only. This report is **not** an approval for production, real payments, or disclosure of personal data.

## Docker Compose verification — successful

[GitHub Actions run 52113126850](https://github.com/pliu2021/headless-commerce/actions/runs/52113126850) concluded **success** on 2026-12-27 for [commit `7059d869850022be3186e3722fa177deb86e09bf`](https://github.com/pliu2021/headless-commerce/commit/7059d869850022be3186e3722fa177deb86e09bf). All jobs, including Docker boot, browser testing, backend lifecycle checks, sanitized evidence upload and Compose cleanup, succeeded. The GitHub-hosted Linux runner ran the actual Compose stack using PostgreSQL 17, Medusa v2.25.5 and Next.js 16.5.3's standalone production-mode runtime. App ports stayed loopback-bound; the data and payment provider remained synthetic. This does **not** approve public production.

- Chromium/Playwright: **5/5 passed** (12.2 s total): both storefronts' full guest checkout + Admin order retrieval, baseline security, and both responsive/HTML/schema/automated accessibility cases.
- Medusa API lifecycle: **25/25 check groups passed** (19 Store/Admin setup, price/inventory/cart/shipping/system authorization/order checks; 4 simulated payment capture/internal manual fulfillment and stock decrement checks; 2 cancellation and reservation-release checks). No real payment or physical shipment.
- [Sanitized CI verification artifact](https://github.com/pliu2021/headless-commerce/actions/runs/52113126850/artifacts/17977342603) (GitHub retention seven days; expires 2027-01-03 13:10 UTC). Committed screenshots and quality/Lighthouse JSON below are the independently verified native run's durable evidence, not mislabeled as these Docker results.

## Evidence and results

| Scope | Actual execution | Evidence |
|---|---|---|
| Commerce setup | Medusa v2.25.5 + genuine PostgreSQL 17.12, repeat migrate/seed retained same generated IDs, actual API and Admin dashboard start | [Backend guide](../apps/commerce/README.md) |
| Backend workflows | 25/25 HTTP check groups: two isolated catalogs, 6 products/12 variants; admin product/inventory edit and restore, overstock denial; real cart/shipping/order; system authorization/capture; internal manual fulfillment with no notification; cancellation and reservation release | [Store](../tests/backend/store-test-evidence.json), [Admin lifecycle](../tests/backend/admin-order-evidence.json), [Cancellation](../tests/backend/cancel-test-evidence.json) |
| Frontend | Next 16.5.3 TypeScript, ESLint, production/standalone build, 4 unit test functions | [Storefront guide](../apps/storefront/README.md) |
| Browser | Chromium 158 + Playwright 1.66.1, real live Medusa/PG, **5/5** end-to-end/quality tests; both brands simulate checkout successfully and Admin API verified actual order ID, status pending, authorized system payment and no fulfilled shipment | [Test summary](evidence/browser-summary.json), [ORVÉL order](evidence/orvel-order.json), [VEYRUN order](evidence/veyrun-order.json) |
| Responsive | Both homepages at 375 / 768 / 1440px with actual viewport width equal to document scroll width; no horizontal overflow. All 6 homepage axe WCAG-tagged scans reported zero violations after contrast and accessible label fixes. This is not manual full-site accessibility certification | [ORVÉL checks](evidence/orvel-quality.json), [VEYRUN checks](evidence/veyrun-quality.json) |
| SEO/GEO technical | Real product SSR content, canonical URL, dynamic meta, Product offers matching €349/€169 Medusa prices, JSON-LD, noindex header+meta/robots disallow, live sitemap. AI/search rank is not measurable for a private/noindex demo | [Test source](../tests/quality.spec.ts) |
| Local mobile performance | Lighthouse lab scores shown below. These are local/synthetic URL results, not public internet performance or field CWV guarantees | [ORVÉL](evidence/lighthouse-orvel.json), [VEYRUN](evidence/lighthouse-veyrun.json) |
| Basic security | Anonymous Admin request denied; cross-origin commerce POST denied; JSON-only API/invalid action checks; forged order cookie rejection; different brand carts isolated; HMAC scoped cookies unit-tested. Dev provider only, no card inputs. This is not a penetration test | [Security browser test](../tests/commerce.spec.ts), [Session tests](../apps/storefront/tests/session.test.ts) |
| Dependency audit | Storefront prod deps 0; backend reduced 6 advisories→1 by independently tested targeted same-major overrides. Remaining high tar dependency is an explicit production blocker | [Audit decisions](evidence/dependency-audit.json) |
| Container portability | Actual GitHub-hosted Ubuntu Docker Compose **passed**: healthy PostgreSQL, lockfile-pinned builds, migration/seed, runtime catalog and session readiness, standalone Next; 5/5 Chromium and 25/25 lifecycle checks. Docker CLI/daemon remains unavailable in the cloud computer itself; actual native PostgreSQL/Medusa/Next fallback was separately verified | [Compose](../compose.yaml), [CI workflow](../.github/workflows/demo-ci.yml), [successful run](https://github.com/pliu2021/headless-commerce/actions/runs/52113126850) |

### Mobile Lighthouse (local laboratory)

| Brand | Performance (baseline → final-lock rerun) | Accessibility | Best practices | SEO | LCP (baseline → rerun) | CLS |
|---|---:|---:|---:|---:|---:|---:|
| ORVÉL | 100 → 79 | 100 | 100 | 69 | 0.8 → 0.8 s | 0 |
| VEYRUN | 99 → 99 | 100 | 100 | 69 | 0.8 → 1.3 s | 0 |

Scores fluctuate in the cloud lab: ORVÉL's observed TBT was 70 ms on the first successful complete run and 900 ms on the final-lock rerun. Both runs matter; the score is not a production SLA. The sole failed scored SEO audit reported in the final run was is-crawlable (Page is blocked from indexing); deliberate demo noindex protection remains. The source implements product schema and metadata. No live internet deployment, actual-device manual accessibility or INP field data tested.

[Baseline Lighthouse evidence](evidence/lighthouse-baseline.json); final-lock reports linked above. Responsive results and timing are in the quality JSON evidence.

## Browser render evidence

- ORVÉL: [desktop](evidence/orvel-1440.webp), [tablet](evidence/orvel-768.webp), [mobile](evidence/orvel-375.webp), [mobile product](evidence/orvel-product-mobile.webp), [simulation confirmation](evidence/orvel-simulation-order.webp)
- VEYRUN: [desktop](evidence/veyrun-1440.webp), [tablet](evidence/veyrun-768.webp), [mobile](evidence/veyrun-375.webp), [mobile product](evidence/veyrun-product-mobile.webp), [simulation confirmation](evidence/veyrun-simulation-order.webp)

These are screenshots of the actual rendering, not static website mockups. They are archived as compressed WebP at their original dimensions; PNG originals are generated by the tests. All customer information and order IDs are synthetic non-production fixtures. The live cloud environment is session-scoped; use [runbook](RUNBOOK.md) for your own reproducible local preview rather than treating an internal localhost link as a public preview.

## Remediation and remaining gates

First browser launch failed because /usr/bin/chromium was only a wrapper and its binary was unavailable; Playwright CDN returned HTTP 403. A pinned packaged Chromium 158.0.1 installed from npm was independently launched and used for actual tests, without purchasing capacity. First full browser run generated two genuine development-system orders, but had an incorrect test expectation of a default Admin API currency field and axe findings for contrast and labels. These were fixed, and the complete 5-test suite passed on rerun. No false pass was reported. The Docker second iteration separately reached healthy services but failed the first add-to-bag interaction for both brands; see the CI progression below.

Remaining High vulnerability: [tar advisories](https://github.com/advisories/GHSA-7c32-79xj-j3jp) affect the nested extraction tooling Medusa → Vercel nft → Mapbox node-pre-gyp → tar. Tar 8 changes the packaging/stream APIs needed by the upstream 2.x package; an incompatible major override would be false security. The upstream [Mapbox release v3](https://github.com/mapbox/node-pre-gyp/releases/tag/v3.0.0) is a positive signal but registry/support chain is not verified compatible. **Do not deploy to production or expose untrusted archive inputs until compatible patched dependencies, audit and regression are reviewed.** Targeted AJV/semver fixes are same-major but outside pinned upstream narrow minors; a fresh installation, typecheck, migration, seed and all 25 backend checks passed, and the final locked combination was subsequently verified again: 5/5 live browser tests passed. Lighthouse final-lock measurements are reported without suppressing the slower sample.

In development, no Stripe card processing, real carrier, external notifications, server/domain purchase, or live commerce occurred. Any formal production architecture/hosting/business proposal requires user approval of these results first. Continue dependency and platform security review separately; no blanket claim of a secure production site.


### Docker CI iteration 1

[Run 52111328273](https://github.com/pliu2021/headless-commerce/actions/runs/52111328273): Docker image pull and PostgreSQL health verified, then npm 10.9.4 returned EUSAGE for lock synchronization (TypeScript peer graph). Native regression used npm 11.21.3 with the exact installed lock. Pin that exact npm version in both Docker images and CI; this is a targeted reproducibility correction, not a bypass of lock validation.

### Docker CI iteration 2

[Run 52111731260](https://github.com/pliu2021/headless-commerce/actions/runs/52111731260): container pull/build, migrations, seeds and service boot passed with npm 11.21.3. Chromium passed baseline security and both quality/accessibility checks but both commerce cases timed out at the initial add-to-bag confirmation. The original logs lacked browser POST diagnostics, so the unique cause was not established. This was reported as a failed browser run, not a Docker pass.

### Docker CI iteration 3 — resolved and verified

[Run 52113126850](https://github.com/pliu2021/headless-commerce/actions/runs/52113126850) on [`7059d86`](https://github.com/pliu2021/headless-commerce/commit/7059d869850022be3186e3722fa177deb86e09bf) uses the independently validated standalone Next runtime instead of the development hot-reload server, gates Add/variants on the actual hydrated cart session GET with retry, checks both seeded live catalogs/session configuration for readiness, and asserts the browser emits successful get/add POSTs with sanitized diagnostic codes on failure. All **5/5** browser and **25/25** backend lifecycle checks passed; artifacts uploaded and Compose stopped. This resolves the reproducible CI failure without weakening the tests or claiming the exact prior cause was uniquely proven. Development-only data, noindex, no real payments, and the unresolved HIGH `tar` production dependency gate remain unchanged.
