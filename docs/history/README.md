# History: the Shopify test phase

The Wine Label Designer started as a test: could it run inside a Shopify shop? These records are
from that phase (November and December 2026). Each describes a test in the development store, what it found,
and the project owner's decisions that followed. The decisions themselves are binding through
[AGENTS.md](../../AGENTS.md); the README and docs/specs/ describe how the app works today. Older entries here name README sections that are now in docs/specs/ (index: docs/specs/README.md).

- [SHOPIFY-TEST.md](SHOPIFY-TEST.md): the first test in a development store, its findings and decisions.
- [SHOPIFY-ORDER-TEST.md](SHOPIFY-ORDER-TEST.md): the order flow (the label PDF through the cart into Files).
- [SHOPIFY-FORM-TEST.md](SHOPIFY-FORM-TEST.md): the theme's own product form with a file field.
- [SHOPIFY-VARIANT-TEST.md](SHOPIFY-VARIANT-TEST.md): the label variant (Original or Personalised label).
- [SHOPIFY-DESIGN-TEST.md](SHOPIFY-DESIGN-TEST.md): the label's design file, design ID and template with the order, and Flow copying it into Files (December 2026).
- [SHOPIFY-MY-DESIGNS-TEST.md](SHOPIFY-MY-DESIGNS-TEST.md): "My label designs" in the customer account, the design link to the product page, "Remove", and what Flow can do for deleting (December 2026).
- [`shopify-test/`](shopify-test/): the scripts these tests pasted into the browser console.
