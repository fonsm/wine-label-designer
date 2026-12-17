---
name: label-review
description: The daily label studio review chat with the project owner - show the open label candidates, record approve/reject/revision decisions, copy approved candidates into the built-in template library, take instructions for the next batch, and improve the workflow. Use when the owner wants to review label candidates or starts the daily label review.
---

# Label studio: the daily review

A conversation with the project owner, in three parts. Read `docs/specs/design-studio.md` first.
The owner decides; you prepare, record and carry out.

## 1. Review the open candidates

- **Decisions from the review page first.** The owner may have decided on the review page
  (`npm run studio:review`; it writes the status into `candidate.json` and a row into
  `feedback.md`, and the next batch into `brief.md`). Find versions with status `approved`
  (not yet `published`), `rejected` whose pull request is still open, and `revision_requested`;
  confirm them with the owner in one short list, then carry them out (below). Do not ask again
  for decisions already made there.
- For candidates still waiting, offer the review page: "Run `npm run studio:review` to decide
  in the browser", or review them here.
- List them: `gh pr list --repo fonsm/wine-label-designer --search "Label candidate" --state open`
  and the folders in `design-studio/candidates/` whose newest `candidate.json` has status
  `pending_review`.
- For each: show `preview.png` and `preview-stress.png` (read the images and describe them
  briefly), the title, category, rationale, score and check result. Give your honest opinion in
  one or two sentences, then ask for the decision: **approve**, **reject** (ask for the reason)
  or **revision** (ask what to change).
- Record every decision in `design-studio/feedback.md` (date, candidate, version, decision,
  comment) and set the status in that version's `candidate.json` (`approved`, `rejected`,
  `revision_requested`).
- Rejected: close the candidate's pull request with the reason (`gh pr close --comment`), after
  the owner said so. Revision: the next batch makes `v<n+1>` on the same branch.

## 2. Copy approved candidates into the template library

One branch and one pull request for the day's approved candidates (tests first, AGENTS.md):

1. Extend the expected list in `src/templates/templates.test.ts` (it fails until the file exists).
2. Copy `design.json` to `src/templates/data/templates/<id>.json` unchanged.
3. Names: `templateNames.<id>` in `src/templates/messages.ts`, English and German (the title).
4. Add the file to `e2e/catalogData.ts`.
5. `npm run thumbnails` (`PW_CHANNEL=chrome` on macOS 13).
6. LICENSES.md: add the id to the "Label templates" row; its pictures are already listed under
   "Template pictures" (the key stays the same: the candidate id is the template id).
7. Status `published` in the candidate's `candidate.json`; update the counts in `brief.md`.
8. `npm test`, `npm run lint`, `npm run typecheck`, the e2e tests that cover templates; then
   commit. Push and open the pull request only when the owner says so; the owner merges.

## 3. Next batch and the workflow

- Ask what the next batch should do; write it into `brief.md`, "Next batch" (replace the old
  list, keep it short and concrete).
- When a comment is about taste in general ("less gold", "more white space"), ask whether it
  should become a preference; only then add it to `preferences.md` with the date and source.
  Never change `rules.md` unless the owner asks for exactly that change.
- Improvements to the workflow (checks, skills, renderer): note them, agree which to do, and
  make them in their own pull request, tests first, with docs/specs/design-studio.md updated.
- Commit the day's brief, preferences and feedback changes (they reach the batch only once merged
  into `main`).
