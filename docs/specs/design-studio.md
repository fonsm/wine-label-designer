# Label studio

How new label templates are made by an AI workflow, checked, reviewed by the project owner and
added to the built-in template library. The working files are in `design-studio/`
([its README](../../design-studio/README.md)).

## Decisions

- **2026-12-16, the project owner**, after the assessment of the requirements "Wine Label Atelier
  Autonomous Design Agent":
  - Candidates are designs in the **app's own format** (`fonsultancy-wine-label`, 90 × 120 mm),
    not Fabric.js JSON: the editor opens them, and an approved one becomes a built-in template
    unchanged. No new dependency.
  - **Review in GitHub pull requests**: one draft pull request per candidate; the owner approves
    by merging. No backend, database or agent credentials of our own (AGENTS.md stays unchanged:
    the studio is development tooling and adds no request to the app).
  - Approved candidates become **built-in templates** (`src/templates/data/templates/`).
  - The studio may draw **new CC0 ornaments** for the graphics library. Templates may contain
    library graphics **and pictures** (each picture with a LICENSES.md entry, "Template
    pictures"). The studio uses only pictures the owner supplies with their licence: it downloads
    nothing and makes no AI images.
  - A **daily review chat** with the owner: approve and copy into the library, give the next
    batch's instructions, improve the workflow (the `label-review` skill).
  - The goal: an excellent library of templates **that really work for wine buyers**, about 40,
    five per category; primary style luxury (replaced on 2026-12-18 by a contemporary look, below).
- **2026-12-16, review page:** the owner asked for a simple page in the browser to see the
  candidates and approve or reject them directly, with feedback.
- **2026-12-17, template ideas in the shop** (the owner's plan): the shop owner requests label
  ideas for **bottles they choose**, in the app's admin page; Claude Code (the owner's own Claude
  account, on their computer) makes them through the shop's data and the shop owner reviews them
  in the admin page. Each idea is made at **exactly the bottle's label size** (the Bottle entry's
  `label_width_mm` × `label_height_mm`), never resized from 90 × 120 mm, because fitting a design
  to another size only recentres it. Built in steps; step 1: the checks take the size a candidate
  is made for; step 2: the shop's entries "Template request" and "Template idea"
  ([admin spec](admin.md), "Template ideas"; AGENTS.md, "Template ideas"); step 3: the admin
  page's request, review and approval, with the studio's checks run in the browser
  (`src/studio/fit.ts` is shared by the render page and the admin); step 4: the **shop mode**
  below (Claude Code's script and the `label-batch` skill's "Shop mode").

- **2026-12-17, the daily shop run on the owner's Mac** (the owner approved the setup): a launchd
  job (`com.fonsultancy.label-studio.daily`, 06:00 every day; the Mac wakes at 05:55 with
  `pmset repeat`) runs a script outside the repository (`~/.config/wine-label-studio/daily.sh`)
  in its own copy of the repository (`~/projects/wine-studio-daily`, always the latest `main`).
  It runs `npm run studio:shop pull` first, without Claude; only when there is something to make
  does it start Claude Code (`claude -p`, the `label-batch` skill's shop mode, the owner's own
  sign-in, never API billing) with only the permissions it needs: reading files, editing in
  `design-studio/shop/`, the `studio:shop` commands and deleting dropped ideas; reading the
  credentials folder is denied. A run is stopped after 2 hours. The Mac shows a notification;
  the log is in `~/Library/Logs/wine-label-studio/`. First run: 2026-12-18 (2 wedding ideas
  sent, one dropped).
- **2026-12-19, requests start within minutes** (the owner: the shop owner should not wait for the
  next 06:00 run): a second launchd job on the owner's Mac (`com.fonsultancy.label-studio.check`,
  `~/.config/wine-label-studio/check.sh`) runs `npm run studio:shop new` every minute (every 5
  minutes before the conversation below) while the Mac is awake. It only reads the shop and does not use Claude; only when there is an open request
  or a newly asked revision does it start the same run as at 06:00 (one run at a time). A request
  is tried **once** this way: a run that fails leaves it `working`, and the 06:00 run tries it
  again, so a failure never repeats every few minutes. The admin page does not call Claude itself:
  that would need a secret in the page and a request to another origin (AGENTS.md). The Mac is not
  woken for it: the owner sends requests from that Mac.
