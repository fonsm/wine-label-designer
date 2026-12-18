# Wine Label Designer

A free, browser-based wine label designer (MVP) by Fonsultancy, with a German and English UI.

Everything runs in your browser. There is no backend, no account, no analytics and no cookies. Your photos, text and designs never leave your device (see [PRIVACY-NOTES.md](PRIVACY-NOTES.md)).

**Where it runs:** the designer is used in a Shopify shop, embedded on the product page (see [docs/specs/shop.md](docs/specs/shop.md)). The standalone app (`npm run dev`, `dist/`) is the workshop for development, the browser tests and, later, designing label templates; it is not deployed for shoppers (decided by the project owner on 2026-12-03).

- Project rules and fixed decisions: [AGENTS.md](AGENTS.md)
- How each area works, the owner's decisions and the assumptions still to confirm: [docs/specs/](docs/specs/README.md)
- Known gaps and things not done yet: [docs/open-issues.md](docs/open-issues.md)
- Fonts, assets and shipped libraries: [LICENSES.md](LICENSES.md)
- What data is processed: [PRIVACY-NOTES.md](PRIVACY-NOTES.md)
- Tests on real printers, bottles and devices: [MANUAL-TEST.md](MANUAL-TEST.md)

## What it does

1. **Design a label** on a canvas at true size (default 90 × 120 mm, with 3 mm bleed and safe margin): text with 14 bundled fonts (serif, sans-serif, script), letter spacing and curved text, graphics from the built-in library (frames, ornaments, emblems, emoji), photos (PNG, JPEG, WebP; metadata removed), and shapes from the templates. Drag, resize, rotate, snap, layers, undo/redo; mouse, touch and keyboard.
2. **Start from a template** (Classic, Elegant, Modern, or empty) and **pick a bottle** (Bordeaux, Champagne, Schlegel).
3. **Add a collar label** (optional, off by default): a band around the neck with one short text on a background colour. Switched on, it starts with the label's first text and background colour, in the label's font; text and colour can be changed. See [docs/specs/collar-label.md](docs/specs/collar-label.md).
4. **See it on the bottle** in a live 3D preview, or a flat preview if 3D is not available.
5. **Save and open designs** as `.json` files on your device.
6. **Print**: a PDF at true size, for your own printer (A4 with crop marks) or for a print shop (label size with bleed), with the collar label on page 2 if it is switched on, plus a calibration page to check the printer's scale.
7. **German or English**, following the browser language, with a switch.

## Requirements

- Node.js 24 (see `.nvmrc`)
- npm

## Run

```sh
npm ci          # install exact dependencies from package-lock.json
npm run dev     # start the dev server at http://localhost:5173
```

## Test

```sh
npm run lint        # ESLint + Prettier check
npm run format      # apply Prettier formatting
npm run typecheck   # TypeScript strict type check
npm test            # unit tests (Vitest)
npm run test:watch  # unit tests in watch mode

npx playwright install chromium   # once, to download the test browser
npm run test:e2e                  # end-to-end tests (Playwright, against the production build)
npm run test:e2e:chrome           # the same in installed Google Chrome (macOS 13, see below)

npm run audit       # npm audit, fails on moderate or higher
npm run licenses    # fails on unknown or copyleft dependency licenses

npm run thumbnails  # render the template thumbnails again after changing a template
```

**Two test runs at the same time** (for example in two worktrees) share port 4173: the second stops with "already used", or tests fail with `ERR_CONNECTION_REFUSED` in the middle of a run. Wait for the other run, or use another port for yours: change 4173 in `playwright.config.ts` and `e2e/privacy.spec.ts`, and do not commit that change.

## Build

```sh
npm run build     # type check, build to dist/, check dist/ holds static files only, check file sizes
npm run preview   # serve dist/ locally at http://localhost:4173
```

`dist/` can be hosted on any static web server. No server-side code is needed.

