---
name: label-batch
description: Make a batch of up to three new wine-label template candidates for the label studio (design-studio/), check and render them, and open one draft pull request per passing candidate. Use when asked to make label candidates or run the label studio batch, and in the daily scheduled task. In shop mode, make the label ideas a shop owner requested in the admin page ("Template ideas") and send them back to the shop for review; use when asked to make the shop's label ideas or work on its template requests.
---

# Label studio: make a batch

Makes up to three original, editable label templates as candidates for the owner's review.
Read first: `design-studio/rules.md` (hard rules), `docs/specs/design-studio.md`, AGENTS.md.

## 1. Start

- Run id: today's date (`YYYY-MM-DD`), or `YYYY-MM-DD-manual` when started by hand.
- **No double runs:** if a branch `claude/labels-<run id>` exists (`git ls-remote --heads origin`),
  stop and say so. Work on a new branch `claude/labels-<run id>` from `main`.
- `npm ci` if `node_modules` is missing.

## 2. Read the context

`design-studio/brief.md` (follow "Next batch" first), `preferences.md`, `feedback.md`, every
`candidates/*/v*/candidate.json` and the built-in templates in `src/templates/data/templates/`.
Look at every picture in `design-studio/moodboard/` (and its `notes.md`), if there are any: the
owner's taste for the look. Inspiration only: never copy from them (rules.md, rule 10).
Look at earlier previews (`preview.png`) so the new ones look different. Open revision requests
(feedback.md, decision "revision", not yet followed by a newer version) come before new designs:
a revision is a new folder `v<n+1>` with `revisionNote`, on the candidate's existing branch.

## 3. Choose up to three concepts

(More only when the owner asks for a number in the chat; then all in one branch and pull request,
and the run record says so.)

In the brief's primary style (contemporary, the look of 2026), and different from each other and
from everything before: composition, type pairing, palette,
ornament and category (the categories with the fewest templates first). For each, write the
title (German and English, at most 40 characters), the category, a one-sentence description and
the rationale: why it works for wine buyers who type their own texts.

## 4. Build each one

- `design-studio/candidates/<id>/v1/design.json` in the app's format: copy the structure of
  `design-studio/candidates/nocturne/v1/design.json`. The id is short and lower case, the
  template's future id (for example `nocturne`), and is also the design's `templateId`.