- **2026-12-19, a conversation about an idea** (the owner chose messages through the shop over a
  live chat, which would need a server and an API key; [admin spec](admin.md), "Conversation"): the
  same check finds messages without an answer, writes them to `design-studio/shop/chat.json`
  (`npm run studio:shop chat`), starts Claude Code with the `label-chat` skill, which may only read
  the repository and write `design-studio/shop/replies.json`, and sends the answers
  (`npm run studio:shop reply`). It also answers while a label run is going. A message without an
  answer is tried again after 30 minutes, at most 6 times (assumptions, `answerDue`). Talking never
  makes or changes an idea: only "Ask for a revision" does, and that follows the whole
  conversation (`conversation` in the inbox).
- **2026-12-19, recreate an approved idea for other bottles** (the owner; [admin spec](admin.md),
  "Recreate for other bottles"): a request can name an approved idea; Claude Code lays the same
  design out again, once for each label size. It skips the creative review (assumption: the shop
  owner has already chosen the design); every hard check applies.
- **2026-12-18, a contemporary look** (the owner: the first ideas "look so old-fashioned"; aim for
  the look of 2026, like current greeting cards, naming Hallmark):
  - The brief's **primary style is now contemporary** (illustration and bold colour, expressive
    type, asymmetric layered layouts, a warm tone; classic ornaments only where asked), replacing
    luxury; `preferences.md` says the same. Hallmark is a reference for qualities only; rule 3
    (original work) is unchanged.
  - **The review score has "contemporary look" (15)**: technical 25, composition 15, typography
    15, contemporary look 15, originality 15, colour and balance 10, editability 5; still 85 to
    pass.
  - **The owner's moodboard** (`design-studio/moodboard/`, rule 10): pictures the owner likes,
    studied for the look and never copied. Other people's work, so git ignores everything there
    but its README (`scripts/studio-files.test.mjs`); for the daily run they go into the daily
    copy's folder.
  - Rule 5 now says "a new graphic (an ornament, illustration or background)" instead of "a new
    ornament", for the modern graphics drawn for the app.
  - Also chosen: more modern fonts and graphics drawn for the app, from a shortlist with samples:
    9 fonts, 23 graphics and 10 patterns (docs/specs/templates-and-graphics.md).
  - Later the same day, after the owner compared mymuesli's personalised tins (local moodboard,
    with notes): the brief asks for **one strong hero, edge to edge**, and for **series** (one
    idea in several colourways; the patterns are one colour so a template can recolour them).

- **2026-12-18, up to ten ideas for each label size** (the owner; three before): a request in the
  admin page can ask for 1 to 10 and starts at 3. Rule 2 (at most three per batch) stays as it is
  for the studio's own batches; in shop mode the request's number counts.

## How it works

1. **Batch** (`.claude/skills/label-batch/SKILL.md`): up to three candidates per run, from the
   brief, the preferences, the feedback and every earlier candidate. Each is a folder
   `design-studio/candidates/<id>/v<n>/` with `design.json` and `candidate.json`
   (`src/studio/candidate.ts`: title in German and English, category, rationale, a role for each
   text, status). A revision is a new version folder; old versions stay.
