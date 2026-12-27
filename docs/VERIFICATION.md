# Development verification — initial milestone

Date: 2026-12-27. The user has authorized development and synthetic testing only. This report is **not** an approval for production, real payments, or disclosure of personal data.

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
| Container portability | Compose YAML initially parsed, native combined system exercised on cloud; Docker CLI/daemon unavailable here. First GitHub Docker CI successfully pulled PostgreSQL, created a healthy DB, pulled Node and began building images; npm 10 rejected the npm 11-generated backend lock. Both Dockerfiles and CI now pin verified npm 11.21.3. Re-run pending; inspect Actions for actual result | [Compose](../compose.yaml), [CI](../.github/workflows/demo-ci.yml) |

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

First browser launch failed because /usr/bin/chromium was only a wrapper and its binary was unavailable; Playwright CDN returned HTTP 403. A pinned packaged Chromium 158.0.1 installed from npm was independently launched and used for actual tests, without purchasing capacity. First full browser run generated two genuine development-system orders, but had an incorrect test expectation of a default Admin API currency field and axe findings for contrast and labels. These were fixed, and the complete 5-test suite passed on rerun. No false pass was reported.

Remaining High vulnerability: [tar advisories](https://github.com/advisories/GHSA-7c32-79xj-j3jp) affect the nested extraction tooling Medusa → Vercel nft → Mapbox node-pre-gyp → tar. Tar 8 changes the packaging/stream APIs needed by the upstream 2.x package; an incompatible major override would be false security. The upstream [Mapbox release v3](https://github.com/mapbox/node-pre-gyp/releases/tag/v3.0.0) is a positive signal but registry/support chain is not verified compatible. **Do not deploy to production or expose untrusted archive inputs until compatible patched dependencies, audit and regression are reviewed.** Targeted AJV/semver fixes are same-major but outside pinned upstream narrow minors; a fresh installation, typecheck, migration, seed and all 25 backend checks passed, and the final locked combination was subsequently verified again: 5/5 live browser tests passed. Lighthouse final-lock measurements are reported without suppressing the slower sample.

In development, no Stripe card processing, real carrier, external notifications, server/domain purchase, or live commerce occurred. Any formal production architecture/hosting/business proposal requires user approval of these results first. Continue dependency and platform security review separately; no blanket claim of a secure production site.


### Docker CI iteration 1

[Run 52111328273](https://github.com/pliu2021/headless-commerce/actions/runs/52111328273): Docker image pull and PostgreSQL health verified, then npm 10.9.4 returned EUSAGE for lock synchronization (TypeScript peer graph). Native regression used npm 11.21.3 with the exact installed lock. Pin that exact npm version in both Docker images and CI; this is a targeted reproducibility correction, not a bypass of lock validation.
