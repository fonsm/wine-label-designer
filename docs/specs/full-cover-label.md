# Full-cover label

A second kind of personalised label that wraps all the way around the bottle's body: a **fixed
panel** at the back with the wine's mandatory details, drawn by the app from the product's data,
and the shopper's **design area** at the front. Not offered to shoppers yet: this file is the plan,
written from the project owner's decisions in the chat of 2026-12-19. Each build step below updates
it; steps 1 to 7 are built.

![Schlegel full-cover label, flat, with dummy data](full-cover-label/schlegel.png)

Mock-ups at true size (1 mm ≈ 3.78 px), with dummy data:
[Schlegel](full-cover-label/schlegel.png), [Bordeaux](full-cover-label/bordeaux.png),
[Champagne](full-cover-label/champagne.png).

## Decisions

All by the project owner on 2026-12-19.

1. **Two parts, one label.** The flat label is `[fixed panel | design area]`: the panel is always
   on the **left** of the flat label and at the **back** on the bottle. The shopper designs only
   the design area; the editor's canvas is the design area's size, never the whole label.
2. **The app draws the panel from the product's data** (not a file uploaded per wine). The data
   are product metafields in the namespace `wine_info` (below). For now the shop is filled with
   **dummy values**; the real ones follow later.
3. **Missing data:** if any mandatory field of a product is empty or invalid, the full cover is
   not offered for that product, and the browser console says which field is missing (like the
   bottle checks in `src/embed/config.ts`). A full cover can never be ordered with a half-empty
   panel.
4. **Ingredients and the full nutrition declaration are printed on the panel.** No QR code or
   e-label page for now, no EAN barcode, no organic logo.