- Only bundled fonts (`src/fonts/fonts.ts`), library graphics (`src/graphics/library.ts`),
  shapes, and pictures from `design-studio/assets/` that have a LICENSES.md row ("Template
  pictures", `<id>/<asset id>`; keep them small: templates are part of the app's bundle). A new graphic (ornament, illustration or background): a CC0 SVG drawn by you, added to the library exactly as
  docs/specs/templates-and-graphics.md, "Adding a graphic", says (tests, names, LICENSES.md).
- Text editable and separate: one text element per piece of information; decorations separate.
- Leave room for long buyer texts: a text box is as big as the longest likely text
  (`src/studio/stress.ts`), not as the sample. Then place the lines in the box with
  `style.verticalAlign` (`top`, `middle`, `bottom`) so a short text sits where the design wants
  it: usually `middle` for a main name, `bottom` for a text above an ornament, `top` for one below.
  A curved text ignores it.
- **Text effects: the word as the picture.** `style.outline`, `style.shadow` and `style.extrude`
  (a 3D block of the letters, `depthMm` towards `angleDeg`) in mm; see docs/specs/editor.md,
  "Text effects". Use the editor's ready-made looks as shares of the text size
  (`src/editor/textEffectStyles.ts`: soft, sticker, retro, comic, neon). One effect per label, on
  the main word only, in a fat face (Shrikhand, Caprasimo, Bebas Neue) from about 24 pt; neon
  only on a dark ground. The fit check measures the letters only: leave room for the block.
- **Photo spots: the buyer's own photo.** An image with `"assetId": null` and
  `"style": { "fit": "cover", "clip": "arch" }` (`rect`, `rounded`, `ellipse` or `arch`); the
  editor shows "Your photo" there, the print nothing; see docs/specs/editor.md, "Photo spots".
  Make it big (at least half the label's width) and the hero. Faces sit in the upper middle of a
  photo: keep bands and texts off that part.
- **Made for a photo filter:** `"photoFilter"` in candidate.json (`sketch`, `ink`, `udnie`, or
  `original` for the photo as it is). It is a note for the studio's preview and the review, not
  part of the design: the buyer chooses the filter in the editor.
  - **Sketch** (fine lines, keeps faces best: family, babies, couples) and **Ink** (bold, lively
    strokes: pets, parties, posters) are black lines on a **transparent** ground. Put light, bright
    colour behind the spot (a field, a sun, two colours, a blob): it shows through and becomes the
    picture. Never a dark ground (the lines vanish), no busy pattern behind the face.
  - **Udnie** is a dense painting in muted colours: a big spot, calm flat colour around it, one
    warm accent; dark grounds work.
  - Texts never lie over the spot: the lines run through small type. Give them their own band or
    field. The checks do not measure this: look at it, with the long texts too (a spot drawn after
    a text covers it).
  - The label must also work with the untouched photo.
- `candidate.json` next to it (see `src/studio/candidate.ts`): status `pending_review`,
  `placeholderCopy: true`, a role for every text, `createdBy: "label-studio/<model id>"`.

## 5. Check, render, repair

Run `npm run studio:render` (`PW_CHANNEL=chrome` on macOS 13). It writes `preview.png`,
`preview-stress.png`, `report.json` and, with a photo spot, `preview-photo.png` (the sample photo
with the filter it is made for; git-ignored, as it shows people: never commit or publish it) and fails on any hard check. Fix what it reports and run
it again, at most **two repairs** per candidate; then drop the candidate (delete its folder) and
write why in the run record. Look at every preview yourself every time. If the sample copy
looks small in its box, write a longer sample ("Bester Papa der Welt") rather than leave it timid.

## 6. Creative review (independent)

For each passing candidate, start a fresh subagent with only the preview images, the
candidate.json, the brief's primary style and the rubric below; not your own opinion. Score:
technical 25 (from the report), composition 15, typography 15, contemporary look 15 (would it
look current next to this year's best greeting cards, or old-fashioned?), originality 15, colour
and balance 10, editability 5.
Under **85**: one more repair round on its findings, or drop it. Record the score and the
reviewer's main points in the pull request.

## 7. Submit

- `npx vitest run src/studio` and `npm run lint` must pass (check their exit codes).
- One commit and one **draft pull request per candidate** (branch `claude/labels-<run id>-<id>`),
  titled `Label candidate: <English title> (<category>)`, with the previews linked from the
  branch, the rationale, the score and `report.json`'s result.
- `design-studio/runs/<run id>.json`: attempted, passed, submitted, failed, and the reason for
  every dropped candidate; commit it with the first candidate (or alone if none passed).
- Never merge, approve or change a review decision.

## Shop mode: the shop's template requests

When asked to make the shop's label ideas (the requests from the admin page's "Template ideas";
docs/specs/design-studio.md, "Shop mode"; AGENTS.md, "Template ideas"), work this way instead of
sections 1, 4 (the folders), 5 and 7. No branch, no commit, no pull request: the ideas go back to
the shop, and the work folder `design-studio/shop/` stays on this computer (it is git-ignored).

1. **Take the requests:** `npm run studio:shop pull`. It prints what to make; the details are in
   `design-studio/shop/inbox.json`. If it fails, report its message and stop: never ask for,
   read or print the shop's credentials (design-studio/SHOP-SETUP.md says how the owner sets them
   up). "Nothing to do": stop.
2. **Read the context** as in section 2, and the inbox: each request's brief, its bottles by label
   size (shape, glass and capsule colour), the revisions asked for with the shop owner's comment,
   every earlier idea with the decision (rejected ideas and their comments count like
   feedback.md), and the shop's templates with their sales (what sells).
3. **Make the ideas:** for each request and each of its label sizes, as many ideas as it asks for
   (`ideaCount`), each at **exactly that label size** (`labelSize` in design.json), designed for
   those bottles' colours. The number is the shop owner's own, up to 10: the batch limit of three
   (rules.md, rule 2) does not cut it. Each idea is a different concept, not a variation of
   another one, and quality still comes first: send fewer rather than weak ones.
   - Folder: `design-studio/shop/ideas/<request handle>/<id>/v1/`, with design.json and
     candidate.json as in section 4. The id is new: not a built-in template and not an idea in
     the inbox.
   - **No pictures** (an idea has no licence record for them): shapes, bundled fonts and library
     graphics only.
   - **German too:** the shop owner reads the admin page in German. In candidate.json, add `de`
     with the `description` and the `rationale` in German, as natural German for a shop owner (not
     a word-for-word translation); `description` and `rationale` stay in English.
   - **Recreate an approved idea** (a request with `recreates` in the inbox): the shop owner likes
     this design and wants it on bottles with another label size. Make **one idea for each label
     size**: the same motif, colours, fonts and greeting, recognisably the same label, but laid
     out again for that height and width (move and size the elements; never just crop, stretch or
     recentre it). Only a line that names the wine may change to suit the bottle. A new id for
     each, `<recreated id>-<bottle>` (for example `partyfrosch-champagne`), with the bottle in the
     title. Compare each preview with the original side by side. Step 4's hard checks apply; the
     creative review does not, because the shop owner has already chosen the design.
   - A revision: `.../<request handle>/<id>/v<n+1>/` with `revisionNote`, following the comment **and
     the idea's whole `conversation`** in the inbox: what was agreed there counts, the newest word
     first. Write the `revisionNote` in the shop owner's language, to them, in one or two sentences:
     it appears in the conversation as your message.
     Of an approved idea (it has a `templateHandle`): start from that label's design in
     `templates`, as the owner may have changed it, and change only what was asked.
4. **Check and repair:** `npm run studio:shop check` (`PW_CHANNEL=chrome` on macOS 13). It writes
   `preview.png`, `preview-stress.png` and `report.json` next to each idea and fails on any hard
   check at its request's label size (the same check as the admin page). Repair as in section 5:
   at most two repairs, then delete the idea's folder and say why. Look at both previews yourself
   every time. Then the creative review of section 6 (under 85: one more repair, or drop it).
5. **Send:** `npm run studio:shop push`. It sends only the ideas that passed for exactly their
   current design, at most as many as asked for, and finishes their requests with a note. Never
   approve, never change a decision: only the shop owner does, in the admin page.
6. **Report:** for each request, the ideas sent (title, label size, score) and the ones dropped
   and why. Never include the shop's credentials or token.
