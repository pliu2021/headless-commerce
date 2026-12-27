# LISERELLE · Personalized embroidery storefront

A fictional French-language, single-product, artisan-inspired design study for a personalized striped toiletry pouch. It is an independent, buildless HTML/CSS/JavaScript demo. It is **not** a production shop, and is not connected to the repository's Medusa/Next commerce runtime.

## Preview locally

From the repository root, use a modern browser and serve the files on loopback:

```bash
python3 -m http.server 4173 --bind 127.0.0.1 --directory examples/liserelle/dist
```

Open `http://127.0.0.1:4173/`. No npm packages, environment variables, API keys, or network integrations are necessary.

## Interaction

- Choose the identifiable supplier fabric label `Red` (represented by approximate pink stripes); other photographed fabric colours are shown disabled, not as confirmed available variants.
- Choose among 26 numbered, colour-chart-based yarn options (#1–23 and #25–27). Supplier selector #24 lacks a corresponding chart photograph, so it is not selectable. Each mock cart line retains the exact catalog literals `Red` and `Cotton thread color N`.
- Enter a name of up to 16 graphemes, including accented Latin characters; validate locally and see a live embroidery preview.
- Set 1–10 pieces, compute the illustrative total at €32.90 each, and add, edit or remove a composition from the simulated bag.
- Reset the configurator independently of the bag. All selections are held in page memory only (not stored, submitted or transmitted). Reloading resets the demo.

The two WebP product/atelier images are original generated concept illustrations, not photos of a supplier, material, actual artisan workshop or production process. The SVG overlay uses a rounded script, raised yarn texture and adaptive width; it is illustrative rather than an embroidery machine stitch file. The brand is fictional, with no verified trademark availability, production origin, artisanal certification, delivery promises, inventory, customer records or actual sales. Price is indicative.

The included [Pacifico font](https://github.com/google/fonts/tree/main/ofl/pacifico) is licensed under the SIL Open Font License 1.1; the full license is at [dist/assets/pacifico-OFL.txt](dist/assets/pacifico-OFL.txt). This local font only approximates the supplier’s rounded yarn lettering, not its exact production artwork. The original demo source is covered by the repository's MIT license; third-party font rights are not relicensed.

## Supplier option evidence (catalog review; not a purchase or partnership)

- [CJdropshipping catalog product, SKU CJJT289626801AZ](https://cjdropshipping.com/product/travel-friendly-toiletry-bag-with-a-cozy-feel-p-2605190756331614700.html): public indexed page identifies `Color(Red)`, three fabric swatch elements (the other two names are not reliably exposed), and `Cotton thread color 1` through `Cotton thread color 27`. Lifestyle photos are not evidence of selectable variants or stock. The other pictured fabric colours are explicitly disabled pending confirmation.
- [Supplier yarn chart](https://oss-cf.cjdropshipping.com/product/2026/05/19/07/03cb44a0-dee6-487b-a998-f064c8f959f4_fine.jpeg): observed 26 samples, #1–23 and #25–27; #24 is absent. Demo RGB values are median samples from the chart, approximate and uncalibrated. No supplier photograph is rehosted in the demo.
- [Supplier dimensions and embroidery reference](https://oss-cf.cjdropshipping.com/product/2026/05/19/08/1c0fe6ee-8383-479c-9dad-6e1395d7fefc.jpg): 26.5 × 17 × 6.5 cm, with rounded rope-like script across much of the pouch face. Actual thread shade, stitching method, production font/available lettering, inventory and exact variant mapping require supplier confirmation.

## Verification and limits

- JavaScript syntax checked with `node --check examples/liserelle/dist/app.js`.
- Static HTML audit: 46 unique IDs, all referenced local file paths and explicit label associations resolved.
- Pacifico font character map verified for French accented Latin letters and apostrophe.
- A Node DOM mock executed the actual JavaScript entry point: accepted Éléonore/Anaïs, rejected digits and >16 graphemes; selection of thread #9/#26/#1 and exact supplier codes; 2 pieces = €65.80; add, edit to 3 pieces = €98.70, remove and reset passed. Static checks also confirm one enabled and four disabled fabric inputs and exactly 26 numbered yarn inputs.
- A managed local preview was started, but cloud browser navigation timed out; actual rendered yarn texture, font/preview placement, touch, accessibility and responsive visual quality have not been independently browser-verified by the initial author. Do not equate DOM mock tests with browser E2E.

The demo contains no real purchases, payments, shipping, account registration, customer data or deployment configuration. Its HTML is marked noindex. It is intentionally a standalone experience for review before integration.

## Future Medusa integration (not implemented)

Reuse the real backend's brand/channel configuration and variant inventory. Fabric may map to a product variant. Keep the chosen thread and normalized engraving text as validated line-item metadata, e.g. `{ personalization: { schema_version: 1, name: "Camille", thread: "9", supplier_thread_code: "Cotton thread color 9", supplier_fabric_code: "Red" } }`. Validate supported glyphs, length and options server-side, ensure different personalized lines cannot accidentally merge, derive the price and availability from Medusa rather than this UI, and carry the metadata reliably into order fulfillment. Before any real use, verify supplier options, manufacturing artwork, price, privacy, taxes and lead times; follow the repository's existing synthetic-only and security gates.