2. **Hard checks** (`src/studio/check.ts`), all required:
   - the design file is valid (the app's Zod schema) and of the size it is made for: 90 × 120 mm
     for the app's own templates (`STANDARD_LABEL_SIZE`), a bottle's label size for a shop's
     template idea (`checkCandidate`'s `labelSize`); its `templateId` is the candidate's id;
   - bundled fonts only, library graphics only; a picture only with a LICENSES.md entry under
     the candidate's id ("Template pictures", `<id>/<asset id>`);
   - text inside the safe margin, everything else inside the bleed;
   - every text has a role, at least three texts, one of them an estate or a name;
   - text at least 6 pt; contrast at least 4.5:1 (3:1 for large text) against the shape behind
     it (not measured over a graphic);
   - not a near copy (80 % or more of the same fonts, colours, graphics and layout boxes) of a
     built-in template or another candidate.
3. **Render and fit** (`npm run studio:render`: `scripts/studio-render.mjs`,
   `src/studio/render.ts`): draws each candidate with the app's own label renderer (Konva, as
   in the editor and the PDF) into `preview.png`, and with long, realistic buyer texts for each
   role (`src/studio/stress.ts`) into `preview-stress.png`. Every text must fit its box in both,
   measured with Konva's own line breaking: its height, no word wider than the box, a curved
   text no longer than its arc. The result is `report.json`, with the design's checksum.
4. **Creative review**: an independent subagent scores the previews (technical 25, composition
   15, typography 15, contemporary look 15, originality 15, colour and balance 10, editability
   5; since 2026-12-18, before: technical 30, composition 20, typography 20); under 85 the
   candidate is repaired once more or dropped. A triage aid only: the owner decides.
5. **Submit**: one draft pull request per candidate; a run record in `design-studio/runs/`.
6. **Review page** (`npm run studio:review`: `scripts/studio-review.mjs`,
   `scripts/studio-review-lib.mjs`, `src/studio/review.html`, `review.ts`): the Vite dev server
   on `127.0.0.1:5199`, opened in the browser. It shows the newest version of every candidate
   waiting for review with both previews, the check result, the score (from the run records)
   and the rationale, with **Approve / Revision / Reject** and a feedback field (required for a
   rejection or a revision), and a field for the next batch's instructions. A decision sets the
   status line in the version's `candidate.json` (nothing else in the file changes) and puts a
   row first in `feedback.md`; the instructions replace the list under "Next batch" in
   `brief.md` (both formatted with Prettier). Only the newest version of a candidate waiting
   for review can be decided. The server answers only a local host name, and writes only JSON
   requests from the page's own origin, so another website cannot send decisions.
7. **Daily review** (`.claude/skills/label-review/SKILL.md`): decisions made on the review page
   are carried out first; otherwise they are made in the chat. Decisions into
   `design-studio/feedback.md` and the candidate's status; approved candidates copied into the
   built-in templates in one pull request; the next batch's instructions into `brief.md`;
   general taste into `preferences.md` only with the owner's OK. `rules.md` is the owner's.
   Since 2026-12-20 approved candidates go into the **occasion library** instead of the built-in
   templates ([templates and graphics](templates-and-graphics.md), "The occasion library").
8. **Library templates in other label sizes** (`npm run studio:library`:
   `scripts/studio-library.mjs`, `src/studio/resize.ts`): the shop's bottles have labels of
   90 × 120, 90 × 110 and (the Champagne) 90 × 100 mm, and a template is offered only at exactly its size. The script copies
   each approved design into the library and makes a first draft for each other size, from the next higher one (its corrections carry over): everything
   moves and shrinks in proportion to the label with its bleed; only a picture that runs from
   edge to edge is stretched (8 % lower at 110 mm, 16 % at 100 mm), so no gap opens at the sides; texts keep their width and
   never go below 6 pt. It never overwrites a file, so a draft can be corrected by hand, and then
   runs every check, also with the long buyer texts. Every draft is **looked at**
   (`design-studio/library/`, git-ignored). The owner sees the size variant before adding it, in
   "Add from library" (assumption: no separate review of a size variant).

## Shop mode

For a shop's template requests (decision of 2026-12-17; AGENTS.md, "Template ideas"; the admin
page: [admin spec](admin.md), "Template ideas"). The shop owner runs it in their own Claude Code
("Make the shop's label ideas": the `label-batch` skill, "Shop mode"). No branch and no pull
request: the ideas go to the shop, the shop owner decides in the admin page.

1. **Access:** a Dev Dashboard app of the shop owner's, installed in the shop, with only
   `read_metaobjects`, `write_metaobjects` and `read_metaobject_definitions`
   (`design-studio/SHOP-SETUP.md`). Its client ID and secret are in
   `~/.config/wine-label-studio/shop.env` (or the file `STUDIO_SHOP_ENV` names), outside every
   repository, with a warning if others can read it. Each run asks the shop for a 24-hour token
   (client credentials grant) and keeps it in memory, refusing one without these scopes; neither is printed, and Shopify's error
   answer is reduced to its code (`scripts/studio-shop-lib.mjs`). The token goes only to the
   shop's own Admin API, with the admin page's own calls (`src/admin/api.ts`,
   `src/admin/templateIdeas.ts`, loaded through Vite).
