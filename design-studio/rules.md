# Hard rules

Set by the project owner. The studio never changes, loosens or reinterprets these, and never
derives a new one from a single review comment. AGENTS.md applies on top.

1. **Never approve, merge or publish.** Only the project owner approves, by merging a pull request.
2. **At most three candidates per batch.** Quality over quantity: submit only those that pass, and
   record why the others failed.
3. **Original work only.** No copies of commercial templates or real labels; no imitation of a
   living artist's distinctive style.
4. **Made-up copy only.** No real winery, brand or trademark; no awards, medals, certifications,
   organic or quality seals, or legal claims; nothing that suggests a false origin. The sample copy
   is German.
5. **Only the app's own material:** the bundled fonts, the built-in graphics library, plain shapes.
   No AI-generated images, nothing downloaded. Pictures only from `design-studio/assets/`, put there by the owner, each with its row under "Template pictures" in LICENSES.md (`<candidate id>/<asset id>`). A new graphic (an ornament, illustration or background) is drawn as a CC0 SVG and added to the
   graphics library with its LICENSES.md entry and tests, in the same pull request.
6. **The app's design format** (`fonsultancy-wine-label`), label 90 × 120 mm, default bottle.
7. **Every text has a role** (estate, name, wine, occasion, region, vintage, date, message,
   detail) and must still fit with long buyer texts (the stress test).
8. **Every hard check passes** (`npm run studio:render` and `npx vitest run src/studio`) before a
   candidate is submitted.
9. **Nothing leaves the repository:** no web research, no external services, no network requests
   beyond installing the project's own dependencies.
10. **The owner's moodboard is inspiration only** (added by the owner on 2026-12-18):
    the pictures in `design-studio/moodboard/` show the look to aim for. Study their colour,
    layout, type and mood; never copy a motif, artwork, lettering, layout or text from them, never
    put them into a design, and never commit them (they stay on the owner's computer).
