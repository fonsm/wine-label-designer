# Quality, languages and policies

Rules for the whole app: languages, accessibility, size and first load, tests, dependencies and runtime.

## Assumptions

These were decided without confirmed requirements and can be changed:

- **First load** (`BUNDLE_BUDGETS` in `scripts/policy.mjs`): the JavaScript loaded before the editor works stays under 250 kB compressed (raised from 240 kB by the project owner on 2026-12-04, for now; a three-step wizard is planned that spreads the loading). To keep it there, the admin page's texts are added only by the admin page (`addMessages` in `src/i18n`), and the graphics gallery, the print download, the label size panel, the photo upload (since 2026-12-16, when it moved into the "Photo" block), the design file controls and "Licences" are loaded when shown (right after the editor). It is now about 240 kB.
- **Node.js 24** is the supported runtime.
- **UI language**: a **DE | EN** switch in the header. The first visit follows the browser language (German for any `de` locale, otherwise English). The choice is remembered in this browser's `localStorage` under `wine-label.language` (value `de` or `en`, nothing else; decided by the project owner). No cookie is set and nothing is sent anywhere. If storage is blocked, the switch still works until the page is reloaded. Switching keeps the design and its undo history. The page language (`<html lang>`) and the tab title follow the switch.
- **Translations are checked**: `src/i18n/coverage.test.ts` scans the code; every key used must exist in German and English, and components must not contain visible text, `aria-label`, `alt`, `title` or `placeholder` text directly. Template sample texts (label content) are not UI text and stay as written.
- **German texts use the formal "Sie".**
- **Accessibility** (target: WCAG 2.2 AA):
  - `e2e/a11y.spec.ts` runs axe-core (WCAG 2.2 A/AA rules) in German and English, on a desktop and a 320 px phone, in the main states of the app.
  - **Reviewed exception** (decided by the project owner): the language buttons show "DE"/"EN" but are named "Deutsch (DE)"/"English (EN)". axe's "label in name" rule (WCAG 2.5.3) wants the name to start with the visible text; it is skipped for the language switch only.
  - Contrast of the colour tokens is unit-tested (`src/contrast.test.ts`): text at least 4.5:1, form field borders and the focus ring at least 3:1.
  - Keyboard: everything is reachable with Tab, in the order of the page, with a 3 px focus ring (`e2e/keyboard.spec.ts`, 320 px phone, both languages). The label canvas has its own keyboard commands (see Editor). The 3D bottle is turned by dragging only; the label and the bottle choice are fully usable without it.
  - The full flow (template, text, bottle, photo, PDF, calibration page) is tested on a 320 × 568 phone in both languages without sideways scrolling (`e2e/flow.spec.ts`).
  - Not automated: screen reader testing by hand (for example VoiceOver, NVDA) and the content of the label canvas, which is a drawing (the layer list and the properties form describe and edit every element).
- **Size and first load** (`scripts/check-bundle-size.mjs`, `e2e/first-load.spec.ts`): the build fails if the first-load JavaScript is over 250 kB gzipped (now about 240 kB), the CSS over 10 kB, a lazily loaded file (3D preview, PDF export) over 200 kB gzipped, an image over 30 kB or a font over 1 MB, or if a font is part of the first load. On "slow 4G" (150 ms, 1.6 Mbit/s) with a 4× slower CPU, the editor must be usable within 5 s (measured 2.5 s) and the first load must stay under 500 kB (measured 395 kB). Vite's general warning about files over 500 kB (before compression) is expected for Konva and Three.js.
- **Console errors**: every Playwright test fails if the page logs a console error or throws (`e2e/fixtures.ts`). A test may allow an error it causes on purpose, with the reason next to it.
- **Playwright runs Chromium only.** Safari and Firefox are covered by the manual tests (MANUAL-TEST.md, Part C).
- **The dependency audit fails on moderate or higher** findings, for both production and dev dependencies.
- **License policy:** dependencies must use a permissive license (MIT, ISC, BSD, Apache-2.0, 0BSD, BlueOak, CC0, CC-BY-4.0, Unlicense, Zlib, Python-2.0). An unknown or missing license fails the scan, and so does any copyleft license (GPL, LGPL, AGPL, MPL, EPL and others). There are two reviewed exceptions, both MPL-2.0, used unmodified and never shipped in `dist/`: `lightningcss`, a required build-time dependency of Vite, and `axe-core` with `@axe-core/playwright`, the accessibility checks in the Playwright tests (approved by the project owner; `axe-core` is pinned to 4.14.0 through `overrides` in package.json). Exceptions are kept in `scripts/policy.mjs`.