5. **No lot number on the panel** for now (see "Open questions").
6. **Text on the panel runs horizontally.** Only the spine (the wine's name in large type) is
   vertical, as decoration.
7. **Customisable by the shopper: the panel colour only.** The spine always shows the product's
   `wine_info.spine_text` (a shopper's free text there could look like an official designation,
   for example a protected name). The legal box stays white with dark text.
8. **Price:** the full cover is a **third value** of the product's label option (next to "Original
   label" and "Personalised label"), with its own price. Choosing it opens the designer in full-cover
   mode; the shopper cannot get a full cover at the normal label's price.
9. **Design file:** a design records its kind, `labelKind: "label" | "fullCover"`, and for a full
   cover `fullCover: { panelColor }`. **The panel itself is never stored**: it is drawn from the
   product's current metafields every time a PDF or preview is made, so a reorder always gets the
   current details. Files without `labelKind` (all files saved so far) are `"label"`.
10. **A design opens only as its kind.** A full-cover design (from "My label designs", "Open
    design" or a template) opens only on a product that offers the full cover; otherwise the
    shopper sees a message, never a label without its panel.
11. **The collar label is offered with the full cover too**, unchanged.
12. **Templates:** the existing metaobject **Label template**, listed in a new Bottle field
    `full_cover_templates`. A full-cover template's design file has `labelKind: "fullCover"` and
    sets the default panel colour. The admin page gets a third section per bottle, "Full-cover
    templates".
13. **Language of the panel:** the panel's details are written in the product's metafields; the
    fixed words the app adds ("Zutaten", "Nährwerte je 100 ml", "Brennwert", "Abgefüllt von" …)
    follow a **label language** setting of the block, not the shopper's UI language. German (`de`)
    is the only label language for now and the default. (Mandatory details must be in a language
    buyers in the country of sale understand.)
14. **3D preview:** shows the real panel at the back of the bottle; the shopper can turn the
    bottle.

## Sizes

From the app's bottle models (`src/templates/data/bottles/`), **before the owner's print tests**:
all three are assumptions until a test print on real bottles confirms them.

- **Width** = the body's circumference + **10 mm overlap** (glass diameter tolerance about ±1 mm,
  ±3 mm around; the original label underneath adds about 1 mm; the overlap keeps at least 6 mm).
- **Height** stays on the straight body (the bottle's `labelZone`).
- **Design area** ≈ half the circumference (what is seen from the front); the rest is the panel,
  including the overlap strip at its left edge, which stays empty: the label's right end covers it.

| Bottle    | Body diameter | Circumference | Straight body            | Full cover (W × H) | Panel (incl. overlap) | Design area  | Print file with 3 mm bleed |
| --------- | ------------- | ------------- | ------------------------ | ------------------ | --------------------- | ------------ | -------------------------- |
| Bordeaux  | 75.6 mm       | 237.5 mm      | 185 mm (10 to 195)       | 248 × 130 mm       | 128 mm                | 120 × 130 mm | 254 × 136 mm               |
| Schlegel  | 75.5 mm       | 237.2 mm      | 114.7 mm (14.5 to 129.2) | 247 × 110 mm       | 127 mm                | 120 × 110 mm | 253 × 116 mm               |
| Champagne | 88.4 mm       | 277.7 mm      | 102 mm (12 to 114)       | 288 × 100 mm       | 148 mm                | 140 × 100 mm | 294 × 106 mm               |

The Bordeaux could go up to 185 mm high; 130 mm covers a normal front or back label underneath
and is easier to put on straight by hand. The order PDF is the print-shop layout (label size with
bleed, `ORDER_PDF_OPTIONS` in `src/embed/SaveLabelPanel.tsx`), so A4 does not apply to orders;
whether the printer takes 294 mm (Champagne) is part of the print tests.

## Shop data

### Bottle (new fields, all optional)

| Field                  | Key                         | Type                                                    |
| ---------------------- | --------------------------- | ------------------------------------------------------- |
| Full cover width       | `full_cover_width_mm`       | Decimal: the whole label's width in mm                  |
| Full cover height      | `full_cover_height_mm`      | Decimal: its height in mm                               |
| Full cover panel width | `full_cover_panel_width_mm` | Decimal: the fixed panel's width, including the overlap |
| Full-cover templates   | `full_cover_templates`      | List of metaobjects (**Label template**)                |

The app works out the rest from the bottle's shape: the design area (width − panel), the overlap
(width − circumference). **Checks** (the full cover is not offered if one fails, with a console
warning): all three sizes set and within 30 to 300 mm; overlap between 3 and 20 mm; height at most
the straight body; panel at least wide enough for the legal box (assumption: 100 mm); design area
at least 30 mm. With all three fields empty there is no warning: the bottle simply has no full cover.

Built in step 1: `fullCoverGeometry` in `src/print/geometry.ts` (`src/print/fullCover.test.ts`), read
from the block's `data-full-cover-width`, `data-full-cover-height` and `data-full-cover-panel-width`
by `src/embed/config.ts` (`src/embed/config.test.ts`).

### Product metafields `wine_info.*`

| Key                  | Type             | Required       | Example (dummy)                                                       |
| -------------------- | ---------------- | -------------- | --------------------------------------------------------------------- |
| `producer`           | Single line text | no             | Weingut Muster                                                        |
| `wine_name`          | Single line text | yes            | Riesling Kabinett 2025                                                |
| `spine_text`         | Single line text | yes            | RIESLING                                                              |
| `category`           | Single line text | yes            | Qualitätswein                                                         |
| `pdo_pgi`            | Single line text | no             | Mosel · geschützte Ursprungsbezeichnung                               |
| `origin`             | Single line text | yes            | Wein aus Deutschland                                                  |
| `alcohol`            | Decimal          | yes            | 12.5 (printed "12,5 % vol")                                           |
| `volume_ml`          | Integer          | yes            | 750 (printed "750 ml")                                                |
| `allergens`          | Single line text | yes            | Enthält Sulfite                                                       |
| `ingredients`        | Multi-line text  | yes            | Trauben, Saccharose, Konservierungsstoff: Sulfite, …                  |
| `nutrition`          | Multi-line text  | yes            | seven rows, see below                                                 |
| `bottler`            | Single line text | yes            | Weingut Muster, Moselweinstraße 1, 54470 Bernkastel-Kues, Deutschland |
| `sugar_content`      | Single line text | sparkling wine | brut                                                                  |
| `minimum_durability` | Single line text | de-alcoholised | mindestens haltbar bis 12/2027                                        |

Assumption: each wine and vintage is its own product; the variants are only the label option.
`spine_text` is separate from the product title, which is usually too long for the spine (at most
about 18 characters; the type shrinks to fit the label's height).

**`nutrition`** is copied from the bottle's own label, one row per line, `Name: value`:

```text
Brennwert: 293 kJ / 70 kcal
Fett: 0 g
davon gesättigte Fettsäuren: 0 g
Kohlenhydrate: 2,6 g
davon Zucker: 0,8 g
Eiweiß: 0 g
Salz: 0 g
```

All seven rows are required (energy, fat, saturated fat, carbohydrates, sugars, protein, salt);
a row starting with "davon" is printed indented. The app checks the rows by their names in the
label language and prints the values as written.

Built in step 2: `src/fullCover/wineInfo.ts` (`src/fullCover/wineInfo.test.ts`), read from the
block's `data-wine-info` script by `src/embed/config.ts` (`src/embed/config.test.ts`,
`e2e/embed.spec.ts`). The console names every missing or wrong field at once. The details are only
checked when the bottle has a valid full cover. What counts as wrong (assumptions, 2026-12-20):

- `alcohol`: not a number from 0 to 25, or with more than one decimal (the app never rounds it);
  `volume_ml`: not a whole number above 0.
- `nutrition`: a row that is not `Name: value`, a row twice, or a row the app does not know (for
  example "Ballaststoffe"): nothing is left out silently. The order of the rows, capitals and spare
  spaces do not matter. The values themselves are not checked.
- **Sparkling wine** (needs `sugar_content`): `category` or `pdo_pgi` contains "Schaumwein", "Sekt",
  "Champagne", "Crémant" or "Cava". **De-alcoholised** (needs `minimum_durability`): `category`
  contains "entalkoholisiert", also partly. A wine described in other words is not recognised, for
  example a sparkling Prosecco: the shop owner must fill in the field themselves.
- A label language other than `de`: the full cover is not offered.

### Block settings (theme app extension)

- **Its value for a full-cover label** (default `Full cover label`): the third value of the
  product option for the label.
- **Label language** (default `de`).

The block passes the bottle's full-cover fields, the product's `wine_info` metafields and the
full-cover templates to the designer as further `data-` attributes and JSON scripts, like the
templates today (`wine_label_designer.liquid`).

### Order

Unchanged except for one line item property: `_Label kind` = `fullCover` (or `label`). `Label PDF`
holds the whole full cover (panel and design area, one page; the collar on page 2 as today), so the
Flow workflows stay as they are.

## The panel's layout

Built in step 3: `src/fullCover/panelLayout.ts` works out every position in mm
(`panelLayout.test.ts`), `drawPanel.ts` draws it on a canvas (`drawPanel.test.ts`), and
`labelWords.ts` holds the fixed words per label language. Drawn by the app with dummy data:
[Schlegel](full-cover-label/panel-schlegel.png), [Bordeaux](full-cover-label/panel-bordeaux.png),
[Champagne](full-cover-label/panel-champagne.png).

![The fixed panel of a Schlegel full cover, drawn by the app](full-cover-label/panel-schlegel.png)

Measured from the mock-ups, in mm from the panel's top left corner; `P` is the panel width, `H`
the label height.

- **Background:** the panel colour over the whole panel (bleed included).
- **Overlap strip:** 0 to 10 mm, empty. In the editor a dashed guide marks it; it is not printed.
- **Larger overlaps** (assumption, 2026-12-19): the limits allow an overlap up to 20 mm, but the legal
  box starts at 14 mm, so the label's right end could cover mandatory details. The box therefore
  starts at 14 mm or 3 mm right of the overlap, whichever is more (3 mm: the glass tolerance). At the
  three sizes above it stays at 14 mm.
- **Legal box:** white, corners rounded 2.6 mm, from x = 14 to `P` − 22, y = 5 to `H` − 5;
  padding 3.2 mm top and bottom, 3.7 mm left and right. Content, top to bottom:
  1. `producer` (6.75 pt, semibold, letter spacing 0.14 em, capitals) and `wine_name` (12 pt,
     Outfit extra bold);
  2. `category` · `pdo_pgi`, then `origin` (7.5 pt);
  3. `alcohol` and `volume_ml` (13.5 pt, Outfit extra bold, side by side: same field of vision)
     and `allergens` (8.25 pt, bold);
  4. a 1 px rule;
  5. two columns, 0.8 : 1.2: `ingredients` ("Zutaten:" bold, allergens in bold) and the nutrition
     table ("Nährwerte je 100 ml", rows with 1 px rules, values right-aligned) (7.1 pt);
  6. `sugar_content` and `minimum_durability` when set;
  7. pushed to the bottom after a 1 px rule: "Abgefüllt von:" `bottler` (7.1 pt).
- **Spine:** from x = `P` − 21, 20 mm wide, the full height: `spine_text` in Outfit extra bold,
  turned to read from bottom to top, centred, as large as fits 80 % of the height (at most 16.4 mm
  type). Its colour is chosen by the app: a light or dark tint of the panel colour with a contrast
  of at least 3:1 (large text), checked like `src/contrast.test.ts`.
- **Legibility:** nothing smaller than 6.75 pt (x-height about 1.23 mm in Inter; the legal minimum
  for food is 1.2 mm). If the content does not fit the box, the app does not shrink the type: the
  full cover is not offered and the console says so (the shop owner shortens the text).
- **Long text** wraps; allergens that do not fit next to the volume go on their own line below it. A
  single word too wide for its place is a problem too. With the dummy data, "Konservierungsstoff:"
  needs a panel of at least 102 mm, so a panel near the minimum of 100 mm only fits shorter words.
- **Allergens in the ingredients** (assumption, 2026-12-20; part of the legal review): the app makes
  them bold by a list of words for sulphites, egg and milk (`labelWords.ts`), not by marks in the
  text. "Milchsäure" is not one; an E number alone ("E 220") is not recognised.
- **The spine's tint** (assumption): light on a dark panel, dark on a light one, in the panel's hue.
- **Fonts:** Inter and Outfit, both already bundled. All type is set and measured at 14 px
  and scaled, so the panel is the same on screen and in print whatever the font does at other sizes.
- **Print:** the panel is drawn like the rest of the label: its text as a 600 dpi picture, as the
  project owner decided for all PDF text (docs/open-issues.md, item 5). That is sharp enough for
  6.75 pt. Vector text would need `@pdf-lib/fontkit`, a new dependency: only if a print shop asks
  for it, and only with the owner's approval.

## In the popup

- **Step 1 (templates):** with the full-cover variant chosen, step 1 shows "Empty full cover" and
  the bottle's `full_cover_templates`, each fitted to the design area. With the normal personalised
  variant, it shows the normal templates as today.
- **The canvas** is the design area. Next to it, on its left, the panel is shown locked, to scale,
  with the product's real details: it cannot be selected, moved or edited. Clicking it opens the
  section **"Back of the bottle" / „Rückseite"** in the side panel: the panel colour (swatches taken
  from the design's colours, plus any colour). Default: the template's colour, else the design's
  background colour.
- **3D preview:** the label wraps all 360° (`src/preview/wrap.ts`, built in step 1), with the middle
  of the design area at the front; the bottle can be turned to see the panel. The seam is the design
  area's right edge, over the panel's empty left strip. As the design area is about half the
  circumference, the seam is just past the bottle's right side (about 90° from the front), not in the
  middle of the back: out of sight from the front, seen when the bottle is turned.
  The flat preview shows the whole flat label.
- **Save label:** the PDF is the whole full cover; `_Label kind` is added.

## In the admin page

Per bottle with full-cover sizes, a third section **"Full-cover templates"** with Edit, New template
and Remove from this bottle, like the label and collar templates. The editor shows the design area
with the panel next to it, locked, filled with dummy data (the template is not tied to a product),
and the template's panel colour.

## Build steps

Each step one pull request, tests first (AGENTS.md).

1. **Bottle fields and geometry:** read and check the three Bottle fields (`src/embed/config.ts`);
   the full cover's geometry in `src/print/geometry.ts` (named constants: overlap limits, box
   margins); the 3D wrap all around with the seam out of sight from the front. **Built**; nothing
   uses it in the popup before step 6.
2. **Product data:** read and check the `wine_info` metafields, including the `nutrition` rows;
   the "not offered" rule with its console messages. **Built**; the shop's block sends the data from
   step 8.
3. **Drawing the panel** (`src/fullCover/`): the layout above, shared by the editor, the preview and
   the PDF; the spine's automatic colour. **Built.**
4. **PDF:** the full cover as one page with bleed, the panel at 600 dpi like all PDF text. **Built:**
   `createLabelPdf` (`src/export/exportPdf.ts`) takes the full cover and the panel's colour
   (`src/export/plan.test.ts`, `src/export/pdf.test.ts`). The panel with its bleed is one picture
   (about 250 kB); the design is cut off at the panel, so nothing of it can cover the mandatory
   details. No PDF is made if the panel's text does not fit or the design does not have the design
   area's size. Nothing calls it with a full cover before step 6.
5. **Design file:** schema version 12 with `labelKind` and `fullCover.panelColor`, the migration
   (older files are `"label"`), "opens only as its kind". **Built:** see
   [design-files-and-uploads.md](design-files-and-uploads.md), "The full cover". Until step 6,
   everything that opens a design opens labels only: a full cover is refused with a message (or, in
   "Use this design", not loaded). Since step 7 the admin page's label lists leave full covers
   out.
6. **Popup:** the third variant value, step 1's full-cover templates, the locked panel next to the
   canvas, "Back of the bottle", `_Label kind`. The flat fallback (`src/preview/flat.ts`) still
   expects the label's middle at the front, so it needs its full-cover version here. The popup loads the panel's
   fonts (`panelFontSpecs`), then offers the full cover only if `layoutPanel` has no problem, and
   otherwise logs it. The editor adds the dashed guide of the overlap. **Built:** the block reads
   `data-full-cover-value` and the `data-full-cover-templates` script (`src/embed/blockConfig.ts`,
   `config.ts`); the theme form sends `_Label kind` and attaches a saved label only to a variant of
   its kind (`themeForm.ts`); the popup's full-cover mode (`src/embed/Designer.tsx`,
   `PopupSteps.tsx`) shows `src/fullCover/PanelBeside.tsx` left of the canvas and
   `BackOfBottle.tsx` first in the side panel; the 3D and flat previews draw the whole label
   (`src/fullCover/wholeLabel.ts`, `src/preview/flat.ts`). Tests: `e2e/embed.spec.ts` ("the full
   cover in the popup"), `src/fullCover/design.test.ts`, `src/editor/state.test.ts`
   (`setPanelColor`), `src/preview/flat.test.ts`. Assumptions (2026-12-20, while the owner was
   away):
   - The panel colour's swatches are the design's own colours (texts, shapes, graphics; at most 8);
     the default is the template's colour, else the colour of a shape covering the whole design
     area, else white (the paper).
   - The panel is shown with the canvas's bleed (top, bottom, left), so both line up; between them
     the design area's own left bleed shows, which the PDF cuts off.
   - A label and a full cover each keep their own popup while the page is open, so switching the
     variant loses no work. "Use this design" opens a full cover only on a product that names the
     full-cover value.
   - If the panel's text does not fit (measured in the browser after its fonts are loaded), the
     popup says "The full-cover label is not available for this wine" and the console says why.
   - With the panel beside it, the design area is drawn smaller than a label alone on the same
     screen (both share the label's width). To review on the test store.
7. **Admin page:** "Full-cover templates". **Built:** see [admin.md](admin.md), "Full-cover
   templates". The popup and the admin page share the panel's parts
   (`src/fullCover/useFullCoverParts.tsx`). The owner's decision of 2026-12-21: full-cover
   templates are in the "Templates" gallery too, with a "Kind" filter, which also offers them on
   other bottles (no separate "Add existing" button). Assumptions (2026-12-21): a template's
   preview shows its design area without the panel; the template ranking and the ideas do not
   count full covers yet (that touches the order workflow: a later step).
8. **Shopify app** (`fonsm/wine-label-wizard-shopify`): the block's new settings and data, the
   locale texts (German and English), SETUP.md (definitions, dummy product data).
9. **Later:** the label studio and template ideas make full-cover templates (they need only
   `labelKind` and the design area's size).

## Open questions

- **Lot number:** today's assumption is that the shopper puts the label on, and the panel has no
  lot field. If the full cover goes over the original label, the lot number printed there is
  covered and no longer readable. To settle before going live: where the lot is on the bottles that
  are relabelled (glass, capsule, original label), and who puts the label on. An optional "L" field
  on the panel would allow every answer later without changing the layout.
- **Print tests:** confirm the three sizes and the 10 mm overlap on real bottles, and whether the
  printer takes the Champagne's 294 mm.
- **Real product data and legal review** of the panel's content (dummy data for now), including how
  sparkling and de-alcoholised wines are recognised (see "Product metafields").
- **Where the seam is:** at the bottle's right side (see "3D preview"). In the middle of the back it
  would need part of the panel on each side of the design area. To confirm on the print tests.
- **Sparkling wine's producer:** the panel always says "Abgefüllt von:"; for sparkling wine the law
  asks for the producer ("Hersteller" or "Hergestellt von"). To settle in the legal review.
- **"Print from design file" in the admin page** (found in step 4): it has the design file and the
  bottle, but not the product, so it cannot draw the panel, and the app's access scopes do not
  include products. Since step 5 it refuses a full-cover file with a message, never printing it
  without its panel. The order's own `Label PDF` is complete.
- **Panel minimum width** of 100 mm and the content fitting the box with real ingredient lists.
