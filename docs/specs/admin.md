# Template editor in the Shopify admin

The shop owner's admin page for bottles, templates and graphics.

## Template editor in the Shopify admin

The shop owner manages the label templates in an admin page of the Shopify app (decided by the project owner on 2026-12-04; rules in AGENTS.md, "Template editor in the Shopify admin"). Shopify shows it in an iframe in the shop's admin (App Home).

- **Build:** `npm run build:admin` makes `dist-admin/`, a static site (part of `npm run build`). It is separate from the standalone app (`dist/`), which is not deployed.
- **Upload:** Cloudflare → Workers & Pages → `wine-label-admin` → a new deployment with the folder `dist-admin` (its `_headers` file included). Then check under **Deployments** that the new one is **Production**: a direct upload can become a **Preview** (it happened on 2026-12-15), and the address keeps the old version. A Preview is made live with **⋯ → Promote to production**.
- **Hosting:** Cloudflare Pages, project `wine-label-admin` (`https://wine-label-admin.pages.dev`). `admin/public/_headers` sends `Content-Security-Policy: frame-ancestors https://*.myshopify.com https://admin.shopify.com`, so only Shopify's admin can show the page.
- **Shopify's data:** `src/admin/api.ts` calls the Admin GraphQL API with `fetch('shopify:admin/api/graphql.json')`. App Bridge (loaded first, from `cdn.shopify.com`, with the app's client id in `<meta name="shopify-api-key">`) signs these requests for the shop owner, so there is no token and no server of our own. The Shopify app enables it with `embedded_app_direct_api_access`.
- **The page in five tabs** (the project owner, 2026-12-20: "Currently it's not very user friendly"; the layout was shown as a clickable example and approved the same day): **Templates** (the start page), **Bottles**, **Ideas** (with the number of ideas that wait for a decision), **Orders** and **Settings** (`src/admin/AdminApp.tsx`). A message says after each action what was saved, and stays in view. The bottles and label templates are read once and shared by the tabs (`src/admin/useShop.ts`); the list of templates is read page by page, so a shop can have more than the 250 Shopify sends at once.
- **One gallery** ("Templates"; `src/admin/TemplatesPage.tsx`, `src/admin/families.ts`): every label template as **one card with all its label sizes**, the shop's own first, then the app's library (the occasion library and the built-in templates, without the empty label; docs/specs/templates-and-graphics.md) by occasion. The shop's **full-cover templates** (see "Full-cover templates" below) are cards too, one per entry, marked "Full cover", after the shop's own labels. Filters: **Offered on** (all, a bottle, or no bottle yet), **Occasion**, **Kind** (all, labels, full covers; the owner's decision of 2026-12-21), and the name. Each card names the bottles it is on. Its preview is drawn once it comes into view; the gallery's code is loaded separately.
  - **Offering:** a click on the picture opens the template's panel, with one line per bottle: **Take off** if it is on the bottle, **Offer** if it has a version of exactly the bottle's label size, **Recreate** if only the label's height differs (below), **Adjust** (in the designer) for another width. With ticked cards, a bar at the bottom offers them all on a bottle with one click and one change of its list. A bottle without a label size counts as 90 × 120 mm, as in the editor.
  - **Library templates** become normal "Label template" entries of the shop the first time they are offered, named in the page's language. A label the shop already has (the same size, elements and pictures, whatever its name) is linked instead of copied, so several bottles share one entry and its sales count; a change to it then shows on all of them. If the shop refuses one, the ones before it are added and the message says why; trying again makes no copies.
  - **Which sizes belong to one card** (assumption; Shopify stores no link between them, and no new field is needed): a library template by its content, or, once edited, by its name in either language; the shop's own templates by the same name in different sizes. Names every new template gets ("New template") never join, and a label is never hidden behind another one of the same name and size.
  - **Occasion:** the panel of a template of the shop has a choice of its occasion, saved at once in the field `occasion` of all its entries; buyers find it there in step 1 (docs/specs/templates-and-graphics.md, "Occasions"). A template that is only in the library shows the library's.
  - **Editing:** **Edit design** opens a template of the shop at its own label size; **Copy as new template** and **New template** ask for which bottle (it sets the label size).
- **Recreate for another bottle** (the project owner, 2026-12-20: "We need option to recreate a template in the Template library from one bottle to another"; `src/admin/RecreatePage.tsx`, `src/admin/recreate.ts`): the app lays a template out again for the bottle's label height, in the browser (`src/studio/resize.ts`, as the library's lower labels were made), from the nearest higher version it has. The page shows the original and the new version side by side and checks the new one: inside the safe area, texts large and clear enough, every text in its box. It names only what the new layout makes worse, and says when a picture became at least 10 % lower or higher (assumption: round things in it may look squashed). For each one: **Adjust** (opens the new version in the designer), **Ask Claude instead** (the request form, filled in; needs the two "Template ideas" definitions) or **Leave out**. **Save all** creates them as new templates and offers them on the bottle; **nothing is saved before that, and the originals stay unchanged**. A label of another width cannot be laid out by the app: the page says so. No new request kind and no new access scope.
- **Bottles** (`src/admin/BottlesPage.tsx`, `src/admin/order.ts`): each bottle with a small picture (since 2026-12-20, the project owner; `src/admin/bottlePicture.ts`: its shape in the shop's glass and capsule colours, with a blank label at its label size; none for a shape the app does not know), its label size and its templates **in the order buyers see them**: each with its place's number, dragged to another place with the mouse or moved with its arrows (one place left or right, to the front; also for keyboard and touch), **Edit** (the pencil; at the bottle's label size), or × to take it off after a confirmation (only the bottle's list changes; the template stays). **Add templates** leads to the gallery, **New template** to the designer, **Ask Claude for ideas** to the request form.
  - **Easier ordering** (the project owner, 2026-12-20): the templates are in rows instead of one line that ran out of view; the first 14, and all on request (assumption: two rows on a wide screen). **Show first** puts all templates of an occasion at the front with one click (the occasions as buyers see them in step 1); both parts keep their own order.
  - **At most 250 templates per bottle reach the buyers** (the project owner, 2026-12-20; before, 50): the theme block lists them with Shopify's `paginate`, which gives up to 250 (shopify.dev, "Metaobject limits", read on 2026-12-20). With more, the page says so.
- **Symbols** (the project owner, 2026-12-20; `src/admin/icons.tsx`, drawn here in the style of the editor's): a symbol alone only on the small buttons repeated at each template, with the action as accessible name and tooltip; everywhere else next to the text. A **×** takes something away or closes it and loses nothing; a **bin** is only for deleting for good (a rejected idea, the designs to delete). No button breaks a word, also in German (tested).
- **The designer** opens at the bottle's label size and with its shape (no bottle or size choice, no collar, no print download; the built-in templates and design files can be used as a start); **Save in the shop** writes the name and design to the "Label template" entry (`metaobjectUpdate`), or creates an entry and links it after the bottle's others (`metaobjectCreate`, then the bottle's `templates`). A design over 128,000 bytes (Shopify's JSON field limit) is refused with a message before it is sent. If the bottle refuses a new template (for example, its list field points to another definition), the entry is kept: the message names the field to check, and saving again links the same entry instead of creating another one.
- **Collar templates** (the owner's plan, 2026-12-05; in the "Bottles" tab, `src/admin/CollarTemplates.tsx`): a bottle whose field `collar` is true also lists its **collar templates** (entries of the metaobject "Collar template", linked in the bottle's list field `collar_templates`): **Edit**, **Remove from this bottle** (after a confirmation), **New collar template** and **Add existing collar template** (searchable by name). Without `collar`, the page says how to offer it. **Edit** opens the designer on the bottle's whole **collar sheet** (since schema version 8, see "The collar sheet"; with the shop's `collar_height`): band and seal as one shape, as printed and in real size, never shown larger than printed (the owner's decision of 2026-12-07, so it is not taken for larger than it is: at most its width in CSS millimetres, 96 px per inch, about real size on a screen; on a phone it fills the width), from 900 px wide with the layers and the properties left of it and the 3D bottle below it, the outside shaded, the cut not drawn, a faint dashed safety margin 1.5 mm inside it, the template's background colour as the paper, no bleed, no photo upload, texts at most 120 characters, no templates or design files; the 3D bottle shows the template on its collar. The background colour is chosen next to the name. The entry's `design` holds its own format, `fonsultancy-wine-collar` (`src/collar/templateFile.ts`; the former name `dl-school-wine-collar` is still read): `{ format, schemaVersion, background, seal, widthMm, heightMm, elements }`, checked before it is saved and when it is read; a label template is never taken for a collar template or the other way round. **Add existing collar template** marks templates made for another bottle's sheet with their size; they are centred on this bottle's sheet. The list's and the popup's pictures show each template as printed, on its sheet's shape (`src/collar/thumbnail.ts`).
- **Full-cover templates** (the owner's decision of 2026-12-19, [full-cover-label.md](full-cover-label.md) step 7; `src/admin/FullCoverTemplates.tsx`, `FullCoverTemplateEditor.tsx`, `fullCover.ts`): a bottle with any full-cover field (`full_cover_width_mm`, `full_cover_height_mm`, `full_cover_panel_width_mm`, `full_cover_templates`) also lists its **full-cover templates**: **Edit**, **Remove from this bottle** (after a confirmation) and **New full-cover template**. In the gallery (decided by the owner on 2026-12-21, instead of an "Add existing" button), a full-cover card's panel lists only the bottles whose full cover fits: **Offer** where its front size is the bottle's design area (it is linked in `full_cover_templates`), **Adjust** for another front size (the full-cover editor with the design as its start, fitted to the area), **Take off**, **Edit design** on a bottle of its size, and **Copy**; "New template" also offers "New full-cover template for" each such bottle. Ticked full covers are offered only where they fit; the others are named, to be adjusted (`src/admin/coverFamilies.ts`). They are entries of the metaobject "Label template" whose design is a full cover (`labelKind: "fullCover"`), linked in the bottle's list field `full_cover_templates`. The bottle's label lists, the gallery and the template ideas leave them out (`listAllTemplates`). If the bottle's full-cover size is incomplete or does not fit the bottle, the page says why and offers no new one. **Edit** opens the designer on the design area, with the fixed panel locked left of it, at the same scale, filled with the spec's sample wine (`src/fullCover/dummyWine.ts`, as a template is not tied to a product), in the template's panel colour, chosen in "Back of the bottle" like in the shop's popup; the 3D bottle shows the whole label. A new one starts empty with a white panel. The sample wine is never saved. Tests: `e2e/admin.spec.ts` ("full-cover templates"), `src/admin/fullCover.test.ts`, `src/admin/api.test.ts`.
- **Print an order again** (the owner's plan of 2026-12-08, after step 1 of the saved designs; in the "Orders" tab since 2026-12-20). **The normal way to print stays the order's own PDF** (the `Label PDF` link at the order, or `order-<number>-label.pdf` in Files); this is the backup when that PDF is missing, broken or looks wrong, for a reprint or a reorder, or after the bottle's collar height changed. The shop owner downloads an order's design file from Content → Files (`order-<number>-design-<design ID>.json`, see "Orders: the personalised label") and chooses it there. It is read and checked in the browser like "Open design" (format, version, every field, photos by their content), and the page shows its design ID and template. **The page finds the bottle by itself** (its shape first, then its label size, then the collar label if the design has one); the shop owner can choose another. **Download print PDF** makes the print PDF from the design (`src/admin/PrintFromDesign.tsx`, `src/admin/print.ts`), exactly as the order PDF (label size with bleed, the collar on page 2), with the chosen bottle's collar height; it is named after the design file (`…-print.pdf`). So the shop never has to trust the PDF that came with the order: a broken or altered one does not matter. If the design was made for another bottle or label size, the page says so and prints it as designed. Nothing is uploaded or stored; no new request and no new access scope.
- **Best-selling templates** (the owner's plan of 2026-12-08, saved designs step 2): the "Orders" tab ranks the Label templates by the labels sold, with the bottles that offer them and the date each was last sold (`src/admin/TemplateRanking.tsx`, `src/admin/ranking.ts`). The counts are the Label template fields `times_sold` (integer) and `last_sold` (date), which the shop's Flow workflow "Save label designs" adds to with each order; until it runs, the page says that no sales are counted yet. Counts start when the workflow is switched on. Only these fields are read (not the designs); no new request and no new access scope.
- **Designs to delete** (AGENTS.md, "My label designs", point 3): the "Orders" tab lists the design files the Flow workflows put on the list "Designs to delete" (metaobject entry `designs-to-delete`; see "My label designs"), with the reason (removed by the customer, or an older version) and the date. **Delete N files** asks first, then deletes exactly these files permanently (`fileDelete`) and takes them off the list (`src/admin/DesignsToDelete.tsx`, `src/admin/deletion.ts`). Only names in exactly the form `order-<number>-design-<design ID>.json` are accepted, and only a file whose name is exactly that is deleted (Shopify's search by file name also finds names that only start alike). The list is read again before it is written, so entries Flow added in the meantime stay. A listed file that is not found stays on the list, named, until the shop owner takes it off with **Take N names off the list**: a search that went wrong never leaves a file behind unnoticed. No new access scope (`write_files` also grants read access) and no new request.
- **Photo styles** (AGENTS.md, "Photo styles", point 1; docs/specs/editor.md, "Photo styles"): the "Settings" tab shows whether the style files (the runtime and the Udnie, Sketch and Ink models, about 28 MB) are in the shop's Files under their own names, and **Install** puts the missing ones there (`src/admin/PhotoStyleFiles.tsx`, `src/admin/styleFiles.ts`). Each file is the admin page's own copy, read and checked against its hash before anything is uploaded, then put into Files with Shopify's staged upload (`uploadToShopFiles`, shared with the shop graphics; the `write_files` scope). The runtime is uploaded gzipped (28 MB unpacked, over the 20 MB per file). A file already there is not uploaded again: Shopify would store a second one under another name, and the theme block finds the files by name. Then the shop owner switches on **Photo styles** in the theme block's settings. The template editor offers the styles from the admin page's own files. No new access scope.
- The app asks for `read_metaobjects`, `write_metaobjects` and `read_metaobject_definitions`.
- `e2e/admin.spec.ts` checks the built page with a stand-in for App Bridge and a shop that records what is saved: the gallery and its filters, offering templates on a bottle and taking them off, recreating, adjusting and asking Claude, the bottles and their order, editing and saving, a new template, removing one from a bottle, accessibility in every tab, collar templates (listed with a preview, created on the front area without photos, edited and saved back; none without `collar`), the message outside the admin, and that it loads only its own files and App Bridge.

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
  is refused before it is sent. A revision needs a comment; a rejection may have one (the owner, 2026-12-26; before, it needed one too). The requested bottles
  are grouped by label size (`sizeGroups`): bottles of the same size share their ideas, a bottle
  without a label size gets none. The bottles are read with their glass and capsule colours
  (`glass_color`, `capsule_color`, #rrggbb, otherwise none), for Claude Code's ideas.
- **Redesigned on 2026-12-26** (the owner: "For the user (Shopowner) it's not intuitive yet";
  decided: a redesigned tab, not merged into "Templates"). Before, the page listed the requests
  with every version of every idea as a long card, used several names ("ideas", "templates",
  "versions") and three similar buttons, and showed Claude's English texts on the German page.
  Now:
  - **One name everywhere:** the tab **Drafts** ("Entwürfe"), titled **Drafts from Claude**
    ("Entwürfe von Claude"); **Ask Claude for drafts** ("Entwürfe anfragen") from the tab, from a
    bottle in "Bottles" and from "Ask Claude instead". The shop's definitions keep their names.
  - **An inbox** (`src/admin/TemplateIdeasPage.tsx`, `src/admin/ideaInbox.ts`): **To review**
    first, the newest version of each draft that waits for the shop owner, as pictures like the
    "Templates" gallery; then **With Claude** (requests, new versions asked for, questions without
    an answer); then, folded away, **In your shop** (approved), **Discarded** and **Your
    requests**. A draft leaves "To review" once it is decided. For all bottles or one (a choice at
    the top; after a request for one bottle that bottle is chosen). Entries that cannot be read
    are named with the broken field. Without the two definitions, the tab says how to set them up.
  - **Each request's steps**, worked out by the page instead of Claude's note: **Sent → Claude is
    working on it → n drafts ready**, and the label sizes among its bottles that got no draft.
  - **Whether the shop owner's Mac is looking** (the owner, 2026-12-26, AGENTS.md "Template
    ideas"): under "With Claude", "Claude runs on your computer: last active n minutes ago" when
    it looked in the last 10 minutes (assumption), "Your computer was last active on …" after
    that, and a plain line without the field. Read from the optional field `checked_at` of the
    Template request entries with work for Claude (below).
  - **A draft opens in a side panel** (`src/admin/IdeaPanel.tsx`), as a template in "Templates"
    does: its bottles and label size, the large picture (as designed, or with long buyer texts),
    the check result, **Show on the bottle**, the description in the page's language (Claude
    writes it in German too, `de` in the details; older drafts show the English one), the shop
    owner's own words of the request, and the decision so far. Only the newest version is a
    picture in the inbox; its earlier versions are small pictures under **History**, to compare.
  - **Three actions** on the newest version: **Approve** ("Übernehmen", one click: the requested
    bottles of exactly its label size and its title; name, other bottles of that size and
    replace or keep both under **More options**); **Ask for changes** ("Ändern lassen", one field:
    "What should Claude change?", replacing "Feedback" and "Ask for a revision"); **Discard**
    ("Verwerfen", a reason is optional). A small **Ask Claude something** sends a question, which
    decides nothing. After approving, the panel says where the label is offered now ("Now offered
    on Riesling. You find it under "Bottles".").
  - **The request form in three steps** (`src/admin/RequestIdeas.tsx`): 1. what the labels are
    for: the occasions of the shop's step 1 as buttons ("More templates" left out) and the shop
    owner's own words, either or both (the brief is "Occasion: words"); 2. the bottles, each with
    its picture (bottles without a label size cannot be chosen); 3. how many drafts per label size
    (1 to 10, starting at 3). The page says what Claude will make ("2 drafts each for Riesling
    (90 × 120 mm) and Bordeaux (80 × 110 mm): 4 in all"). It creates an `open` request.
  - Tests: `src/admin/ideaInbox.test.ts`; `e2e/admin.spec.ts`, "template ideas" (the three steps,
    one-click approving, changes and discarding, the newest version and its history, the Mac's
    last look, questions, accessibility).
- **Checked and drawn here** (`src/admin/ideaCheck.ts`), one draft after the other, those to
  review first: the studio's hard checks at the draft's label size, against the built-in
  templates, the shop's templates and the other drafts; pictures refused; every text fits, also
  the long buyer texts. The failed checks in plain words with the technical messages below.
  **Show on the bottle**: the 3D preview on the first offered bottle's shape (assumption: with the
  built-in colours, not yet the shop's glass and capsule colours).
- **Deciding** (`src/admin/ideaReview.ts` for what is offered): only a draft that passes every
  check can be approved, and only onto bottles of **exactly its label size**: the request's
  bottles chosen, other bottles of that size offered; a requested bottle whose label size changed
  since is named, with the advice to ask for changes. **Approve** creates a Label template on the
  first chosen bottle, as "New template" does, links it to the others, and records the decision
  (`approved`, with the template). A bottle that refuses the link is named (offer it there under
  "Templates"); if only recording the decision fails, approving again records it without a second
  template. **Ask for changes** needs a text (or takes the last question), saved with the date
  for Claude; **Discard** may say why.
- **Improving an approved idea** (the owner, 2026-12-20, after the first chat: an approved design
  could only be changed by a new request): **Ask for a revision** is also offered on an approved
  idea's newest version. Its label stays in the shop unchanged until the new version is approved.
  Then the shop owner chooses: **Replace** (the default; assumption) saves the new version into the
  same Label template, which keeps its bottles, its place in their order, its occasion and its
  sales count; **Keep both** adds it as a second template, as for a new idea. Replacing is offered
  only if the shop still has the label, at the same label size; the page says so if the owner
  changed it in the designer since. Buyers' saved designs are copies and do not change. The same
  label recreated for other bottles stays as it is there. If a rejected new version is deleted, the
  approved one stays and counts as approved again (with the date of the revision; assumption).
  Tests: `ideaReview.test.ts` ("currentTemplate"), `templateIdeas.test.ts`, `shopInbox.test.ts`
  ("a new version of an approved idea"), `e2e/admin.spec.ts` ("an approved idea can be improved").
- **Conversation** (the owner, 2026-12-19: the feedback should look like a chat and stay;
  `src/admin/ideaChat.ts`, `src/admin/ChatThread.tsx`): in its side panel each draft shows its
  conversation with Claude, the shop owner's messages on the right, Claude's on the left.
  - **Ask Claude something** (before 2026-12-26: "Send message") discusses the draft and decides
    nothing: it can still be approved. It works for drafts of every status, on the newest version.
    **Ask for changes** makes a new version and follows the whole conversation; with an empty field
    it takes the last message as the comment.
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
  outside the admin's own files; a change needs a text, a discard may have a reason; without the
  definitions, how to set them up).
- **Assumptions:** at most 3 ideas per request and label size, a brief of at most 1,000
  characters, at most 250 entries of each definition read.
- **Claude Code's side** (step 4): the label studio's shop mode ([design-studio spec](design-studio.md),
  "Shop mode"; setup: `design-studio/SHOP-SETUP.md`).