2. **`npm run studio:shop pull`** (`scripts/studio-shop.mjs`): reads the shop and writes
   `design-studio/shop/inbox.json` (`src/studio/shopInbox.ts`, `buildInbox`): the open requests
   (one that recreates an approved idea with that idea's design, `recreates`; left out as broken
   when the idea was deleted),
   and finished ones with a revision still to make, each with its bottles by label size (shape,
   glass and capsule colour) and those without one; the revisions asked for; every idea with the
   shop owner's decision and comment; the shop's templates with their sales and bottles. A
   request with a handle that is not a safe folder name is left out as broken. Open requests
   become `working`. (`npm run studio:shop new` says whether there are open requests, or revisions
   asked for since the last pull, `newWork`. Since 2026-12-26 it also notes on each request with
   work for Claude, at most every 5 minutes (assumption), that this computer looked: the optional
   field `checked_at` (Date and time; `checksDue`, `markChecked`), for the admin page's "last
   active n minutes ago" (the owner, 2026-12-26, AGENTS.md "Template ideas"). A shop without the
   field only gets a plainer line; the check goes on. It changes nothing else.) It prints a
   summary with the folders to use.
3. **Ideas** are made in `design-studio/shop/ideas/<request handle>/<id>/v<n>/` (git-ignored, like
   all of `design-studio/shop/`), with `design.json` and `candidate.json` as for candidates. Since
   2026-12-26 `candidate.json` also has `de`: the description and the rationale in German, for a
   German admin page (`candidateSchema`; optional, so earlier ideas stay readable and show the
   English ones).
