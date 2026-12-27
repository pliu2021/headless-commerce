# French commercial invoice preview (test only)

**Not a statutory invoice, VAT return, IOSS registration, fapiao, or production-ready fiscal system.** The current repository is a synthetic Medusa development lab. This branch demonstrates French PDF issue/download from a real test order. No real payment, shipment, email, personal information or tax submission is made. Do not copy real seller information into the public repository or use the test invoice in business.

## Seller configuration, taxes and storage

Set these server-only variables locally (not in Git). Example values are explicitly fictional:

```dotenv
INVOICE_PREVIEW_ENABLED=1
INVOICE_TAX_MODE=import_due
INVOICE_STORE_DIR=/absolute/private/demo-invoices
INVOICE_SELLER_NAME=Vendeur Exemple TEST
INVOICE_SELLER_ADDRESS_LINES=["Adresse fictive 1","Ville Exemple"]
INVOICE_SELLER_REGISTRATION_REFERENCE=
```

Seller mode is **natural person conducting lawful business in China**, not a French company. In a separate approved live deployment, supply the true lawful seller's legal name and address from a private runtime secret/config, plus verified business/tax identifiers if applicable. These data are printed exactly as configured; PDF's standard French/Latin font requires a verified Latin transcription of names/addresses that contain non-Latin characters. No invented registration number. This implementation ALWAYS labels the document as a test specimen and cannot issue a real invoice.

Tax mode MUST be deliberately selected. `import_due` accepts only order amounts with zero collected sales tax and labels any import tax/duty as contingent on the applicable arrangement, not a VAT exemption claim. `fr_vat_collected` supports only a stored French 20% VAT line on every item/shipping line, EUR, actual tax amount that reconciles to the order, no assumed IOSS registration. For 32.90 gross VAT-inclusive, 27.42 HT + 5.48 TVA. [Download the synthetic LISERELLE arithmetic fixture (PDF)](evidence/invoice-vat-fixture.pdf), rendered by the same module. This fixture is not a Medusa transaction. The branch does not configure tax collection or determine the legal applicable regime. Confirm pricing, collection party, registration, import arrangement, exemptions, and invoice rules with competent legal/tax advisers before real selling; no automatic customs declarations. Discounts, other tax rates, mixed tax treatment, and multi-currency are blocked pending implementation; differences from the order are refused rather than silently corrected.

The single private snapshot contains seller/buyer fields and PDF bytes. Do not commit directory; keep it private, encrypted and backed up according to your eventual retention and deletion obligations. File created with 0600 permissions, directory 0700, atomic hard-link no-replace prevents concurrent retry duplication on a single shared filesystem. Full Medusa order ID yields stable unique **TEST** number across brands; no fake sequence/promise of statutory continuity. Once issued, immutable original remains accessible for the same owner even if the order is refunded. A refund or cancellation before first issue is rejected. Credit notes/avoir are not implemented; formal invoice/credit note sequences, deletion controls, audit trail, immutable WORM backup/DB transactions, verified refund/capture and account/admin download require a production design and approval. Order session is only the latest order in that browser, expires after seven days; no recovery after cookie expiry. No email. No actual payment proof (test system order may only be authorized).

## Download and protection

Order confirmation offers a French PDF link only when enabled. The API `GET /api/:brand/invoice/:orderId` checks the same brand-bound, HMAC-signed HttpOnly order session cookie **before** reading the private snapshot or calling Medusa; the ID must match, sales channel verified on first issue, no global invoice list. Unauthorized, forged, wrong-brand or wrong-order requests return identical 404; PDF is attachment/no-store/noindex. Direct Medusa Store order retrieval remains the upstream demo's ID-based endpoint; keep Medusa internal and harden its order ownership before any internet-facing deployment. This module protects its own invoice endpoint, not all upstream PII. Never expose invoice storage as a static directory.

## Run evidence

From a local machine with Node, PostgreSQL embedded runtime prerequisites, and `pdftotext` (Poppler), run in two terminals sharing the same loopback network:

```sh
export INVOICE_PREVIEW_ENABLED=1 INVOICE_TAX_MODE=import_due
export INVOICE_STORE_DIR="$PWD/.runtime/invoice-private"
export INVOICE_SELLER_NAME='Vendeur Exemple TEST'
export INVOICE_SELLER_ADDRESS_LINES='["Adresse fictive 1","Ville Exemple"]'
bash scripts/demo-native.sh
```

```sh
npm test --prefix apps/storefront
MEDUSA_BACKEND_URL=http://127.0.0.1:9000 \
INVOICE_TEST_FRONTEND=http://127.0.0.1:3000 \
node scripts/test-invoice-preview.mjs
```

The integration script creates two new synthetic system-payment orders directly through the real Medusa Store API and captures/refunds only those orders. To isolate the invoice API from unrelated cold checkout timeouts, the harness mints the exact checkout-signed owner token using the local private `STOREFRONT_SESSION_SECRET` (export the generated value from `apps/storefront/.env.local` in the test terminal; never print or commit it). It then exercises the public-facing Next invoice route over HTTP. The existing browser checkout flow is separately verified by the main demo CI. Output and PDF are under `.runtime/invoice-evidence`, never the private snapshot or credentials. Use `pdftotext -layout` to inspect actual downloaded PDF. Docker Compose launch remains unchanged with invoice disabled by default; enabling it requires private env injection and persistent writable volume owned by the storefront's runtime user. Do not mount the storage in `public/`. This branch is separate from the PayPal sandbox experiment and does not change checkout payment provider. Preserve main.

The invoice model and persistence are brand-neutral. The Next route deliberately accepts only the existing registered Medusa brands; LISERELLE currently exists as a standalone presentation example, not a seeded commerce channel. Once LISERELLE is registered in the same Medusa/Next commerce framework with its own sales channel and key, this route can serve it without a separate invoice engine. No fabricated LISERELLE order is presented as transactional evidence.

## Executed verification (2026-12-27)

- TypeScript, ESLint, all 8 storefront unit tests (4 invoice-specific), and production-mode Next standalone build passed. The PDF renderer supports verified French accents, line wrapping and page continuation.
- A fresh isolated PostgreSQL 17 / Medusa v2.25.5 instance seeded actual products and created two real test-system orders via Store API, no real payments. The original signed-token route then issued a French PDF over HTTP for the first order: €349.00 item + €8.00 delivery, €357.00 total, €0 VAT collected in the explicit import-due preview mode. The full PDF was parsed with `pdftotext` and matched all stored amounts and fictional billing details.
- **10/10 real HTTP checks passed**: completed order, five authorization denial variants, PDF amount/content/header validation, parallel retry byte equality, actual Admin system capture/refund preserving original bytes, actual system refunded-before-issue rejected. See [sanitized summary](evidence/invoice-preview-summary.json) and [actual Medusa order PDF](evidence/invoice-real-order.pdf). Both include fictional data only; the VAT fixture is separately marked synthetic.
- The first attempt's pre-existing checkout BFF timed out during address update under unusually slow cloud cold starts. Direct real Store API creation with the same signed order-session implementation isolates invoice testing without changing shared checkout timeout or claims. Full live browser commerce tests belong to separate existing main CI; invoice link visual interaction and Compose enabling were not separately browser-tested here.
- The branch intentionally remains test-only; production tax/regulatory validation, sequential statutory invoice / avoir numbers, refund note issuance, secure account recovery/admin access, Unicode address support beyond verified Latin transcription, and private storage operations still require a separately approved implementation. No production readiness assertion.
