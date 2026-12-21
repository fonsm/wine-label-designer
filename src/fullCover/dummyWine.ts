// The spec's dummy wine (docs/specs/full-cover-label.md, "Product metafields"): the product's
// wine_info metafields as the shop's block writes them. The admin page fills the panel with it
// while the shop owner designs a full-cover template (no product is tied to a template); the tests
// use it as a product with all its mandatory details.
export const DUMMY_WINE_INFO = {
  producer: 'Weingut Muster',
  wine_name: 'Riesling Kabinett 2025',
  spine_text: 'RIESLING',
  category: 'Qualitätswein',
  pdo_pgi: 'Mosel · geschützte Ursprungsbezeichnung',
  origin: 'Wein aus Deutschland',
  alcohol: 12.5,
  volume_ml: 750,
  allergens: 'Enthält Sulfite',
  ingredients: 'Trauben, Saccharose, Konservierungsstoff: Sulfite',
  nutrition: [
    'Brennwert: 293 kJ / 70 kcal',
    'Fett: 0 g',
    'davon gesättigte Fettsäuren: 0 g',
    'Kohlenhydrate: 2,6 g',
    'davon Zucker: 0,8 g',
    'Eiweiß: 0 g',
    'Salz: 0 g',
  ].join('\n'),
  bottler: 'Weingut Muster, Moselweinstraße 1, 54470 Bernkastel-Kues, Deutschland',
  sugar_content: null,
  minimum_durability: null,
};