`npm run build` also builds the **embedded version** into `dist-embed/` (see the next section). `npm run build:embed` builds only that.

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs on every push to `main` and on every pull request. It runs lint, the type check, unit tests, the dependency audit, the license scan and the build with the static-output check. The Playwright tests run on pull requests only, in three parts on three machines at the same time (`--shard`), about a third of the waiting time on GitHub's small machines for private repositories; after a merge, `main` does not run the same browser tests again, to save the repository's minutes (both decided by the project owner on 2026-12-07). A failed part uploads its report as `playwright-report-1` to `-3`. A pull request that changes **only documentation** (Markdown files at the top of the repository and everything under `docs/`) skips the Playwright parts: they show as skipped, and the first job still runs, so Prettier checks the Markdown and the unit tests read `LICENSES.md` (decided by the project owner on 2026-12-10; the rule and its tests: `scripts/browser-tests.mjs`). One file outside them runs everything.

## Project structure

```text
src/
  app/        header and language switch
  editor/     label editor: canvas (Konva), panels, state with undo/redo
  embed/      the embedded version for a shop page: settings from the page, shadow root, fonts,
              the label block and popup, the bridge to the theme's product form
  export/     PDF export (pdf-lib): layout plan, writer, calibration page
  fonts/      bundled fonts (files in src/assets/fonts/)
  i18n/       i18next setup, language detection and storage, translation checks
  model/      design data model (Zod schema), save/open, migrations
  preview/    3D bottle preview (Three.js, loaded lazily) and flat fallback
  print/      print geometry: label size, DPI, bleed, margins, PDF units
  render/     drawing a label without editor overlays (shared by preview, export, thumbnails)
  templates/  template and bottle data files, loader, gallery, thumbnails
  upload/     image upload: type check by content, limits, metadata removal
e2e/          Playwright tests (e2e/shop/: a fake shop page for the embedded version)
scripts/      licence, static-output and bundle-size checks; thumbnail rendering
docs/specs/   how each area works: decisions, behaviour, assumptions (one file per area)
docs/shopify/ the Flow workflows' Liquid code, for the shop's setup
docs/history/ finished test plans and their findings
```

## Success criteria and how they are checked

Built from the fixed decisions in AGENTS.md and the "Done when" of each feature prompt. "CI" means the check runs in GitHub Actions on every pull request. Manual checks are in MANUAL-TEST.md.

