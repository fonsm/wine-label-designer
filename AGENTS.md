# AGENTS.md

Fixed decisions and working rules for this repository. Every contributor, human or AI agent, must follow them. Changing a decision here needs explicit approval from the project owner.

## Product

- **What:** a free, browser-based **Wine Label Designer** (MVP) by **Fonsultancy**.
- **UI languages:** German (`de`) and English (`en`). Every user-facing string goes through i18next. No hard-coded UI text.

## Privacy and architecture (non-negotiable)

- **Fully client-side.** No backend, no database, no user accounts.
- **No analytics, no tracking, no cookies.** This includes "anonymous" telemetry and error reporting services.
- **No user data leaves the browser.** Photos, text and designs are processed and stored locally only (memory, or browser storage if needed). The only exception is the order upload below.
- **No third-party requests at runtime.** Fonts, scripts, styles, icons and other assets are self-hosted and bundled. No CDNs, Google Fonts, or external embeds.
- Any change that adds a network request must be treated as a bug unless it loads the app's own static assets, or is the order upload below.
- **Shopify embedding** (decided by the project owner, 2026-11-25): when the app is embedded in a Shopify shop, its own static files may come from the **shop's own domain** and from **Shopify's CDN** (where Shopify hosts an app's theme extension files). No other origin. These requests are still only `GET` requests for the app's own files and must never carry user data. The standalone app stays same-origin only.
- **Order upload** (decided by the project owner, 2026-11-29; changed to the theme's product form on 2026-11-30; the design file added on 2026-12-07, after the test in the development store on 2026-12-08; the buyer's design list and the template counts added on 2026-12-08, after the test on 2026-12-09): in the embedded app only, when the shopper saves a personalised label in the popup, the label's print PDF and its design file are attached to the shop's own product form as the line item properties `Label PDF` and `_Label design`, with the design's ID (`_Design ID`) and the template it started from (`_Label template`). They leave the browser only when the shopper clicks the theme's "Add to cart" or "Buy it now", which send them to the shop's own cart. A Flow workflow copies the PDF and the design file into the shop's Files library. A Flow workflow also adds the design's ID, template, order number, the product's name and handle and the link to its design file in Files to the buyer's customer record (a customer metafield), for "My label designs", and counts the sales per label template. Nothing else leaves the browser; it is all within the shop's Shopify. This happens only after a notice that the label and its design file, including photos, will be sent to the shop. Nothing else leaves the browser: no other data. The standalone app stays fully local.
- **My label designs** (decided by the project owner, 2026-12-10 and 2026-12-14, after the test in the development store on 2026-12-13 and 2026-12-14): in the embedded app only, for buyers signed in to the shop's customer account (Shopify's accounts; the app has none of its own).
  1. **The page in the customer account** (a Customer Account extension of the app) reads and changes only the signed-in buyer's **own** customer metafields `wine_label.designs` and `wine_label.removed`, through Shopify's Customer Account API (scopes `customer_read_customers`, `customer_write_customers`; protected customer data Level 1 only, no name, email, address or phone). It also reads the shop's address (`shop.url`) to link to the product page. Nothing else is read, stored or sent.
  2. **"Use this design"** links to the product page with only the design's ID (`?design=<ID>`). The theme block looks the ID up in the signed-in buyer's own list. Only if it is there does the designer load that design file from the shop's Files: a `GET` request to the shop's domain or Shopify's CDN, without credentials, checked completely like "Open design". Without a sign-in, or for an ID not in the buyer's list, nothing is loaded.
  3. **"Remove"** takes the design off the buyer's list and puts its file names into `wine_label.removed`. A Flow workflow moves them to a shop-wide list (metaobject "Designs to delete"), empties the buyer's field and emails the shop owner. A daily Flow workflow adds older versions of a design 30 days after their order was fulfilled. The app's admin page finds these files by their exact name (`order-<number>-design-<ID>.json`), checks the order number and design ID, and deletes them (`fileDelete`) when the shop owner clicks. The page tells the buyer: "Removed. Your design will be deleted from our shop within a few days."
