# Notices and provenance

The original application and brand concept artwork in this repository is licensed under the root MIT license. ORVÉL and VEYRUN are fictional design studies; no trademark ownership or name availability is asserted. The product illustrations are original vector studies, not copied from the reference brand sites.

The Medusa application scaffold in `apps/commerce` is adapted from [Medusa starter default](https://github.com/medusajs/medusa-starter-default/tree/9565d9d5487e470137c63824fe58c59a2098bde8). Its [upstream package metadata](https://github.com/medusajs/medusa-starter-default/blob/master/package.json) credits Medusa and declares MIT. Medusa core is used subject to [its upstream license](https://github.com/medusajs/medusa/blob/develop/LICENSE), including enterprise exclusions; no paid enterprise capability is enabled. Third-party dependencies and bundled native PostgreSQL/Chromium packages retain their upstream licenses and notices, and are not vendored here. See [architecture and license notes](docs/ARCHITECTURE.md).

The invoice preview uses [pdf-lib 1.17.1](https://github.com/Hopding/pdf-lib/tree/v1.17.1) (MIT), with its standard-fonts and upng packages (MIT), pako (MIT/Zlib) and tslib (0BSD) per the pinned storefront lockfile. No custom third-party fonts are embedded.

The LISERELLE integration reuses the original generated concept WebPs and existing original storefront assets from `examples/liserelle/dist`. Pacifico is redistributed with its [SIL OFL 1.1 license](apps/storefront/public/liserelle/pacifico-OFL.txt); no supplier imagery is rehosted.
