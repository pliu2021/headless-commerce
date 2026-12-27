# Headless Commerce

An open-source, self-hostable foundation for premium, independent storefronts.

**Status:** working synthetic-data development demonstration, not a production store. No real payment, physical fulfillment, or paid services.

Two fictional brands share the same live Medusa v2 commerce engine:

| ORVÉL — Objects of sound | VEYRUN — Field equipment |
| --- | --- |
| [Desktop preview](docs/evidence/orvel-1440.webp) · [Mobile](docs/evidence/orvel-375.webp) | [Desktop preview](docs/evidence/veyrun-1440.webp) · [Mobile](docs/evidence/veyrun-375.webp) |

## Run

```bash
git clone https://github.com/pliu2021/headless-commerce.git
cd headless-commerce
bash scripts/demo-compose.sh
```

Local only: `http://localhost:3000/orvel`, `/veyrun`; Medusa Admin at `http://localhost:9000/app`. The no-Docker cloud fallback runs actual native PostgreSQL, Medusa and standalone Next:
```bash
bash scripts/demo-native.sh
```

See the [development runbook](docs/RUNBOOK.md) for prerequisites, test commands, safe environment configuration, fallback Chromium and known limitations. Docker Compose was independently verified on the GitHub-hosted Ubuntu runner: [successful CI run 52113126850](https://github.com/pliu2021/headless-commerce/actions/runs/52113126850) for [commit 7059d86](https://github.com/pliu2021/headless-commerce/commit/7059d869850022be3186e3722fa177deb86e09bf). The cloud computer has no Docker daemon, so its native fallback is also independently verified.

## Optional PayPal sandbox integration (development)

See [sandbox-only provider and local test runbook](docs/PAYPAL_SANDBOX.md). The default provider is unchanged. The optional local simulator never contacts PayPal; real sandbox use requires separate private test credentials and verification. Live payments remain forbidden.

## Technology and verification

- Medusa 2.25.5, PostgreSQL 17, Next.js 16.5.3 + TypeScript + Tailwind, two sales channels with separate Store keys, `pp_system_default` synthetic payments.
- Original vector art, responsive brand-specific design tokens, reusable commerce components, server-rendered catalog and product pages, real variant/inventory/price, guest checkout.
- **Docker CI: 5/5 Chromium browser tests + 25/25 backend lifecycle check groups passed** with actual PostgreSQL, Medusa and standalone production-mode Next. This is a demo runtime, not a production deployment. Native verification also passed the same functional suite, 4 storefront unit tests, six responsive homepage accessibility scans and mobile Lighthouse lab checks; see [verification report](docs/VERIFICATION.md) and [CI verification artifact (time-limited)](https://github.com/pliu2021/headless-commerce/actions/runs/52113126850/artifacts/17977342603).
- Development noindex/localhost only. Lighthouse scores are local lab samples (mobile performance 79/99 on the final-lock rerun, not a production SLA; SEO 69/69 with deliberate noindex). Production security is **not** approved: one known **HIGH** transitive `tar` dependency advisory remains; see [audit](docs/evidence/dependency-audit.json).

[项目计划（中文）](docs/PROJECT_PLAN.md) · [Architecture and license research](docs/ARCHITECTURE.md) · [Backend guide](apps/commerce/README.md) · [Storefront guide](apps/storefront/README.md)

All original project code is MIT. Third-party dependencies retain their own licenses, with [attribution](NOTICE.md). Fictional brand designs are illustrative only, not a claim of trademark availability. Real production deployment requires independent review and the owner's confirmation.
