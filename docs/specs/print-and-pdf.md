# Print geometry and PDF

Label size, resolution, bleed and margins, and the print PDF.

## Assumptions

These were decided without confirmed requirements and can be changed:

- **Label geometry:** 90 × 120 mm (default size), 300 DPI, 3 mm bleed, 3 mm safe margin.
  The values live in one module, `src/print/geometry.ts`.
- **Full-cover label** (planned, [full-cover-label.md](full-cover-label.md); the same module): overlap 3 to 20 mm, panel at least 100 mm wide, legal box 14 mm from the panel's left edge, 22 mm from its right edge and 5 mm from its top and bottom, and always at least 3 mm clear of the overlap.
- **Label size setting** (decided by the project owner): the editor offers the presets from `LABEL_SIZE_PRESETS` (for now only 90 × 120 mm) and a custom size. Custom sizes are limited to **30–300 mm** per side; design files with a size outside this range are refused. When the size changes, elements keep their size and their position relative to the label centre, and may stick out of a smaller label. Typing a size is one undo step. The low-resolution warning for uploads uses the current label size.
- **PDF export** (`src/export`, all lengths in `src/print/geometry.ts`):
  - **True size**: everything is placed in millimetres converted to PDF points (1 pt = 1/72 inch); unit tests check page and element sizes within 0.01 mm.
  - **Layouts** (decided by the project owner, the user chooses before downloading): **For my printer** (default): the label centred on A4 portrait with crop marks; A4 landscape if the label only fits that way; a larger page if it fits neither (needs a print shop or larger paper). **For a print shop**: the page is exactly the label, plus bleed if turned on.
  - **Bleed**: 3 mm on every side, on by default, can be turned off. Elements are cut at the bleed edge (or at the trim without bleed).
  - **Crop marks** (printer layout only): 5 mm long, 0.25 mm thick, starting 2 mm outside the bleed (or the trim), on the trim lines.
  - **Text** (decided by the project owner): each text box is placed as a 600 DPI picture with a transparent background, drawn by the same code as the editor, so the line breaks are identical. This needs fonts with the same proportions at every pixel size (`src/fonts/fonts.test.ts`); Inter had not until 2026-12-20. A text with effects (an outline, a shadow, a 3D block; schema version 11) gets a picture larger than its box by the room its effects need, so none is cut off (`src/export/plan.ts`, `reach`). Text in the PDF cannot be selected or searched. No extra package is needed.
  - **Images**: placed at their exact size and crop (cover/contain/stretch as in the editor). Images with more than 300 DPI at their printed size are resampled to 300 DPI (JPEG photos stay JPEG, quality 0.92); smaller images are never enlarged and keep their pixels. If one ends up below 300 DPI, the export says so. An image used whole at its own size goes in unchanged.
  - **Shapes** (rectangles, ellipses, lines) are vector drawings.
  - **Colours**: RGB (sRGB), as pdf-lib cannot write CMYK. Print shops that need CMYK or PDF/X convert themselves.
  - **Calibration page**: A4 (decided by the project owner), with a 50 × 50 mm square, a 150 mm ruler with a tick every millimetre, and the instructions. Its text uses the PDF standard font Helvetica, which is not embedded (the PDF viewer provides it), so no font file or licence is added.
  - **Instructions** "Print at 100%, no scaling" are shown next to the download buttons, which refer to them for screen readers.
  - **Full cover** (not used in the app yet, [full-cover-label.md](full-cover-label.md)): one page with the fixed panel as a 600 DPI picture on the left and the design right of it, cut off at the panel.
  - **Metadata**: title and the app name only; no author or other personal data.
  - pdf-lib (about 430 kB, 180 kB gzipped) is loaded on the first download only. pdf-lib has had no release since 2022 (version 1.17.1); it is stable and widely used.
  - File names: `wine-label.pdf` and `wine-label-calibration-page.pdf`.
