# Design files and image uploads

Saving and opening designs, and the checks on uploaded photos.

## Assumptions

These were decided without confirmed requirements and can be changed:

- **Design files** (`src/model`, now schema version 9; see the collar label, letter spacing, curved text, the graphics library and the design ID). The first three points were decided by the project owner:
  - All lengths are **millimetres**.
  - `x`/`y` is the **top-left corner of the unrotated element box**, measured from the label's trim corner (bleed lies at negative values). `rotation` is in degrees, clockwise, **around the box centre**, in the range 0 to under 360.
  - Images are stored **once in an `assets` list** as PNG or JPEG data URLs, and image elements refer to them by id. The data URL content must match its declared type (magic bytes).
  - Every file starts with `"format": "fonsultancy-wine-label"` and `"schemaVersion"`. Files saved under the former name `dl-school-wine-label` (before the maker's name changed to Fonsultancy, the owner's decision of 2026-12-05) still open, as do shop templates saved under it. Files from a newer version are refused. Older versions are upgraded step by step by `src/model/migrate.ts`.
  - Unknown fields are refused, so changing the format always needs a new schema version.
  - Elements are stored back to front (later elements are drawn on top).
  - Maximum design file size: **50 MB**. Further limits: 500 elements, 100 images, 5000 characters per text, coordinates within ±1000 mm.
  - New designs use the template id `blank` and the bottle id `bordeaux-750`, the standard bottle (since 2026-12-07 the real Bordeaux from Saverglass's drawing).
  - The saved file is called `wine-label-design.json`.
  - **Opening** (decided by the project owner, 2026-12-16): the app's own **"Open design" / "Entwurf öffnen"** button opens the device's file chooser; the browser's file field is hidden, as it shows its own text in the browser's language ("Choose file / No file chosen"). In the shop it is in the popup's step 1. **Saving** is named "Save design on your device" / "Entwurf auf Ihrem Gerät speichern" (assumption: in the shop's last step it is next to "Save label").
  - **The design ID** (schema version 9; the owner's decision of 2026-12-08): `designId`, a random UUID, one ID per design (`src/model/designId.ts`). A design gets it when it is started in the shop popup (a template or the empty label) and keeps it while it is edited, saved again or opened again from a file (for a reorder); starting over with a template gives a new ID, and a template never passes on an ID of its own. It is optional: templates and older files have none, and an older file gets one when the popup opens it. It goes with the order as `_Design ID` (see "Orders: the personalised label"). Version 8 files open unchanged.
- **Image upload** (`src/upload`, limits in `src/upload/limits.ts`):
  - **Where** (decided by the project owner, 2026-12-16): in the **"Photo" block**, which the editor's **"Photo" button** (third, after "Add text" and "Graphics") opens in the left column below the layers (on phones below the label), like "Graphics" and "Position", one block at a time. It stays open after a photo is added, with its status and preview. The browser's own file field is hidden: it shows its text in the browser's language ("Choose file / No file chosen"), not the page's. A button of the app's own, **"Choose a photo" / "Foto auswählen"**, opens it (also for the seal's photo in the shop).
  - Maximum file size: **10 MB**.
  - Maximum image size: **8000 px per side and 40 megapixels**. Larger images are refused before decoding.
  - **Low-resolution warning** below the full label with bleed at 300 DPI (currently 1134 × 1489 px). The image is still accepted.
  - The file type is detected from the content (magic bytes). If the file extension or the browser-reported type contradicts the content (for example a JPEG named `.png`, or a file without an extension), the file is refused with `TYPE_MISMATCH`. An empty browser-reported type is accepted.
  - The error code list from the requirements was extended by **`DIMENSIONS_TOO_LARGE`** for the maximum pixel size.
  - EXIF, GPS and all other metadata are removed by decoding and re-encoding the image on a canvas. The EXIF orientation is applied first, so photos stay upright. **JPEG stays JPEG** (quality 0.95). **PNG and WebP become PNG**, because pdf-lib can only embed PNG and JPEG.
  - Requires `OffscreenCanvas` and `createImageBitmap` (all current browsers; Safari 16.4 or later).
