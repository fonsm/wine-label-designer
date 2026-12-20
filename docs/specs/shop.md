# The designer in the shop

The designer embedded on a Shopify product page: the block, the popup and how it loads.

## Embedding in a shop page (Shopify test)

For the Shopify test (a theme app extension on a product page), the app can run inside another page. `dist-embed/` is one flat folder, as a theme extension's `assets/` folder needs: `wine-label-designer.js`, `wine-label-designer.css`, and the chunks, fonts and thumbnails (`wld-*`). It contains only file types a theme app extension accepts (`.js`, `.css`, `.png` and a few more; checked on every build), so the fonts are built as scripts, see below. The script finds all other files next to itself, so they can be served from Shopify's CDN.

The shop's product page needs one element, directly below the theme's variant picker, and the script:

```html
<div
  data-wine-label-designer
  data-language="de"
  data-label-option="Label"
  data-label-value="Personalised label"
  data-original-value="Original label"
  data-bottle="schlegel-750"
  data-glass-color="#3d4019"
  data-capsule-color="#ecebe7"
  data-collar="true"
  data-collar-height="22"
  data-label-width="90"
  data-label-height="120"
>
  <script type="application/json" data-product>
    { "options": ["Label"], "variants": [{ "id": 101, "options": ["Original label"] }, …] }
  </script>
</div>
<script type="module" src="…/wine-label-designer.js"></script>
```