| #   | Criterion                                                                                         | Automated check                                                                                                                                                    | Manual check                                                                                         |
| --- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| 1   | Fully client-side; the build is static files only                                                 | `scripts/check-static-output.mjs` (in `npm run build`, CI)                                                                                                         | —                                                                                                    |
| 2   | No analytics, tracking or cookies                                                                 | `e2e/privacy.spec.ts` (cookies, storage, service workers, requests)                                                                                                | —                                                                                                    |
| 3   | No user data leaves the browser; no third-party requests                                          | `e2e/privacy.spec.ts` (full flow; fails on another origin or user data in any request); origin checks in the `upload`, `design-file`, `preview` and `export` specs | Part C step 2 (real network)                                                                         |
| 4   | Only the listed stack; dependency licences permissive                                             | `npm run licenses`, `npm run audit` (CI); reviewed exceptions in `scripts/policy.mjs`                                                                              | Review of `package.json` in each pull request                                                        |
| 5   | Images: PNG, JPEG, WebP only, checked by content; SVG blocked                                     | `src/upload/*.test.ts`, `e2e/upload.spec.ts`                                                                                                                       | Part C steps 8–9                                                                                     |
| 6   | Print geometry as named constants in one module                                                   | `src/print/geometry.test.ts`; lengths in the PDF from that module                                                                                                  | Code review                                                                                          |
| 7   | Open-licensed fonts and assets, each in LICENSES.md                                               | `src/templates/templates.test.ts` (templates use bundled fonts and library graphics only; every picture listed in LICENSES.md); thumbnail tests                    | Review of LICENSES.md (every file in `src/assets`, `src/templates/data`, `src/templates/thumbnails`) |
| 8   | Every UI string in German and English; no hard-coded text                                         | `src/i18n/coverage.test.ts`, `messages.test.ts` per area                                                                                                           | Part C steps 1, 3                                                                                    |
| 9   | Tests first; no weakened tests; small commits; lint and strict types                              | ESLint, Prettier, `tsc` (CI)                                                                                                                                       | Pull request review                                                                                  |
| 10  | CI passes on a clean clone                                                                        | GitHub Actions (`npm ci`, all checks)                                                                                                                              | —                                                                                                    |
| 11  | Upload: size and pixel limits, decode check, EXIF removed, typed errors in DE/EN                  | `src/upload/*.test.ts`, `e2e/upload.spec.ts`                                                                                                                       | Part C step 8 (camera photo upright, HEIC)                                                           |
| 12  | Design files: schema version, migration, save and open                                            | `src/model/*.test.ts`, `e2e/design-file.spec.ts`, `e2e/privacy.spec.ts` (round trip)                                                                               | Part C step 12                                                                                       |
| 13  | Editor works on desktop and phone (drag, resize, rotate, layers, snapping, undo, keyboard, touch) | `src/editor/*.test.ts`, `e2e/editor.spec.ts`, `e2e/keyboard.spec.ts`                                                                                               | Part C steps 4–6, 15                                                                                 |
| 14  | Edits appear on the 3D bottle within about 300 ms; orbit by dragging                              | `e2e/preview.spec.ts` (median of 3 edits, 4× slower CPU; on GitHub's smaller machine at most 600 ms), `src/preview/*.test.ts`                                      | Part C steps 6–7 (mid-range phone)                                                                   |
| 15  | 2D fallback when WebGL is off or too slow; resources disposed                                     | `e2e/preview-fallback.spec.ts`, `src/preview/scene.test.ts`, `performance.test.ts`                                                                                 | Part C step 16                                                                                       |
| 16  | PDF at true size; images at the right DPI; instructions before download                           | `src/export/*.test.ts` (sizes within 0.01 mm), `e2e/export.spec.ts`                                                                                                | Part A, sections 4–6 on 3 printers                                                                   |
| 17  | Calibration page: known square and ruler                                                          | `src/export/pdf.test.ts`                                                                                                                                           | Part A, sections 1–3                                                                                 |
| 18  | Templates and bottles: validated data files, at least 3 each; picking updates editor and preview  | `src/templates/*.test.ts`, `e2e/gallery.spec.ts`                                                                                                                   | Part B (real bottle)                                                                                 |
| 19  | Keyboard access, focus order, visible focus, labels, contrast; small phone                        | `e2e/a11y.spec.ts` (axe, WCAG 2.2 AA), `e2e/keyboard.spec.ts`, `src/contrast.test.ts`, `e2e/flow.spec.ts` (320 px)                                                 | Part C step 15, Part D (screen reader)                                                               |
| 20  | Full flow works in both languages                                                                 | `e2e/flow.spec.ts`, `e2e/language.spec.ts`                                                                                                                         | Part C                                                                                               |
| 21  | No console errors                                                                                 | `e2e/fixtures.ts`: every Playwright test fails on a console error                                                                                                  | —                                                                                                    |
| 22  | Bundle size and first load                                                                        | `scripts/check-bundle-size.mjs` (in the build, CI), `e2e/first-load.spec.ts`                                                                                       | Part C step 2                                                                                        |
| 23  | Prints and looks right on real hardware                                                           | —                                                                                                                                                                  | MANUAL-TEST.md Parts A–D                                                                             |

## Third-party notices

The licences of the shipped libraries (MIT, 0BSD) and fonts (SIL OFL) ask for their notices to go with every copy. Each build (workshop, shop, admin page) puts them together from what it actually ships: the Vite plugin in `scripts/notices.mjs` reads the licence file of every bundled package and the fonts' `OFL-*.txt`, and **Licences** at the end of the side panel shows them (loaded only when opened, about 4 kB compressed). A package without a licence file is listed with the licence its `package.json` names. The graphics library's licensed sources (Lucide icons, ISC; Twemoji, CC BY 4.0, with its credit) are listed too, from `src/graphics/licenses/`.
