# Headless Commerce — maintainer guide

This is a user-authorized, long-term open-source development project. The current public repository is a synthetic development lab, not a production shop.

## Non-negotiable boundaries

- Never purchase domains, hosting, paid plans, or external services during development. Do not send live charges, actual orders, shipment requests, or outbound personal/customer notifications.
- Only use the fictional catalog and synthetic example.invalid guest information. Never commit or share credentials, local .env files, actual personal data, databases, runtime logs, browser storage, or node_modules.
- Production planning and public selling require the owner's separate review of development evidence and explicit approval. The known tar high-severity dependency is a production blocker; do not make a blanket incompatible major override to pass an audit.
- Preserve the MIT project license and third-party notices. Do not copy reference brand text, logos, visuals or protected layouts.

## Read first

1. README.md, docs/PROJECT_PLAN.md and docs/VERIFICATION.md.
2. docs/ARCHITECTURE.md and docs/RUNBOOK.md; application READMEs for backend and storefront specifics.
3. Inspect the actual Git status, current lockfiles, latest CI and test evidence. Do not overwrite local changes.

## Verification discipline

- Commerce backend is the source of truth for products, variants, stock, price, shipment options, cart, and orders. No fake checkout is considered a successful real API verification.
- Single native PostgreSQL/Medusa/Next runtime can be exercised with scripts/demo-native.sh --test if Docker is unavailable. Standard alternative scripts/demo-compose.sh. Run actual E2E and backend lifecycle checks; do not conflate script presence with test success.
- Storefront brand identity lives in apps/storefront/lib/brands.ts and design tokens, not duplicated transaction flows. New brands need a seeded channel/key/catalog and original art; channel separation is not a full tenant-security boundary.
- Keep explicit development noindex, localhost binding, mock provider, signed cart cookies, origin and ownership checks. The user authorized optional PayPal sandbox-only testing, not live credentials/transactions, merchant products, banking or withdrawal. Keep provider off by default; local mock never calls PayPal. Do not represent a mock test as real sandbox verification. Preserve guardrails under improvements.
- Add tests for modifications, report real results and unverified portions, and update docs/evidence. CI on the standard public Ubuntu runner is free; no larger runner or paid service.

The owner's original constraints precede all later guesses. No formal production deployment plan or action until the owner confirms the verification results.
