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

Tax mode MUST be deliberately selected. `import_due` accepts only order amounts with zero collected sales tax and labels any import tax/duty as contingent on the applicable arrangement, not a VAT exemption claim. `fr_vat_collected` supports only a stored French 20% VAT line on every item/shipping line, EUR, actual tax amount that reconciles to the order, no assumed IOSS registration. For 32.90 gross VAT-inclusive, 27.42 HT + 5.48 TVA. The branch does not configure tax collection or determine the legal applicable regime. Confirm pricing, collection party, registration, import arrangement, exemptions, and invoice rules with competent legal/tax advisers before real selling; no automatic customs declarations. Discounts, other tax rates, mixed tax treatment, and multi-currency are blocked pending implementation; differences from the order are refused rather than silently corrected.

The single private snapshot contains seller/buyer fields and PDF bytes. Do not commit directory; keep it private, encrypted and backed up according to your eventual retention and deletion obligations. File created with 0600 permissions, directory 0700, atomic hard-link no-replace prevents concurrent retry duplication on a single shared filesystem. Full Medusa order ID yields stable unique **TEST** number across brands; no fake sequence/promise of statutory continuity. Once issued, immutable original remains accessible for the same owner even if the order is refunded. A refund or cancellation before first issue is rejected. Credit notes/avoir are not implemented; formal invoice/credit note sequences, deletion controls, audit trail, immutable WORM backup/DB transactions, verified refund/capture and account/admin download require a production design and approval. Order session is only the latest order in that browser, expires after seven days; no recovery after cookie expiry. No email. No actual payment proof (test system order may only be authorized).

## Download and protection

Order confirmation offers a French PDF link only when enabled. The API `GET /api/:brand/invoice/:orderId` checks the same brand-bound, HMAC-signed HttpOnly order session cookie **before** reading the private snapshot or calling Medusa; the ID must match, sales channel verified on first issue, no global invoice list. Unauthorized, forged, wrong-brand or wrong-order requests return identical 404; PDF is attachment/no-store/noindex. Direct Medusa Store order retrieval remains the upstream demo's ID-based endpoint; keep Medusa internal and harden its order ownership before any internet-facing deployment. This module protects its own invoice endpoint, not all upstream PII. Never expose invoice storage as a static directory.

## Run evidence

Unit tests run with `npm test --prefix apps/storefront`; browser/API integration uses test orders from real local Medusa and system payment. See the integration script and evidence. Use `pdftotext -layout` to verify actual downloaded PDF. This branch is separate from the PayPal sandbox experiment and does not change checkout payment provider. Preserve main.

The invoice model and persistence are brand-neutral. The Next route deliberately accepts only the existing registered Medusa brands; LISERELLE currently exists as a standalone presentation example, not a seeded commerce channel. Once LISERELLE is registered in the same Medusa/Next commerce framework with its own sales channel and key, this route can serve it without a separate invoice engine. No fabricated LISERELLE order is presented as transactional evidence.
