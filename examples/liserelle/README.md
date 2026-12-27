# LISERELLE · Personalized embroidery storefront

A fictional French-language, single-product, artisan-inspired design study for a personalized striped toiletry pouch. It is an independent, buildless HTML/CSS/JavaScript demo. It is **not** a production shop, and is not connected to the repository's Medusa/Next commerce runtime.

## Preview locally

From the repository root, use a modern browser and serve the files on loopback:

```bash
python3 -m http.server 4173 --bind 127.0.0.1 --directory examples/liserelle/dist
```

Open `http://127.0.0.1:4173/`. No npm packages, environment variables, API keys, or network integrations are necessary.

## Interaction

- Choose from four fabric colourways and four embroidery thread colours.
- Enter a name of up to 16 graphemes, including accented Latin characters; validate locally and see a live embroidery preview.
- Set 1–10 pieces, compute the illustrative total at €32.90 each, and add, edit or remove a composition from the simulated bag.
- Reset the configurator independently of the bag. All selections are held in page memory only (not stored, submitted or transmitted). Reloading resets the demo.

The two WebP product/atelier images are original generated concept illustrations, not photos of a supplier, material, actual artisan workshop or production process. Fabric colourways are live, browser-local canvas transforms; the SVG overlay is illustrative rather than an embroidery machine stitch file. The brand is fictional, with no verified trademark availability, supplier, production origin, artisanal certification, delivery promises, inventory, customer records or actual sales. Price is indicative.

The included [Allura font](https://github.com/google/fonts/tree/main/ofl/allura) is licensed under the SIL Open Font License 1.1; the full license is at [dist/assets/allura-OFL.txt](dist/assets/allura-OFL.txt). The original demo source is covered by the repository's MIT license; third-party font rights are not relicensed.

## Verification and limits

- JavaScript syntax checked with `node --check examples/liserelle/dist/app.js`.
- Static HTML audit: 46 unique IDs, all referenced local file paths and explicit label associations resolved.
- Allura font character map verified for French accented Latin letters and apostrophe.
- A Node DOM mock executed the actual JavaScript entry point: accepted Éléonore/Anaïs, rejected digits and >16 graphemes; colour and thread selection; 2 pieces = €65.80; add, edit to 3 pieces = €98.70, remove and reset passed.
- A managed local preview was started, but cloud browser navigation timed out; pixel recolouring, actual font/preview placement, touch, accessibility and responsive visual quality have not been independently browser-verified by the initial author. Do not equate DOM mock tests with browser E2E.

The demo contains no real purchases, payments, shipping, account registration, customer data or deployment configuration. Its HTML is marked noindex. It is intentionally a standalone experience for review before integration.

## Future Medusa integration (not implemented)

Reuse the real backend's brand/channel configuration and variant inventory. Fabric may map to a product variant. Keep the chosen thread and normalized engraving text as validated line-item metadata, e.g. `{ personalization: { schema_version: 1, name: "Camille", thread: "bordeaux" } }`. Validate supported glyphs, length and options server-side, ensure different personalized lines cannot accidentally merge, derive the price and availability from Medusa rather than this UI, and carry the metadata reliably into order fulfillment. Before any real use, verify supplier options, manufacturing artwork, price, privacy, taxes and lead times; follow the repository's existing synthetic-only and security gates.
