# Label studio

Where new label templates are made, checked and reviewed before they join the app's template
library. How it works and why: [docs/specs/design-studio.md](../docs/specs/design-studio.md).

## The daily rhythm

1. **A batch** (the `label-batch` skill; later a daily scheduled task): up to three candidates,
   each in its own pull request with its previews and check report.
2. **The daily review**, on the review page and in the chat (the `label-review` skill):
   - approve, reject or ask for a revision of each open candidate, with feedback: on the review
     page (`npm run studio:review`, opens in the browser) or in the chat;
   - approved candidates are copied into the occasion library, in each label size of the shop's
     bottles (`npm run studio:library`, one pull request);
   - instructions for the next batch go into [brief.md](brief.md), "Next batch";
   - improvements to the workflow itself.

Only the project owner approves (by merging). The studio never merges, approves or publishes.

## Files

| Path                                     | What                                                                               | Changed by                       |
| ---------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------- |
| [rules.md](rules.md)                     | Hard rules. Never inferred or changed from feedback.                               | Project owner only               |
| [brief.md](brief.md)                     | The library's goal, the categories and the instructions for the next batch.        | Daily review chat                |
| [preferences.md](preferences.md)         | Taste learned from reviews, each with its date and source.                         | Daily review chat, owner's OK    |
| [feedback.md](feedback.md)               | Every review decision, per candidate.                                              | Daily review chat                |
| `candidates/<id>/v<n>/design.json`       | The design, in the app's own format (opens in the editor).                         | Batch (a revision: a new `v<n>`) |
| `candidates/<id>/v<n>/candidate.json`    | Title (DE/EN), category, rationale, text roles, status.                            | Batch; status by the review      |
| `candidates/<id>/v<n>/preview*.png`      | As designed, and with long buyer texts (`preview-stress.png`).                     | `npm run studio:render`          |
| `candidates/<id>/v<n>/preview-photo.png` | With a sample photo and its filter (photo templates). Local only: it shows people. | `npm run studio:render`          |
| `candidates/<id>/v<n>/report.json`       | The hard checks' result for exactly this design.                                   | `npm run studio:render`          |
| `runs/<run-id>.json`                     | Each batch: tried, passed, submitted, failed and why.                              | Batch                            |

## Commands

- `npm run studio:library`: puts the approved candidates into the occasion library in each label
  size and checks them (previews in `design-studio/library/`, local only).
- `npm run studio:render`: renders and checks every candidate (on macOS 13:
  `PW_CHANNEL=chrome npm run studio:render`). Fails if any candidate breaks a hard check.
- `npx vitest run src/studio`: the same hard checks as unit tests (CI runs them with `npm test`).
