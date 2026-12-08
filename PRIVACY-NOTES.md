# Privacy notes

What the Wine Label Designer does with data, for the project owner, for whoever hosts the app, and as a basis for a privacy notice. These are technical facts about the app, not legal advice.

## Summary

- The app runs **entirely in the browser**. There is no backend, no database and no user account.
- **Nothing the user enters or uploads leaves the device.** Photos, texts, designs and PDFs are processed in the browser's memory. Downloads are saved on the device. The one exception: embedded in a shop, a saved personalised label is sent to the shop with the theme's "Add to cart" (see "Embedded in a shop").
- The browser loads **only the app's own static files** (HTML, JavaScript, CSS, fonts, small images) from the same server. There are no requests to other servers: no CDN, no Google Fonts, no analytics, no error reporting.
- **No cookies.** The only thing ever stored is the UI language (`de` or `en`) in `localStorage`, and only after the user uses the language switch.

An automated test checks this on every change: `e2e/privacy.spec.ts`. It runs the full flow and fails on any request to another origin, any request that sends data (method other than GET, a request body, or a query string), and any request whose URL or headers contain the user's text or file names. It also checks for cookies, WebSockets, service workers, IndexedDB, and anything in `localStorage` or `sessionStorage` other than the language.

## Data the app processes

| Data                                                                 | Where it comes from           | What the app does with it                                                                                                                                                                | Where it is kept                                                           | How long                                                       | Leaves the device?                                                              |
| -------------------------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **Photos and images** (PNG, JPEG, WebP)                              | The user picks a file         | Checks the file type by its content, decodes it, and re-encodes it on a canvas. This **removes EXIF data, including GPS location, camera and date**. The file name is shown in messages. | Browser memory, as part of the design                                      | Until the tab is closed, reloaded, or the image is deleted     | No                                                                              |
| **Label texts**                                                      | Typed by the user             | Shown on the label, in the 3D preview and in the PDF                                                                                                                                     | Browser memory                                                             | Until the tab is closed or reloaded                            | No                                                                              |
| **The design** (layout, texts, images, label size, template, bottle) | Made in the editor            | Edited, with undo history                                                                                                                                                                | Browser memory                                                             | Until the tab is closed or reloaded (there is **no autosave**) | No                                                                              |
| **Design files** (`.json`)                                           | "Save design" / "Open design" | Saving creates a file download; opening reads a file the user picks and checks it                                                                                                        | On the device, where the user saves it                                     | As long as the user keeps the file                             | No (it may contain the user's photos and texts; the user decides where it goes) |
| **PDF files** (label, calibration page)                              | "Download PDF"                | Created in the browser with pdf-lib. Metadata contains only a title and the app name: no author, no user name.                                                                           | On the device                                                              | As long as the user keeps the file                             | No                                                                              |
| **UI language** (`de` or `en`)                                       | The language switch           | Shows the interface in that language. Stored only after the user uses the switch.                                                                                                        | `localStorage`, key `wine-label.language`, on this device and browser only | Until the user clears site data                                | No                                                                              |
| **Browser language list** (`navigator.languages`)                    | The browser                   | Picks German or English on the first visit                                                                                                                                               | Not stored                                                                 | —                                                              | No                                                                              |
| **Browser capabilities** (WebGL, rendering speed)                    | The browser                   | Decides between the 3D and the flat preview                                                                                                                                              | Not stored                                                                 | —                                                              | No                                                                              |

## What the app does not use

- Cookies, `sessionStorage`, IndexedDB, Cache Storage, service workers
- Analytics, tracking, telemetry, error reporting, A/B testing
- Third-party fonts, scripts, styles, images or embeds (everything is self-hosted)
- Camera, microphone, location, clipboard or notification permissions
- `fetch`/XHR calls to any API, `sendBeacon`, WebSockets

## Network requests

The browser requests only these files from the server that hosts the app, always with `GET` and without any user data:

- `/` (`index.html`)
- `/assets/index-*.js` and `/assets/index-*.css` (the app)
- `/assets/BottlePreview-*.js` and `/assets/renderLabel-*.js` (3D preview, loaded right after the editor appears)
- `/assets/exportPdf-*.js` (PDF export, loaded on the first download)
- `/assets/*.ttf` (each font only when a label uses it)
- `/assets/*.png` (template thumbnails)

Images the user adds and files the user downloads use `data:` and `blob:` URLs. They exist only in the browser's memory and are never sent anywhere.

## Embedded in a shop (Shopify)

When the app is embedded in a shop page (see README, "Embedding in a shop page"), the same guarantees hold, with one difference decided by the project owner (AGENTS.md): the app's own files may come from the **shop's domain** and from **Shopify's CDN**, which hosts the files of the app's theme extension. Still only `GET` requests for the app's files, and never any user data. `e2e/embed.spec.ts` checks this with a fake shop and CDN.

- The app reads its settings (language, bottles, the product's bottle) from the page itself. It sends nothing back.
- It does not change the shop page's title or language, and it **stores nothing**, not even the language (it follows the shop's language).
- **The shop is a separate data controller for its own page.** Shopify and the theme can set cookies, run analytics and log visits on the product page. That is outside the app and must be covered by the shop's own privacy notice. The app's statements here cover only what the app does.
- **Order upload** (decided by the project owner on 2026-11-29, changed to the theme's own form on 2026-11-30, AGENTS.md): see below.

### Order upload (personalised label)

Only in the embedded app: "Save label" in the popup attaches the label's print PDF and its design file to the theme's product form, and the theme's own "Add to cart" sends them (the design file since 2026-12-07, AGENTS.md "Order upload"). This is the **only** time user data leaves the browser, and only after the shopper saved a label and clicked the theme's button. The app itself sends no request. These are technical facts for the shop's privacy notice, not legal advice.

| What is sent                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | To where                                                                                                                                                                                                                                                    | When                                                                   | What is not sent                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------- |
| The label's **print PDF**, with everything on the label: texts and **photos** (as pictures, photos without EXIF/GPS data). Its **design file**: the same texts and photos (the photos as stored in the design, without EXIF/GPS data), the layout, the label size, the template and the bottle, and a random **design ID** that identifies the design, not the shopper. The design ID and the template's id also as separate properties. With them, what the theme's form sends anyway (the variant, the quantity). | The theme's product form sends them to the shop's own cart, on the shop's domain (Shopify), as the line item properties `Label PDF` (file name `wine-label.pdf`), `_Label design` (file name `wine-label-design.json`), `_Design ID` and `_Label template`. | When the shopper clicks the theme's "Add to cart" after saving a label | File names of photos, the UI language, anything about device or user |

- **Notice first:** a short notice in the block below the variant picker, and the full notice in the popup before "Save label" (linked to the button), say that the print PDF and its design file, including any photos, are sent to the shop and stored there.
- **Only with the personalised variant:** with any other variant, the app's fields are disabled, so neither the PDF nor the design is sent.
- **Hidden from the shopper, not secret:** Shopify hides properties whose names start with `_` from the shopper (cart, checkout, thank-you page, emails; tested on 2026-12-08) and shows them to the shop owner at the order. The design file's link works for anyone who has it, like the PDF's.
- **What Shopify does with it:** Shopify stores the PDF and the design file on its CDN (`cdn.shopify.com/s/files/…/uploads/<random>.pdf` and `….json`) and puts the links on the cart item. The links reach the order. A Flow workflow in the shop copies both into the shop's Files library as `order-<number>-label.pdf` and `order-<number>-design-<design ID>.json`.
- **Who can open it:** anyone who has the link, without signing in. The link is long and random, so it cannot be guessed, but it is not protected. Files in the Files library work the same way. See "Risk: public links" below.
- **Deletion** (tested on 2026-12-08, on an open and on a fulfilled order): at the order, Shopify's **Delete** link next to a file property deletes that upload. Within about 5 minutes the file and its CDN copy are gone (the link returns 404). The PDF and the design file each need their own Delete; the copies in Files are deleted in Content → Files. So the shop can meet a deletion request (GDPR Art. 17) for an order's label files. This matches a reply that speaks for Shopify on its [developer forum](https://community.shopify.dev/t/line-item-property-image-files-persistence/35939) (August 2026): deleting the property at the order removes the uploaded file. Not clear yet: whether deleted files stay in Shopify's backups. Shopify's [help page on customer data requests](https://help.shopify.com/en/manual/your-account/privacy/processing-customer-data-requests) says nothing about backups or uploaded files; "Erase personal data" erases personal data such as the name and address, and the order history stays. Asked in the shop's Shopify Support ticket. The first test, on 2026-11-29, found the link still open 30 minutes after removing the property; that file is gone by now (SHOPIFY-ORDER-TEST.md, "Follow-up").
- **Abandoned carts:** the PDF and the design file are uploaded when the label is added to the cart, not when the order is placed. If the shopper never orders, the upload still stays on Shopify's CDN, and there is no order with a Delete link for it. Shopify has no lifetime or automatic deletion for these uploads, and deleting at the order "doesn't cover … uploads that never reach a completed order" (a reply that speaks for Shopify on its [developer forum](https://community.shopify.dev/t/line-item-property-image-files-persistence/35939), August 2026). So the shop **cannot delete them**: they stay online behind their unguessable links. A Flow workflow cannot delete them either: Flow can notice that a known customer abandoned a cart, but [`fileDelete`](https://shopify.dev/docs/api/admin-graphql/latest/mutations/fileDelete) works only on the Files library, and no API removes a line item property or its upload. The shop's privacy notice should say so; Shopify's suggestion (the app's own storage with automatic deletion) needs a server of our own, which AGENTS.md rules out.
- **Roles:** the shop is the controller for the order and the uploaded PDF and design file; Shopify processes it for the shop under Shopify's terms (including its data processing addendum). Legal basis, retention period and the wording of the shop's privacy notice are for the shop and its data protection advisor to decide.
- **Tested:** `e2e/embed.spec.ts` checks in a fake product page that nothing leaves the browser when the label is saved; that the theme's "Add to cart" then sends one `POST` to the shop's own `/cart/add.js` with the personalised variant, the PDF, the design file, its design ID and template, without photo file names; that another product's form gets nothing; that the original label is sent without the PDF; and that every other request still follows the rules above.

## Risk: public links

Until they are deleted, the label's files (the cart uploads and their copies in Files) open for anyone who has the link, without signing in. The links are long and random, so they cannot be guessed and are not listed anywhere, but they are not protected: shop staff, apps with access to orders, Flow, and anyone a link is passed on to can open them. The `Label PDF` link is also shown to the shopper (cart, thank-you page), so it is in their browser history. A label can hold personal data: names, and photos of people. This is how Shopify stores every file uploaded through a cart line item property; no setting makes these files private.

Measures without a server of our own (a technical assessment for the shop and its data protection advisor, not legal advice):

1. **Delete after printing.** A fixed retention period, for example the label files deleted a set number of days after shipping, with the steps under "Deletion" above. This is the biggest lever: a deleted file cannot leak.
2. **Delete the Files copies automatically.** A Flow workflow could delete them some days after fulfilment (`fileDelete`). Not built yet. The cart uploads still need the Delete link at the order, unless Shopify offers an API for them (asked in the Support ticket).
3. **Say it in the shop's privacy notice:** where the files are stored (Shopify), who can open them, how long they are kept, and that they are deleted after the order.

What would really solve it is private storage, where a file opens only after signing in. That needs a server of our own (an app backend with protected storage), which AGENTS.md rules out ("Fully client-side"); changing that is the project owner's decision. Recommendation (2026-12-08): measures 1 and 3 now, and a data protection advisor confirms them before the real shop goes live. The project owner noted on 2026-12-08 that the uploads will probably have to go to private storage of our own later; no priority now. That would need a server of our own and a change to AGENTS.md, decided by the owner.

## Hosting

The app is static files only, so it can run on any web server or static host. **The host itself can see what any web server sees**: the visitor's IP address, the time, the requested file names and the browser's User-Agent, usually in access logs. The app cannot control this. Whoever operates the site should:

- choose a host and log retention that fits their privacy notice,
- not add analytics, tag managers, CDNs for fonts or other third-party scripts to `index.html`. That would break the guarantees above, and the privacy test would fail.

## For a privacy notice

Points the operator can rely on when writing the site's privacy notice (to be reviewed by whoever is responsible for data protection):

- No personal data is collected, transmitted to the operator or shared with third parties by the app.
- Photos are processed locally, and their metadata (including location) is removed.
- One functional setting (the UI language) is stored in the browser's local storage, on the user's request, and never transmitted.
- Server access logs, if any, are kept by the host.
