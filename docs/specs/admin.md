# Template editor in the Shopify admin

The shop owner's admin page for bottles, templates and graphics.

## Template editor in the Shopify admin

The shop owner manages the label templates in an admin page of the Shopify app (decided by the project owner on 2026-12-04; rules in AGENTS.md, "Template editor in the Shopify admin"). Shopify shows it in an iframe in the shop's admin (App Home).

- **Build:** `npm run build:admin` makes `dist-admin/`, a static site (part of `npm run build`). It is separate from the standalone app (`dist/`), which is not deployed.
- **Upload:** Cloudflare → Workers & Pages → `wine-label-admin` → a new deployment with the folder `dist-admin` (its `_headers` file included). Then check under **Deployments** that the new one is **Production**: a direct upload can become a **Preview** (it happened on 2026-12-15), and the address keeps the old version. A Preview is made live with **⋯ → Promote to production**.
- **Hosting:** Cloudflare Pages, project `wine-label-admin` (`https://wine-label-admin.pages.dev`). `admin/public/_headers` sends `Content-Security-Policy: frame-ancestors https://*.myshopify.com https://admin.shopify.com`, so only Shopify's admin can show the page.
- **Shopify's data:** `src/admin/api.ts` calls the Admin GraphQL API with `fetch('shopify:admin/api/graphql.json')`. App Bridge (loaded first, from `cdn.shopify.com`, with the app's client id in `<meta name="shopify-api-key">`) signs these requests for the shop owner, so there is no token and no server of our own. The Shopify app enables it with `embedded_app_direct_api_access`.
- **Editing templates:** the page lists the shop's bottles (shape, label size, number of templates). A bottle shows its linked templates with a drawn preview: **Edit** opens one in the designer, at the bottle's label size and with its shape (no bottle or size choice, no collar, no print download; the built-in templates and design files can be used as a start); **Save in the shop** writes its name and design to the "Label template" entry (`metaobjectUpdate`). **New template** creates an entry and links it after the bottle's others (`metaobjectCreate`, then the bottle's `templates`). **Remove from this bottle**, after a confirmation, only changes the bottle's list; the template stays. **Add existing template** lists the shop's templates the bottle does not have yet (those for its label size first, others marked with the size they were made for, searchable by name); **Add** links one after the others, so the shop owner never edits the Bottle entry itself. A design over 128,000 bytes (Shopify's JSON field limit) is refused with a message before it is sent. If the bottle refuses a new template (for example, its list field points to another definition), the entry is kept: the message names the field to check, and saving again links the same entry instead of creating another one.
- **Add from library** (the project owner, 2026-12-18): the app's own label templates (all but the empty label) as tiles; the shop owner ticks several and adds them to the bottle with one click (`src/admin/AddFromLibrary.tsx`, `src/admin/library.ts`). Each becomes a normal "Label template" of the shop, named in the page's language, which can be edited or removed like any other; the bottle's list is changed once. A label the shop already has (the same size, elements and pictures, whatever its name) is linked instead of copied, so several bottles share one entry and its sales count; a change to it then shows on all of them. The library shows only the templates the bottle does not have yet (the project owner, 2026-12-18; before, they were shown but could not be chosen): neither the same label nor one edited since, as long as it keeps its name; removed from the bottle, it is offered again. With none left, it says so. It offers only templates made for **exactly the bottle's label size** (the project owner, 2026-12-18; before, others were offered centred, with a warning); a bottle without a size counts as 90 × 120 mm, as in the editor. With none in its size, it says so. If the shop refuses one, the ones before it are added and the message says why; trying again makes no copies. Assumptions: the template is stored as it is now (a later change in the app's library does not change the shop's). Since 2026-12-20 it also has the **occasion library** (82 templates in three label sizes, docs/specs/templates-and-graphics.md), shown in groups by occasion (New Year, Christmas, Easter, Mother's Day, Father's Day, weddings, more); it is loaded when it is opened, and a preview is drawn once it comes into view. No new request kind and no new access scope. Tests: `src/admin/library.test.ts`, `e2e/admin.spec.ts`.
- **Collar templates** (the owner's plan, 2026-12-05): a bottle whose field `collar` is true also lists its **collar templates** (entries of the metaobject "Collar template", linked in the bottle's list field `collar_templates`), with the same actions. Without `collar`, the page says how to offer it. **Edit** opens the designer on the bottle's whole **collar sheet** (since schema version 8, see "The collar sheet"; with the shop's `collar_height`): band and seal as one shape, as printed and in real size, never shown larger than printed (the owner's decision of 2026-12-07, so it is not taken for larger than it is: at most its width in CSS millimetres, 96 px per inch, about real size on a screen; on a phone it fills the width), from 900 px wide with the layers and the properties left of it and the 3D bottle below it, the outside shaded, the cut not drawn, a faint dashed safety margin 1.5 mm inside it, the template's background colour as the paper, no bleed, no photo upload, texts at most 120 characters, no templates or design files; the 3D bottle shows the template on its collar. The background colour is chosen next to the name. The entry's `design` holds its own format, `fonsultancy-wine-collar` (`src/collar/templateFile.ts`; the former name `dl-school-wine-collar` is still read): `{ format, schemaVersion, background, seal, widthMm, heightMm, elements }`, checked before it is saved and when it is read; a label template is never taken for a collar template or the other way round. **Add existing collar template** marks templates made for another bottle's sheet with their size; they are centred on this bottle's sheet. The list's and the popup's pictures show each template as printed, on its sheet's shape (`src/collar/thumbnail.ts`).
- **Print from a design file** (the owner's plan of 2026-12-08, after step 1 of the saved designs): at the end of a bottle's page. **The normal way to print stays the order's own PDF** (the `Label PDF` link at the order, or `order-<number>-label.pdf` in Files); this is the backup when that PDF is missing, broken or looks wrong, for a reprint or a reorder, or after the bottle's collar height changed. The shop owner downloads an order's design file from Content → Files (`order-<number>-design-<design ID>.json`, see "Orders: the personalised label") and chooses it there. It is read and checked in the browser like "Open design" (format, version, every field, photos by their content), and the page shows its design ID and template. **Download print PDF** makes the print PDF from the design (`src/admin/PrintFromDesign.tsx`, `src/admin/print.ts`), exactly as the order PDF (label size with bleed, the collar on page 2), with **this bottle's** collar height; it is named after the design file (`…-print.pdf`). So the shop never has to trust the PDF that came with the order: a broken or altered one does not matter. If the design was made for another bottle or label size, the page says so and prints it as designed. Nothing is uploaded or stored; no new request and no new access scope.
- **Best-selling templates** (the owner's plan of 2026-12-08, saved designs step 2): the start page ranks the Label templates by the labels sold, with the bottles that offer them and the date each was last sold (`src/admin/TemplateRanking.tsx`, `src/admin/ranking.ts`). The counts are the Label template fields `times_sold` (integer) and `last_sold` (date), which the shop's Flow workflow "Save label designs" adds to with each order; until it runs, the page says that no sales are counted yet. Counts start when the workflow is switched on. Only these fields are read (not the designs); no new request and no new access scope.
- **Designs to delete** (AGENTS.md, "My label designs", point 3): the start page lists the design files the Flow workflows put on the list "Designs to delete" (metaobject entry `designs-to-delete`; see "My label designs"), with the reason (removed by the customer, or an older version) and the date. **Delete N files** asks first, then deletes exactly these files permanently (`fileDelete`) and takes them off the list (`src/admin/DesignsToDelete.tsx`, `src/admin/deletion.ts`). Only names in exactly the form `order-<number>-design-<design ID>.json` are accepted, and only a file whose name is exactly that is deleted (Shopify's search by file name also finds names that only start alike). The list is read again before it is written, so entries Flow added in the meantime stay. A listed file that is not found stays on the list, named, until the shop owner takes it off with **Take N names off the list**: a search that went wrong never leaves a file behind unnoticed. No new access scope (`write_files` also grants read access) and no new request.
- **Photo styles** (AGENTS.md, "Photo styles", point 1; docs/specs/editor.md, "Photo styles"): the start page shows whether the style files (the runtime and the Udnie, Sketch and Ink models, about 28 MB) are in the shop's Files under their own names, and **Install** puts the missing ones there (`src/admin/PhotoStyleFiles.tsx`, `src/admin/styleFiles.ts`). Each file is the admin page's own copy, read and checked against its hash before anything is uploaded, then put into Files with Shopify's staged upload (`uploadToShopFiles`, shared with the shop graphics; the `write_files` scope). The runtime is uploaded gzipped (28 MB unpacked, over the 20 MB per file). A file already there is not uploaded again: Shopify would store a second one under another name, and the theme block finds the files by name. Then the shop owner switches on **Photo styles** in the theme block's settings. The template editor offers the styles from the admin page's own files. No new access scope.
- The app asks for `read_metaobjects`, `write_metaobjects` and `read_metaobject_definitions`.
- `e2e/admin.spec.ts` checks the built page with a stand-in for App Bridge and a shop that records what is saved: the bottles, a bottle's templates, editing and saving, a new template, removing one from a bottle, collar templates (listed with a preview, created on the front area without photos, edited and saved back; none without `collar`), the message outside the admin, and that it loads only its own files and App Bridge.

## Template ideas

The owner's plan of 2026-12-17 (rules in AGENTS.md, "Template ideas"): the shop owner requests
label ideas for bottles they choose, the shop owner's own Claude Code makes them, and the shop
owner reviews them in this page. Built in four steps, all done: 2 the shop's data, 3 the pages, 4
Claude Code's side.

- **Definitions, once per shop** (Storefronts access off; to add to the Shopify app's SETUP.md):
  - **Template request**: `brief` (Multi-line text), `bottles` (List of metaobjects, Bottle),
    `idea_count` (Integer, 1 to 10, until 2026-12-18 1 to 3: ideas for each label size among the bottles), `status` (Single
    line text: `open`, `working`, `done`), `requested_at` (Date and time), `note` (Single line
    text: Claude Code's note when it is done), `source_idea` (Metaobject, Template idea; optional,
    since 2026-12-19: the approved idea to recreate for the request's bottles).
  - **Template idea**: `request` (Metaobject, Template request), `details` (JSON: the studio
    candidate's metadata without its status, `src/studio/candidate.ts`: id, version, titles in
    German and English, category, description, rationale, a role for each text), `design` (JSON:
    a design file, made at its bottles' label size), `status` (Single line text:
    `pending_review`, `revision_requested`, `rejected`, `approved`), `comment` (Multi-line text),
    `decided_at` (Date), `template` (Metaobject, Label template: the template made from it),
    `chat_shop` and `chat_claude` (JSON; optional, since 2026-12-19: the conversation, below).
- **Reading and writing** (`src/admin/templateIdeas.ts`, for this page and Claude Code's script
  alike): each entry is checked field by field; a broken one is set apart with the name of the
  broken field, and an idea's design is checked and upgraded like a design file. A new request
  starts `open`; a new idea `pending_review`; a design over the JSON field limit (128,000 bytes)
  is refused before it is sent. A revision or a rejection needs a comment. The requested bottles
  are grouped by label size (`sizeGroups`): bottles of the same size share their ideas, a bottle
  without a label size gets none. The bottles are read with their glass and capsule colours
  (`glass_color`, `capsule_color`, #rrggbb, otherwise none), for Claude Code's ideas.
- **On a bottle's page, "Label ideas"** (`src/admin/BottleIdeas.tsx`): **Request label ideas**
  and **Show the ideas for this bottle**, only for a bottle with a label size (otherwise: set its
  width and height first). **Request label ideas** (`src/admin/RequestIdeas.tsx`): the brief
  (required), ideas per label size (1 to 10, starting at 3; the
  owner's decision of 2026-12-18) and the bottles, this one chosen; bottles without a
  label size cannot be chosen. It creates an `open` request and says that Claude Code makes the
  ideas the next time it runs.
- **On the start page, "Template ideas":** what it is, how many ideas wait for review, and the way
  to them. Without the two definitions, both places say how to set them up.
- **The "Template ideas" page** (`src/admin/TemplateIdeasPage.tsx`, loaded only when opened): the
  requests, newest first, for all bottles or one (a choice at the top; from a bottle's page that
  bottle is chosen), each with its brief, bottles, status and Claude Code's note, and its ideas,
  the newest version of each first. Entries that cannot be read are named with the broken field.
  Each idea, in the page's language: its two previews (as designed, with long buyer texts),
  checked and drawn in the browser one after the other (`src/admin/ideaCheck.ts`: the studio's
  hard checks at the idea's label size, against the built-in templates, the shop's templates and
  the other ideas; pictures refused; every text fits, also the long buyer texts), the failed checks
  in plain words with the technical messages below, the description and the reasoning, and
  **Show on the bottle** (the 3D preview on the first offered bottle's shape; assumption: with the
  built-in colours, not yet the shop's glass and capsule colours).
- **Deciding** (`src/admin/ideaReview.ts` for what is offered): only an idea that passes every
  check can be approved, and only onto bottles of **exactly its label size**: the request's
  bottles ticked, other bottles of that size offered; a requested bottle whose label size changed
  since is named, with the advice to ask for a revision. **Approve and add** creates a Label
  template (the name is the idea's title, which can be changed) on the first ticked bottle, as
  "New template" does, links it to the others, and records the decision (`approved`, with the
  template). A bottle that refuses the link is named (add it there with "Add existing template");
  if only recording the decision fails, approving again records it without a second template.
  **Ask for a revision** and **Reject** need a comment, which is saved with the date for Claude.
- **Conversation** (the owner, 2026-12-19: the feedback should look like a chat and stay;
  `src/admin/ideaChat.ts`, `src/admin/ChatThread.tsx`): above the **Feedback** field each idea
  shows its conversation with Claude, the shop owner's messages on the right, Claude's on the left.
  - **Send message** discusses the idea and decides nothing: it can still be approved. It works for
    ideas of every status, on the newest version. **Ask for a revision** makes a new version and
    follows the whole conversation; with an empty field it takes the last message as the comment.
  - **Stored in the shop**, on the Template idea entry: `chat_shop` (written only by this page) and
    `chat_claude` (written only by the owner's Claude Code), each a JSON list of `at`, `text` (at
    most 2,000 characters) and, for an answer, `to` (the time of the newest message it had read).
    Two fields, so neither side overwrites the other. A field that cannot be read is never
    overwritten; a full one (Shopify's 128 KB) says so. Without the fields the page says how to
    add them.
  - **The whole conversation** stays with the idea: a new version shows the earlier versions'
    messages, the comments of their decisions and what Claude changed (`revisionNote`).
  - While an answer, a request's ideas or a new version is on its way, the open page looks for it
    every 15 seconds (assumption), through the same Admin API calls; what the shop owner changes
    meanwhile is never undone by it.
  - Tests: `src/admin/ideaChat.test.ts`, `src/studio/shopInbox.test.ts` ("the conversation"),
    `e2e/admin.spec.ts` ("the feedback is a conversation with Claude that stays").
- **Deleting a rejected idea** (the owner, 2026-12-20: "Rejected labels can be deleted
  completely"; `src/admin/DeleteIdea.tsx`, `deleteIdea` in `src/admin/templateIdeas.ts`): a
  rejected idea has **Delete** on its newest version. The page asks first and says what is lost:
  the idea's entry is deleted from the shop for good, with its earlier versions (otherwise the one
  before would count as a revision still to make), the conversation and the reason for the
  rejection, which Claude then no longer learns from (assumption: an idea worth learning from
  stays, so nothing is deleted by itself). An approved version is never deleted. Each entry is
  deleted with `metaobjectDelete`, the rejected version last, so a try that fails half-way can be
  repeated. No new access scope (`write_metaobjects`). The request stays. The copy in Claude
  Code's work folder on the shop owner's computer stays too, marked as sent, so it is not sent
  again. Tests: `src/admin/templateIdeas.test.ts` ("deleting a rejected idea for good"),
  `e2e/admin.spec.ts` ("a rejected idea can be deleted for good").
- **Recreate for other bottles** (the owner, 2026-12-19; `src/admin/RecreateIdea.tsx`): on an
  approved idea, the shop owner ticks the bottles that should get the same design. Offered are the
  bottles with another label size (one of the same size can use the template as it is, with "Add
  existing template"); a bottle without a label size cannot be ticked, and one this idea was asked
  for before says so. It saves a Template request with `source_idea`, one idea for each label size
  and a ready-made brief, shown in the list at once. A shop whose definition lacks the field is
  told how to add it. The new labels are reviewed like any idea. An idea, its versions and
  everything recreated from it are one **family** (`ideaFamilies`): the near-copy check never
  compares an idea with its own family or with the templates made from it (`similarityOthers`), so
  an approved idea no longer counts as a copy of its own template either.
- **Tests for recreating:** `src/admin/templateIdeas.test.ts` (the request's idea, families),
  `src/admin/ideaReview.test.ts` (the bottles offered, what an idea is compared with),
  `src/studio/shopInbox.test.ts` (Claude Code's side, new work), `e2e/admin.spec.ts` ("an approved
  idea is recreated for the bottles ticked").
- **Tests:** `src/admin/templateIdeas.test.ts` (reading, refusing broken fields, writing,
  decisions, size groups, the Admin API calls); `src/admin/ideaReview.test.ts` (the offered
  bottles, resized bottles, titles, a request's ideas, the texts); `e2e/admin.spec.ts`, "template
  ideas" (a request at the bottle's size and the bottle's own ideas; no ideas without a label size;
  checks, previews and approving onto two bottles with exactly the shop's calls, and no request
  outside the admin's own files; a revision and a rejection need a comment; without the
  definitions, how to set them up).
- **Assumptions:** at most 3 ideas per request and label size, a brief of at most 1,000
  characters, at most 250 entries of each definition read.
- **Claude Code's side** (step 4): the label studio's shop mode ([design-studio spec](design-studio.md),
  "Shop mode"; setup: `design-studio/SHOP-SETUP.md`).