- **Template editor in the Shopify admin** (decided by the project owner, 2026-12-04): the shop owner edits the label templates in an admin page of the app (Shopify App Home, an iframe in the shop's admin). Only there, and only for the shop owner's own shop data: the page loads Shopify's App Bridge script from `cdn.shopify.com`, and reads and writes the shop's metaobjects (bottles, label templates, and since 2026-12-17 template requests and ideas) through Shopify's Admin GraphQL API with direct API access (`shopify:admin/api/…`). No other requests, no server of our own. The page is static and hosted on Cloudflare Pages; it sends the `Content-Security-Policy: frame-ancestors` header so that only Shopify's admin can show it. These exceptions never apply to the shop's storefront or the shopper's browser: the rules above stay unchanged there.
- **Template ideas** (decided by the project owner, 2026-12-17): the shop owner requests label ideas for bottles they choose, in the admin page, and reviews them there.
  1. **In the shop:** requests and ideas are entries of the metaobjects "Template request" and "Template idea" (Storefronts access off), read and written only by the admin page, under the rule above. No new request and no new access scope for the page; the storefront never reads them.
  2. **Claude Code makes the ideas:** the shop owner's own Claude Code, on their own computer, with their own Claude account. It reaches the shop through a custom app in that shop with metaobject access only: it reads the bottles (label size, shape, colours), the label templates with their sales counts, and the requests and earlier ideas with the shop owner's decisions, and writes the ideas back. Never customer, order or shopper data. What it reads goes to Anthropic as part of the shop owner's own use of Claude. Its access token stays on that computer: never in the repository, a log or a report.
  3. **The conversation about an idea** (decided by the project owner, 2026-12-19): the shop owner can write to Claude about an idea in the admin page, and Claude Code answers. The messages are fields of the "Template idea" entry, under 1. and 2.: the page writes them, the shop owner's Claude Code reads them and writes its answers back. The page never contacts Claude itself. A message decides nothing.
  4. **Only the shop owner's approval** in the admin page makes an idea a Label template. Each idea is made at exactly its bottles' label size.
  5. **"Last active"** (decided by the project owner, 2026-12-26): the shop owner's Claude Code notes on each "Template request" entry with work for it the time it last looked (the field `checked_at`, at most every 5 minutes), under 1. and 2.; the admin page shows it ("last active 2 minutes ago"). Only that time: no other data about the computer or its user.
- **Shop graphics** (decided by the project owner, 2026-12-04): each shop can have its own label graphics (SVG drawings), stored as "Graphic" metaobject entries with the file in the shop's Files. Three exceptions, only for these files:
  1. **SVG upload by the shop owner**, only in the admin page (never by shoppers). Every file is checked before it is uploaded: plain shapes only, no scripts, text, embedded images, links, styles or event attributes (`src/graphics/check.ts`).
  2. **The admin page uploads** these files through Shopify's staged upload (`stagedUploadsCreate`, `fileCreate`): the file goes to Shopify's upload target (Google Cloud Storage, as Shopify's upload service) and then into the shop's Files. The app asks for the `write_files` scope for this.
  3. **The storefront and the admin page load the shop's own graphic files** from Shopify's CDN (`cdn.shopify.com`) or the shop's domain: only `GET` requests, without credentials, never carrying user data. Each file is checked again when it is loaded (it can be replaced in the shop's admin) and refused if it breaks the rules; graphics are only ever drawn as images.

- **Photo styles** (decided by the project owner, 2026-12-17; see `docs/specs/editor.md`, "Photo styles"): a shopper can turn a photo on the label into a painted style (Udnie) or a black line drawing (Sketch and Ink, decided on 2026-12-18; Mosaic was left out on 2026-12-17, as its training picture could not be cleared) with an AI model that runs **only in the browser**; the photo never leaves the browser for it. Three exceptions, only for the style files (the runtime `onnxruntime-web` and the style models):
  1. **The admin page uploads** the app's own style files into the shop's Files when the shop owner clicks "Install", through Shopify's staged upload (`stagedUploadsCreate`, `fileCreate`; the existing `write_files` scope), like shop graphics.
  2. **The storefront loads a style's files only when a shopper first uses that style**, from Shopify's CDN (`cdn.shopify.com`) or the shop's domain: only `GET` requests, without credentials, never carrying user data. The standalone app and the admin page load them as their own static files.
  3. **Every style file is checked** against a SHA-256 hash built into the app before it is used, and refused if it does not match. A style is offered only where the browser has WebGPU.

  The styled picture is a normal image asset of the design, and the order upload above applies to it unchanged. Every model needs a `LICENSES.md` entry, and the picture each style was trained on must be cleared, before that style is offered.

- **Full-cover label** (decided by the project owner, 2026-12-19; planned, see `docs/specs/full-cover-label.md`): a second kind of personalised label that wraps all around the bottle, offered as a third value of the product's label option with its own price. Its left part, a **fixed panel** with the wine's mandatory details, is drawn by the app from the product's metafields (`wine_info.*`), which the storefront block reads through Liquid like the bottle: no new access scope, no new network request. The shopper designs only the right part and may change only the panel's colour. A design file records `labelKind` and the panel colour, never the panel's content, so a reorder always prints the product's current details. If a product's mandatory details are missing, the full cover is not offered. The order upload above applies unchanged, with one more line item property, `_Label kind`.

## Tech stack

| Purpose            | Tool                  |
| ------------------ | --------------------- |
| Language           | TypeScript (`strict`) |
| Build / dev server | Vite                  |
| UI                 | React                 |
| 2D label canvas    | Konva (`react-konva`) |
| 3D bottle preview  | Three.js              |
| Validation         | Zod                   |
| AI photo styles    | onnxruntime-web       |
| PDF export         | pdf-lib               |
| i18n               | i18next               |
| Unit tests         | Vitest                |
| End-to-end tests   | Playwright            |
| Linting            | ESLint                |
| Formatting         | Prettier              |

Do not add any dependency not on this list without asking first (see Rules).

## Image uploads

- **Allowed:** PNG, JPEG, WebP.
- **Blocked:** SVG and every other format. (The shop owner's own label graphics are the one exception: SVG, in the admin page only; see "Shop graphics" above.)
- Check the actual file content (magic bytes), not just the extension or the MIME type the browser reports.

## Print geometry

Label size, resolution, margins and bleed are **named constants** in one module. Never use them as magic numbers elsewhere. Calculate pixel sizes from millimetres and DPI. Do not hard-code them.

| Constant     | Value  | Status                            |
| ------------ | ------ | --------------------------------- |
| Label width  | 90 mm  | Assumption                        |
| Label height | 120 mm | Assumption                        |
| Export DPI   | 300    | Assumption                        |
| Bleed        | 3 mm   | Assumption (common print default) |
| Safe margin  | 3 mm   | Assumption (common print default) |

All assumptions must also be listed in `docs/specs/print-and-pdf.md`.

## Fonts and assets

- Only openly licensed fonts and assets (for example SIL OFL, Apache 2.0, MIT, CC0, CC BY).
- Every font and asset must have an entry in `LICENSES.md` with its name, source, license and attribution text, if attribution is required.
- An asset without a `LICENSES.md` entry must not be merged.

## Working rules

1. **Write tests first.** Write a failing test (Vitest or Playwright) before writing the code that makes it pass.
2. **Never delete, skip or weaken a test to make CI pass.** Fix the code instead. If a test itself is wrong, explain why and get approval before changing it.
3. **Ask before adding any dependency** that is not listed in the Tech stack. This includes dev dependencies.
4. **One small commit per feature.** Keep each commit focused, buildable and passing tests.
5. **State assumptions and keep going.** Write each assumption in the spec of its area (`docs/specs/`, see below) and continue. Stop and ask first only when a decision would be expensive to reverse (for example data formats, architecture, licensing, or anything affecting privacy).
6. Keep ESLint and Prettier clean. TypeScript strict mode stays on, and `any` needs a written reason.
7. **Specs per area** (decided by the project owner, 2026-12-15). How each area of the app works is written in `docs/specs/`, one file per area (index: `docs/specs/README.md`): the owner's decisions with their dates, what the app does and which tests check it, the assumptions still to confirm, and open questions. Read the spec of an area before working on it. A pull request that changes how an area works updates its spec in the same pull request. The README keeps only how to run, test and build the app, and the success criteria.
