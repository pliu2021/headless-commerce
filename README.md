# Headless Commerce

An open-source, self-hostable foundation for premium, independent storefronts.

**Status:** working synthetic-data development demonstration, not a production store. No real payment, fulfillment, or paid services.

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

See the [development runbook](docs/RUNBOOK.md) for prerequisites, test commands, safe environment configuration, fallback Chromium and known limitations. Compose execution is tracked in Actions; the cloud environment has no Docker daemon.

## Technology and verification

- Medusa 2.25.5, PostgreSQL 17, Next.js 16.5.3 + TypeScript + Tailwind, two sales channels with separate Store keys, `pp_system_default` synthetic payments.
- Original vector art, responsive brand-specific design tokens, reusable commerce components, server-rendered catalog and product pages, real variant/inventory/price, guest checkout.
- 25 backend HTTP check groups, 4 storefront unit tests, 5 real browser tests, six responsive homepage accessibility scans and mobile Lighthouse lab results; see [verification report and evidence](docs/VERIFICATION.md).
- Development noindex/localhost only. Production security is **not** approved: one known transitive high dependency advisory remains; see [audit](docs/evidence/dependency-audit.json).

[项目计划（中文）](docs/PROJECT_PLAN.md) · [Architecture and license research](docs/ARCHITECTURE.md) · [Backend guide](apps/commerce/README.md) · [Storefront guide](apps/storefront/README.md)

All original project code is MIT. Third-party dependencies retain their own licenses, with [attribution](NOTICE.md). Fictional brand designs are illustrative only, not a claim of trademark availability. Real production deployment requires independent review and the owner's confirmation.