- `data-language`: the shop's language (`de`, `de-DE`, `en`, …). Other languages fall back to the browser language, then English.
- `data-label-option`, `data-label-value`, `data-original-value` and the `data-product` script: the product option for the label, its values with and without a personalised label, and the product's options and variants (see "Orders" below). Required: without them, or if they do not fit the product (no such option, or no variant with one of the values), the block shows nothing and logs a console warning.
- `data-bottle`: **the product's bottle**, one of the app's built-in bottles by its id: `bordeaux-750`, `champagne-750` or `schlegel-750` (the files in `src/templates/data/bottles/`; on 2026-12-07 the project owner replaced the test bottles Bordeaux, Burgundy and Sekt by a real Bordeaux, more real bottles follow). It comes from the shop's **Bottle** entry that the product's metafield `custom.bottle` links to: its field `shape`, a single line text with one of these ids, typed exactly (Shopify offers no preset choices in a metaobject; the app checks the id). So the shop shows exactly the bottle of the standalone app, including measured outlines (decided by the project owner on 2026-12-01; until then the shop typed its bottles into a `bottle` metaobject). A new bottle is added to the app, ideally from the glass maker's technical drawing. The bottle is chosen on the product in the shop admin, so the popup offers **no bottle choice** (decided by the project owner on 2026-11-30; the standalone app keeps it). Without a bottle, or with an unknown id, the app uses the standard bottle and logs a console warning that lists the valid ids.
- `data-glass-color`, `data-capsule-color` (optional): the bottle's colours as `#rrggbb`, from the same Bottle entry, so one shape serves products in several colours (decided by the project owner on 2026-12-01). The shape always stays the built-in one. An empty colour keeps the built-in colour; an invalid one too, with a console warning.
- `data-collar` (optional): `true` offers the shopper a collar label for this product (the Bottle entry's yes/no field `collar`, decided by the project owner on 2026-12-02). Anything else, or a missing or unknown bottle, offers none.
- `data-label-width`, `data-label-height`: **the label's size** in mm, from the Bottle entry (`label_width_mm`, `label_height_mm`), because it depends on the bottle (decided by the project owner on 2026-12-02). The popup has no "Label size" section: the label starts in this size, and a template or an opened design file is fitted to it (elements keep their place relative to the centre). Without both, or outside 30 to 300 mm: 90 × 120 mm and a console warning. The standalone app keeps its size choice.
- `data-full-cover-width`, `data-full-cover-height`, `data-full-cover-panel-width` (optional): the whole full-cover label and its fixed panel in mm, from the Bottle entry (`full_cover_width_mm`, `full_cover_height_mm`, `full_cover_panel_width_mm`). Read and checked against the bottle, but not offered to shoppers yet ([full-cover-label.md](full-cover-label.md)). If they are incomplete or do not fit, a console warning says why.
- The `data-wine-info` script (optional): the product's `wine_info` metafields for the full cover's fixed panel, a JSON object by key (`{ "wine_name": "…", "alcohol": 12.5, … }`; empty ones `null`). Only read when the bottle has a valid full cover. If a mandatory detail is missing or wrong, the full cover is not offered and a console warning names each field ([full-cover-label.md](full-cover-label.md), "Product metafields").
- `data-full-cover-value` (optional): the label option's value for the full cover, for example `Full cover label`, a third value next to the two above with its own variants and price; without it, or if no variant has it, no full cover is offered (a console warning names the value). The `data-full-cover-templates` script (optional): the Bottle entry's `full_cover_templates`, as the templates' list; each design must be a full cover (`labelKind: "fullCover"`), else it is left out with a warning. See [full-cover-label.md](full-cover-label.md).
- `data-label-language` (optional): the language of the words the app adds to that panel; `de` (the default) is the only one for now.
- The `data-templates` script (optional): **the bottle's label templates**, a JSON list of `{ "id", "name", "design", "occasion" }` from the Bottle entry's `templates` (metaobject "Label template", decided by the project owner on 2026-12-04). In the shop the gallery offers "Empty label" and these templates instead of the built-in ones; each is checked like a design file (older versions are upgraded), fitted to the label size and given its id as `templateId`; a broken one is left out with a console warning. Their previews are drawn by the designer. Without any: only "Empty label". The standalone app keeps its built-in templates.
- The `data-collar-templates` script (optional): **the bottle's collar templates**, a JSON list of `{ "id", "name", "design" }` from the Bottle entry's `collar_templates` (metaobject "Collar template"; the owner's plan of 2026-12-05). Only read when the bottle offers the collar label (`data-collar`). Each `design` must be a collar template (`fonsultancy-wine-collar`, see "Collar label"); a broken one is left out with a console warning.
- `data-collar-height` (optional): the collar's height in mm (the Bottle entry's field `collar_height`, decided by the project owner on 2026-12-02). Its position stays the bottle's (right below the capsule). It must lie flat: 8 to 50 mm, and within the part of the neck that is straight or an even cone (`maxCollarHeightMm`: Bordeaux 19.2, Schlegel 34.2, Champagne 40.5 mm). Empty: the built-in height; not a number, or too high: the built-in height and a console warning naming the most that fits.

In a theme app extension, the block's Liquid writes this from the product and its metafields. A short sketch below; the working block, with the field keys of the test store, is `extensions/wine-label-designer/blocks/wine_label_designer.liquid` in the Shopify app repository [`wine-label-wizard-shopify`](https://github.com/fonsm/wine-label-wizard-shopify):

```liquid
{%- assign bottle = product.metafields.custom.bottle.value -%}
<div data-wine-label-designer
     data-language="{{ request.locale.iso_code }}"
     data-label-option="{{ block.settings.label_option }}"
     data-label-value="{{ block.settings.label_value }}"
     data-original-value="{{ block.settings.original_value }}"
     data-bottle="{{ bottle.shape.value | escape }}"
     data-glass-color="{{ bottle.glass_color.value | escape }}"
     data-capsule-color="{{ bottle.capsule_color.value | escape }}"
     data-collar="{{ bottle.collar.value | escape }}"
     data-collar-height="{{ bottle.collar_height.value | escape }}"
     data-label-width="{{ bottle.label_width_mm.value | escape }}"
     data-label-height="{{ bottle.label_height_mm.value | escape }}">
  <script type="application/json" data-product>
    {"options": {{ product.options | json }}, "variants": [{%- for v in product.variants -%}
      {"id": {{ v.id }}, "options": {{ v.options | json }}}{%- unless forloop.last -%},{%- endunless -%}
    {%- endfor -%}]}
  </script>
</div>
<script type="module" src="{{ 'wine-label-designer.js' | asset_url }}"></script>
```

How the embedded app behaves:

- The element shows a short notice and **"Design label"** (after saving: **"Edit label"**); the designer opens in a **popup** (a modal `<dialog>`, the full window on phones, at most 1200 px wide on large screens). See "Orders" below.
- It lives in a **shadow root** on that element, so the theme's CSS does not reach it and its CSS does not reach the theme. Inherited styles are reset (including the text direction, so a right-to-left shop page does not mirror the app), and `rem` sizes are turned into `px`, because themes change the page's root font size. The layout breakpoints follow the app's own width (container queries), not the window's (`src/embed/shadowCss.ts`); in the popup, the app has its own root, so they follow the popup's width.
- **Width of the block:** it takes the full width the theme gives the block. Where a theme sizes blocks by their content (an inline-block, a grid `auto` column), it is 320 px wide at most and shrinks to a narrower, padded phone section instead of sticking out. The theme's CSS on the element itself beats the app's `:host` rule, so the shop's block repeats the layout inline: `style="display: grid; grid-template-columns: minmax(0, 1fr); width: 100%; min-width: 0; max-width: 100%"` (`e2e/embed.spec.ts` checks the block in five theme layouts at 1280 px and on a padded 320 px phone).
- It has **no "Print PDF" section** (download for one's own printer or a print shop, calibration page): in the shop, "Save label" makes the PDF for the order (decided by the project owner on 2026-12-03). The standalone app keeps it.
- It has **no page title, no `<main>` and no language switch**, follows the shop's language, and never changes the shop's document (title, `lang`) or stores anything, not even the language. Outside its element, it only adds its PDF field to the theme's product forms and selects the label in the theme's variant picker (`src/embed/themeForm.ts`).
- The label fonts are added to the page with the FontFace API (font rules inside a shadow root are ignored), from the same rules as `src/fonts/fonts.css`, under **the app's own names** (for example "WLD Playfair Display"). A theme can have a font with the same name, hosted elsewhere; the app must never make the browser load it. For the same reason, a font name the app does not know (for example from a design file) is shown in a generic font instead of being looked up on the page, and the interface itself uses only generic fonts (`system-ui, sans-serif`), in the standalone app too. Shopify accepts no font files in an extension, so each font is built into its own script that holds the unchanged font as a `data:` URL. The app loads that script the first time a label uses the font, then adds the font to the page (`src/embed/fontFaces.ts`). So, like before, a font loads only when a label uses it; it is about a third larger (about 7.4 MB for the whole folder instead of 6 MB), and less after compression.
- **Network rule** (decided by the project owner, see AGENTS.md): embedded, the app's files may come from the shop's domain and Shopify's CDN, still only `GET` and never with user data. The app itself sends nothing; the theme's "Add to cart" sends the label (the order upload below).
- `e2e/embed.spec.ts` checks all this, and the order upload, in a fake product page (`e2e/shop/product.html`) with deliberately hostile theme CSS, a variant picker, two product forms and another product's form, like the themes tested in the development store, with the page and the app's files on two different origins, like a shop and its CDN.

## Product page and popup loading

On a shop's product page, `wine-label-designer.js` holds only the block ("Design label", its notice and the bridge to the theme's product form; `main.tsx`, `blockConfig.ts`, `LabelOption.tsx`): about 90 kB gzipped. It carries only its own texts (`src/embed/blockMessages.ts`, with the preview's for the small bottle after saving; decided by the project owner, 2026-12-17, at 97.3 of the 100 kB); the designer brings all others when it loads (`Designer.tsx`). `scripts/first-load.test.mjs` keeps the other texts out of the product page and checks that every text the block shows is among its own. The designer itself (`Designer.tsx`: the editor, its settings from the page, fonts, templates, graphics) is a file of its own. It is loaded when the browser is idle after the page has loaded, or at the latest when the shopper opens the popup; until then the popup says "Der Designer wird geladen …". The build checks the product page's size (`scripts/check-embed-size.mjs`, limit 100 kB).

## The popup's three steps

In a shop's popup the designer guides through three steps (decided by the project owner on 2026-12-04; only the popup: the workshop and the template editor in the admin keep the plain editor), `src/embed/PopupSteps.tsx`:

1. **Vorlage wählen (Pick a template):** the bottle's templates from the shop and the empty label as large cards. Picking one leads to step 2. Since 2026-12-20 a row of **occasions** above them (see below). No "Open design" since 2026-12-18 (the project owner: it confuses shoppers; an ordered label opens again through "Use this design", `docs/specs/orders-and-designs.md`); "Weiter" keeps the label as it is. Picking another template later replaces the label (undo brings it back).
2. **Design bearbeiten (Edit design):** the editor, without the templates, the collar label and saving.
3. **Fertigstellen (Finish):** the bottle preview first (since 2026-12-16: the paper's hint points to it, and on phones it was two screens further down), then the paper, the collar label (if the shop offers it for the bottle), "Save label" (the order PDF; with a notice while a photo spot is still empty, docs/specs/editor.md, "Photo spots"). "Save design on your device" was here until 2026-12-18 (removed with "Open design" in step 1 by the project owner: the shop could no longer open such a file, and it was easily taken for "Save label"). On wide screens the bottle is on the left; on phones it is smaller (200 px wide), so the paper choice is on the same screen.

**Paper** (decided by the project owner on 2026-12-04; `src/embed/paper.ts`): matt (preselected) or glossy, no extra charge. The 3D bottle shows it: glossy paper gets a clear varnish that reflects the studio lights (`PAPER_FINISHES` in `src/preview/scene.ts`), on the label and the collar label. "Save label" sends it with the label as the line item property **"Papier: Matt"** or **"Papier: Glänzend"**, in German whatever the shop's language (the owner's decision), only for the personalised variant and only once the label is saved. It is an order setting, not part of the design file.

**Occasions in step 1** (decided by the project owner, 2026-12-20, together with up to 250 templates for each bottle instead of 50): a row of buttons, "Alle" (All) first and chosen, then only the occasions this bottle's templates have, in a fixed order (New Year, Christmas, Easter, Mother's Day, Father's Day, weddings, more). One click shows only those templates; "Empty label" always stays. With a single occasion there is no row. "All" keeps the shop owner's order, so the season's templates can be moved to the front. The choice is kept while the popup is open. Where an occasion comes from: docs/specs/templates-and-graphics.md, "Occasions". A template's picture is drawn only once it comes into view (`src/templates/useSeen.ts`), so 250 of them open as fast as a few. Nothing is sent or stored. Tests: `e2e/embed.spec.ts`, `src/embed/config.test.ts`.

A step bar at the top ("1 Vorlage wählen · 2 Design bearbeiten · 3 Fertigstellen") opens every step already reached; "Zurück" and "Weiter" are at the bottom, in a bar that **stays at the bottom of the popup** while the step scrolls (decided by the project owner, 2026-12-16, after a look at the popup on phones: there they were behind the label and a tall bottle, about 1,500 px down). The popup has three parts: its title bar, the step, which scrolls on its own, and the step buttons. Nothing lies over the content, so no field is ever covered (WCAG 2.4.11 and 2.5.8; before, the title bar floated over the content and the popup measured its height). **On phones**, the bottle preview comes right after the label in step 2, before "Licences" (`e2e/embed.spec.ts`, "on a phone, the shopper").

**Editing on a phone** (planned with the project owner, 2026-12-16, after the look at the popup on phones: the toolbar covered the lower half of the label, and "Graphics", "Photo" and "Position" opened below it, out of sight). In the popup, below 900 px, the popup has a fourth part between the step and its buttons (`.steps-dock`, `PopupSteps.tsx`; the editor's `dock`):

- the selected element's **toolbar**, in **one row** that scrolls sideways (its small pop-ups open above it, whole);
- above it, the open block (**"Graphics", "Photo" or "Position"**) as a **sheet** of at most 40 % of the screen's height, which scrolls on its own and has its cross.

The label stays in view above them, and nothing lies over it: on a 390 × 844 phone the whole label is in view with a text selected, and a graphic added from the sheet (in the label's middle) can be seen. Where the sheet hides the label's middle (on smaller phones such as a 375 × 667 iPhone SE, or when a category fills the sheet with two rows of graphics), the step scrolls it into view when a graphic is added (2026-12-17); the sheet stays open for the next one. From 900 px (the wide popup) and in the standalone app, the toolbar floats over the label and the blocks open next to it, as before. **The top is smaller on phones** (up to 560 px): the step's heading is there only for screen readers (the current step's pill names it; the heading still takes the focus when the step changes), and the space between the step pills, the editor's toolbar, "Layers" and the label is 8 px instead of 16 px. The label now starts about 235 px down instead of 300 px. Assumptions: the sheet's height (40 % of the screen); the tools stay below the step also while the shopper scrolls it; the toolbar row is one row also where its tools do not fit, so a cut-off tool at the right edge shows that it scrolls. Tests: `e2e/embed.spec.ts`, "on a phone, the shopper". Each step starts with the focus on its title (keyboards, screen readers). Closing the popup keeps the label and the step; once the label is saved, "Edit label" opens it at step 2.
