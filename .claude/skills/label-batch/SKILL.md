---
name: label-batch
description: Make a batch of up to three new wine-label template candidates for the label studio (design-studio/), check and render them, and open one draft pull request per passing candidate. Use when asked to make label candidates or run the label studio batch, and in the daily scheduled task.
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
Look at earlier previews (`preview.png`) so the new ones look different. Open revision requests
(feedback.md, decision "revision", not yet followed by a newer version) come before new designs:
a revision is a new folder `v<n+1>` with `revisionNote`, on the candidate's existing branch.

## 3. Choose up to three concepts

Different from each other and from everything before: composition, type pairing, palette,
ornament and category (the categories with the fewest templates first). For each, write the
title (German and English, at most 40 characters), the category, a one-sentence description and
the rationale: why it works for wine buyers who type their own texts.

## 4. Build each one

- `design-studio/candidates/<id>/v1/design.json` in the app's format: copy the structure of
  `design-studio/candidates/nocturne/v1/design.json`. The id is short and lower case, the
  template's future id (for example `nocturne`), and is also the design's `templateId`.
- Only bundled fonts (`src/fonts/fonts.ts`), library graphics (`src/graphics/library.ts`),
  shapes, and pictures from `design-studio/assets/` that have a LICENSES.md row ("Template
  pictures", `<id>/<asset id>`; keep them small: templates are part of the app's bundle). A new ornament: a CC0 SVG drawn by you, added to the library exactly as
  docs/specs/templates-and-graphics.md, "Adding a graphic", says (tests, names, LICENSES.md).
- Text editable and separate: one text element per piece of information; decorations separate.
- Leave room for long buyer texts: a text box is as big as the longest likely text
  (`src/studio/stress.ts`), not as the sample. Then place the lines in the box with
  `style.verticalAlign` (`top`, `middle`, `bottom`) so a short text sits where the design wants
  it: usually `middle` for a main name, `bottom` for a text above an ornament, `top` for one below.
  A curved text ignores it.
- `candidate.json` next to it (see `src/studio/candidate.ts`): status `pending_review`,
  `placeholderCopy: true`, a role for every text, `createdBy: "label-studio/<model id>"`.

## 5. Check, render, repair

Run `npm run studio:render` (`PW_CHANNEL=chrome` on macOS 13). It writes `preview.png`,
`preview-stress.png` and `report.json` and fails on any hard check. Fix what it reports and run
it again, at most **two repairs** per candidate; then drop the candidate (delete its folder) and
write why in the run record. Look at both previews yourself every time.

## 6. Creative review (independent)

For each passing candidate, start a fresh subagent with only the two preview images, the
candidate.json and the rubric below; not your own opinion. Score: technical 30 (from the
report), composition 20, typography 20, originality 15, colour and balance 10, editability 5.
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