4. **`npm run studio:shop check`**: each idea not yet sent (`readLocalIdea`: the files, and an id
   and version that match its folder) is checked and drawn with the admin page's own check
   (`src/admin/ideaCheck.ts`, on the page `src/studio/shop-check.html`), at the label size its
   request expects (`expectedSize`: its own size when one of the request's bottles has it,
   otherwise the request's first size, so the size check fails), against the built-in templates,
   the shop's templates, the shop's ideas and the other local ideas (`ideaOthers`). The page
   loads nothing but the local dev server. An idea that recreates an approved one is not compared
   with its own family (`relatedIds`). It writes the previews and `report.json` with the
   design's checksum and the label size.
5. **`npm run studio:shop push`**: reads the shop again, then sends (`pushPlan`) only ideas whose
   report passed for exactly their current design, at a label size of their request, at most as
   many per size as asked for (ideas already in the shop count), a new id for a new idea, and a
   new version only where the shop owner asked for a revision of the one before. Each sent idea
   gets `pushed.json` (never sent twice). Each open request that got ideas becomes `done` with a
   note (`finishedRequests`): its ideas by label size, and the sizes that got none. The exit
   code is 1 when an idea was not sent.

**The studio never approves, merges or publishes.** Only the owner merges; branch protection on
`main` (owner review required) is to enforce it for the scheduled task.

## Tests

- `src/studio/candidate.test.ts`: the metadata rules.
- `src/studio/resize.test.ts`: a template laid out for a lower label.
- `scripts/studio-files.test.mjs`: the owner's moodboard pictures and the shop mode's work folder
  stay local (git ignores them; the moodboard's README stays in the repository).
- `src/studio/check.test.ts`: every hard check, the background under a text, the similarity, and
  a design of the size it is made for (a 60 × 80 mm bottle label passes; the standard size is
  refused for it; text keeps inside that size's safe margin).
- `src/studio/stress.test.ts`: the buyer texts and the arc length of curved text.
- `scripts/studio-review.test.mjs`: the review page's server: the feedback row and its order,
  the next batch, the candidate list, recording a decision (and refusing a wrong one), and
  refusing requests from other websites.
- `src/studio/candidates.test.ts`: every candidate in `design-studio/` passes the hard checks
  and has a passed report for exactly its current design, with both previews (CI, `npm test`).
- `src/studio/shopInbox.test.ts` (shop mode): the inbox (requests by label size with the
  bottles' colours, revisions still to make, decisions, templates with sales, unsafe handles),
  the expected label size, reading an idea folder, what an idea must not copy, which ideas are
  sent and why others are not, the request's note, the summary, and where the Mac notes that it
  looked (`checksDue`).
- `scripts/studio-shop.test.mjs` (shop mode): the settings file (outside the repository, the
  warning, missing or wrong settings), the token request (form, scopes: a write scope counts for
  its read scope, which Shopify leaves out of the list; errors without the secret), sending the admin page's calls to the shop with the token and nothing else, and the
  idea folders.
- `src/admin/api.test.ts`: the bottles' glass and capsule colours (#rrggbb, otherwise none).
- Tried by hand on 2026-12-17 against a stand-in shop (no real shop): pull, check (wrong label
  size, near copies, contrast), push, a revision, a design changed after its check, a wrong
  secret.

## Assumptions

- The buyer stress texts (`src/studio/stress.ts`) are German, the longest likely case for each
  role, not an extreme one.
- The near-copy limit (80 %) and the 6 pt minimum are first guesses, to be tuned from reviews.
- The sample copy is German and made up ("Weingut Arventhal").
- The review page is a local tool for the owner, in English and outside the app (never built or
  deployed), so its text does not go through i18next. It has no undo: a wrong decision is
  corrected in the chat.
- Shop mode: Claude Code's notes on a request and the script's output are in English (the admin
  page shows the note as Claude Code wrote it). A request is finished as soon as it got ideas;
  the note names the label sizes without one, and the shop owner asks again for those.
- Shop mode: the client credentials grant works only for a shop in the same organization as the
  app (Shopify's documentation; a development store is). Not yet tried with a real shop.

## Photo templates (2026-12-18)

**Decided** (the project owner, 2026-12-18): the studio learns the new tools (text effects, photo
spots, photo filters) and makes templates especially for the photo filters. For this first time the
owner asked for **20 templates at once** to approve, revise or reject, instead of three (an
exception to rules.md, rule 2; the rule stays). Assumption: one pull request for all 20.
All 20 pass the hard checks; the creative review scored 9 at 85 or more and 11 below (74 to 84).
Those 11 are kept, not dropped, because the owner wants to decide on 20
(`design-studio/runs/2026-12-18-manual.json`).

**Reviewed** (the project owner, 2026-12-18): 12 approved and added to the built-in template library
(Gemalte Liebe, Grillmeister, Hallo Welt, Neonnacht, Papa in der Sonne, Prost!, Sofortbild, Sommer
am Meer, Titelseite, Vierzig, Wellen Rosé, Zwei Farben); of the other 8, the owner approved three on
2026-12-20 for the occasion library (Katzenkönigin, Mama-Blüten, Nachtporträt), rejected four, and
Familienbild has no decision yet. In the shop a buyer
sees only the templates linked to the product's bottle, so the shop owner starts from these in the
admin page and saves them for a bottle. "Vierzig" lost its white disc behind the photo the same day
(version 2, the owner's decision): the line filters let it show through, across the people in the photo.

- **`photoFilter`** in candidate.json (optional: `original`, `udnie`, `sketch`, `ink`): the filter a
  template with a photo spot is made for. The hard check `photo-filter` refuses it without an empty
  photo spot. It is only for the studio: the design format has no field for it, the buyer chooses
  the filter, and a shop idea sent to the admin page goes without it (`ideaDetailsOf`).
- **`preview-photo.png`:** `npm run studio:render` and `studio:shop check` also draw a design with a
  photo spot with a sample photo in it, as its filter makes it (the "Filter" block's own example
  pictures, `src/studio/samplePhoto.ts`; the drawings made transparent again). The review page
  shows it as "With a sample photo". The photo shows people and is licensed only for those examples
  (LICENSES.md), so these files are **git-ignored** and stay on the computer.
- **What the filters need** (colour behind the drawings, calm around the painting, no text over the
  spot) is in the `label-batch` skill, section 4.
- **Tests:** `src/studio/samplePhoto.test.ts`, `scripts/studio-files.test.mjs`,
  `scripts/studio-review.test.mjs`.
- Not checked: a photo spot that covers a text (the creative review looks for it).

## Weddings and Easter (2026-12-19)

**Asked for** (the project owner, 2026-12-19): as many templates for weddings and Easter as the
weekly Claude credit allows, in line with the trends of 2026 (an exception to rules.md, rule 2; the
rule stays). For this batch the owner allowed a web search for trends (an exception to rule 9:
looking only, nothing downloaded or copied; the two Pinterest pages opened empty without a sign-in).

**Made:** 41 candidates, 21 for weddings and 20 for Easter, with 42 new drawings of the app's own
([templates and graphics](templates-and-graphics.md), "Festive drawings"). Three of them have a
spot for the buyer's photo (Blumenbogen, Foto-Ei, Hasenohren). All pass the hard checks. Independent
creative reviews after each round found drawing errors the checks cannot see (a picture cut off by
its own frame, shapes of one colour cancelling each other out); these were repaired. The last review
scored 23 at 85 or more and 18 below (72 to 84). Those below are kept, not dropped, because the owner
wants a large choice; most were repaired once more afterwards and not scored again
(`design-studio/runs/2026-12-19-manual.json`).

**Reviewed** (the project owner, 2026-12-20): 38 approved and added to the occasion library
([templates and graphics](templates-and-graphics.md), "The occasion library"): all 20 for Easter and
18 for weddings. Rejected: Anstoßen. A revision is asked for "Eine Linie"; Folklorevögel has no
decision yet.

## New Year, Christmas, Mother's Day and Father's Day (2026-12-19)

**Asked for** (the project owner, 2026-12-19): the same as for weddings and Easter for four more
occasions, with the same two exceptions (more than three labels; a web search for trends, looking
only).

**Made:** 52 candidates, 13 for New Year's Eve, 14 for Christmas, 11 for Mother's Day (one for grandmothers)
and 14 for Father's Day (one for grandfathers), with 49 new drawings of the app's own
([templates and graphics](templates-and-graphics.md), "Festive drawings"). Four have a spot for the
buyer's photo (Foto-Kugel, Foto-Blüte, Foto-Orden, Ganz Foto). "Zwanzig siebenundzwanzig" shows the
year 2027 in its drawing, so it is only right for that year. All pass the hard checks. An independent
reviewer scored them twice: in the first round 2 of 36 reached 85, in the second 12 of 50; the other
38 scored 65 to 84. Almost all were repaired once more after that and not scored again, and two were
made after the last review (`design-studio/runs/2026-12-19-manual-2.json`).

**Reviewed** (the project owner, 2026-12-20): 41 approved and added to the occasion library: 11 for
New Year, 11 for Christmas, 7 for Mother's Day and 12 for Father's Day. Seven rejected, mostly as
"boring" (the quiet, typographic ones and the engraved candle among them: the owner likes the bold,
funny pictures). A revision is asked for "Entenmarsch"; Null Uhr eins, Fünf vor zwölf and Stern im
Weinberg have no decision yet.

## Open questions

- **Shop mode with a live shop:** whether a live shop (not a development store) can be in the
  app's organization for the client credentials grant, or needs another way to get a token.

- **Daily scheduling of the GitHub batch** (phase 4, needs the owner's OK): a Claude Code cloud
  scheduled task (Pro: available, research preview; runs count against the Pro usage) or a
  scheduled GitHub Action with the existing `CLAUDE_CODE_OAUTH_TOKEN`. Needs branch protection
  on `main` first. (The shop mode runs daily on the owner's Mac since 2026-12-17: see
  "Decisions".)
- (Added on 2026-12-18: **text effects**. Texts may have an outline, a shadow and a 3D block, in mm (`style.outline`, `style.shadow`, `style.extrude`, version 11; docs/specs/editor.md, "Text effects"); the hard checks and the stress test accept them, the fit check measures the letters only.)
- (Added on 2026-12-18: **photo spots**. A candidate may leave a photo empty for the buyer's photo (`assetId: null`, an outline in `style.clip`; docs/specs/editor.md, "Photo spots"); it needs no LICENSES.md row, and the hard checks accept it.)
- (Solved on 2026-12-16: **vertical alignment**. Text boxes made tall enough for long buyer texts left space under a short sample text; the owner decided to add `style.verticalAlign` to the design format, version 10, #96. Candidates use it: see the `label-batch` skill.)
