# Shopify design upload test

Step 1 of the saved designs plan (agreed by the project owner on 2026-12-07): when the shopper saves a personalised label, the popup attaches **the label's design file** to the theme's product form, next to the print PDF, with its **design ID** and the **template** it started from. The order then holds the design, so the shop can open it again for a reorder or a change, and later steps can list it in the customer's account. The wish list planned for later is not part of this test.

The PDF already travels this way (SHOPIFY-FORM-TEST.md and SHOPIFY-ORDER-TEST.md in `docs/history`). This test checks what is new, in the development store, before any app code is written:

1. Does the theme's "Add to cart" send a **second file**, a **JSON** file, and does the shop accept it?
2. Do the **hidden properties** (names starting with `_`) reach the order, and where are they hidden: cart, checkout, emails, the customer's order page? The shop owner must still see them at the order.
3. Can **Shopify Flow** copy the design file into **Content → Files**, as it does the PDF?
4. Can a **storefront page read** the design file from Shopify's CDN (needed later for "Edit" from the customer's design list), and is it unchanged?
5. Optional: how large may the design file be, and is Shopify's 20 MB limit per file or per order line?

The test sends only generated test data: a test PDF and the built-in "Classic" template as the design. It has no user data. AGENTS.md ("Order upload") gets the new wording (approved by the project owner on 2026-12-07) only after this test, together with the app change.

## You need

- The development store `wine-label-wizard-store` with its storefront password.
- A product page of a product **without** the option "Label" (so the app's own label field stays out of the way). If every product has it, select **Original label**: then the app's field is switched off.
- Chrome or another desktop browser with developer tools.
- The script `shopify-test/design-upload-test.js` from this repository.
- Test payments with the Bogus Gateway (SHOPIFY-ORDER-TEST.md, Part 1: pay with card number **1**).
- An email address you can read, for the test order (Part 3 checks the order confirmation email).

## Part 1: both files into the cart (Horizon)

1. Open the store, enter the storefront password and **empty the cart**.
2. Open the product page.
3. Open the developer tools: **View** → **Developer** → **JavaScript Console** (Mac: `⌥ ⌘ J`). Type `allow pasting` first if Chrome asks for it.
4. In the console, click the **gear icon** and tick **Preserve log**, so the messages stay if the page moves to the cart.
5. Copy the whole file `shopify-test/design-upload-test.js`, paste it into the console and press Enter.
6. The console shows one line per product form, for example **"Form 1 of 2: fields added; the form's own data includes the PDF and includes the design."**, and then **"Ready. Design ID …, wine name "Test …""**. Write down the design ID and the wine name.
7. Click the theme's own **"Add to cart"** button.
8. Write down what the console shows: **"The theme sent … the PDF is included, the design is included"** and **"Shop's answer: HTTP …"**. If the answer is an error, copy its text: it is an important result. If neither line appears, the theme sent the form without a script (the page usually moves to the cart): write that down.
9. Paste the **Check** line the script printed into the console and press Enter. Write down the columns **pdf**, **design**, **id** and **template**: `design` should be a `https://cdn.shopify.com/…/uploads/….json` link, `id` the design ID from step 6 and `template` `classic`.

If the shop refuses the JSON file (step 8 shows an error, or `design` is empty): empty the cart, reload the page, open the script, change `const DESIGN_TYPE = 'json';` to `const DESIGN_TYPE = 'text';`, paste the changed script and repeat steps 6 to 9. Don't save the change in the repository. Write down whether the `.txt` file works.

## Part 2: what the shopper sees

1. Open the **cart page**. Is **Label PDF** shown at the item? Are **\_Label design**, **\_Design ID** or **\_Label template** shown anywhere (also check the cart drawer, if the theme has one)? Write down what you see.
2. Go to **checkout**. Does the order summary show any of the three hidden properties? (Don't pay yet if you still want to look; you can pay in Part 3.)

## Part 3: the order

1. Pay with the test card **1**. Use the email address you can read.
2. On the **thank-you page** (order status page): are the hidden properties shown?
3. In the **order confirmation email**: are the hidden properties shown? Is **Label PDF** shown?
4. Admin → **Orders** → the new order: are **all four** properties shown at the line item (Label PDF, \_Label design, \_Design ID, \_Label template)? The shop owner needs to see them here.
5. Optional, if the store uses customer accounts: sign in as that customer (the account page sends a code to the email address) and open the order. Are the hidden properties shown?
6. Copy the **\_Label design** link from the order. Open it in a **private window**. Does it open (or download), and does it start with `"format": "fonsultancy-wine-label"`?

## Part 4: Flow copies the design into Files

A second, separate workflow, so the PDF workflow stays as it is.

### Create the workflow

1. Open **Flow** → **Create workflow** → **Create custom workflow**.
2. **Select a trigger** → **Order created**.
3. Click **+** → **Condition**: _Order → Line items → Custom attributes → Key_ **is equal to** `_Label design`, with **at least one of** the line items. If Flow does not offer keys starting with `_`, write that down: it is an important result.
4. On the **Then** path: **+** → **Action** → **Send Admin API request** → mutation **fileCreate**.
5. In **Mutation inputs**, select everything (**⌘ A**) and delete it, including Flow's example block (it can hide below the visible part of the field). Paste the text below, from `{%- assign` to the last `}`, without the lines with three backticks. If Part 1 only worked with the `.txt` file, change `.json` at the end of `filename` to `.txt`.

   ```liquid
   {%- assign design_url = "" -%}
   {%- assign design_id = "" -%}
   {%- for lineItems_item in order.lineItems -%}
     {%- for customAttributes_item in lineItems_item.customAttributes -%}
       {%- if customAttributes_item.key == "_Label design" -%}
         {%- assign design_url = customAttributes_item.value -%}
       {%- endif -%}
       {%- if customAttributes_item.key == "_Design ID" -%}
         {%- assign design_id = customAttributes_item.value -%}
       {%- endif -%}
     {%- endfor -%}
   {%- endfor -%}
   {%- assign url_start = design_url | slice: 0, 2 -%}
   {%- if url_start == "//" -%}{%- assign design_url = design_url | prepend: "https:" -%}{%- endif -%}
   {
     "files": [
       {
         "originalSource": "{{ design_url }}",
         "contentType": "FILE",
         "filename": "order-{{ order.name | remove: '#' }}-design-{{ design_id }}.json",
         "alt": "Label design {{ design_id }} for order {{ order.name }}"
       }
     ]
   }
   ```

6. Name the workflow **Copy label design (test)** and click **Turn on workflow**. Write down any permissions Flow asks for.

### Run it

1. Repeat **Part 1** and pay (Part 3, step 1): a new test order with a new design ID.
2. Flow → **Copy label design (test)** → **Recent runs** → the newest run. Did it succeed? Copy any error, including `userErrors` from `fileCreate`.
3. Flow → the **PDF workflow** → **Recent runs**: did it still copy the PDF as before?
4. Admin → **Content** → **Files**: is `order-<number>-design-<design ID>.json` there, next to `order-<number>-label.pdf`? Copy its link (open the file → **Copy link**).

## Part 5: reading the design back

This is what "Edit" from the customer's design list would do later: the storefront loads the design file.

1. Back on a **product page of the store** (not the admin), open the console and paste the script again (it defines the check function; you don't need to add to the cart).
2. Paste the line below with the **Files** link from Part 4, step 4, and press Enter:

   ```js
   wldCheckDesign('PASTE THE FILES LINK HERE');
   ```

3. Write down what it says: **HTTP 200**, the **type**, the **wine name** (the one from Part 1, step 6). Or **"could NOT read it"** with the error: then the browser blocks reading the file from the shop's page, which matters for the later steps.
4. Do the same with the **original** `_Label design` link from the order (Part 3, step 6).
5. Download the Files copy and open it in the Wine Label Designer (the workshop, for example `npm run dev` in this repository → **Open design**). Does it open, with the test wine name on the Classic label?

## Optional: size limit

A real design file holds the photos too, so it can be about as large as the PDF (up to several MB).

1. In the script, set `PAD_MB` to `10` and run Part 1 (no order needed). Does it work?
2. Then `19` (the PDF and the design together are then about 19 MB). Does it work? If not, write down the error: then Shopify's 20 MB limit counts the whole order line, not each file.
3. Remove those cart items afterwards.

## Part 6: the other themes (optional)

The file field works as for the PDF, which already worked in Atelier and Dwell. If you have time: Admin → **Online Store** → **Themes** → **Atelier** → **⋯** → **Preview**, and repeat Part 1 and Part 2, step 1. The same for **Dwell**.

## Results

Fill in during the test.

| #   | Question                                                                     | Result                                                                                                    |
| --- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1   | Theme sends both files; shop's answer (HTTP status)                          | Yes: the theme sent both files to `/cart/add`; HTTP 200 (test runs A and B)                               |
| 2   | Cart item has `design` (`…/uploads/….json`), `id` and `template`             | Yes: `design` `…/uploads/….json`, `id` = the design ID, `template` `classic`                              |
| 3   | Only if JSON failed: does `.txt` work?                                       | Not needed: JSON worked                                                                                   |
| 4   | Cart page / drawer shows the hidden properties?                              | Cart page: Label PDF (and Papier) only, no hidden properties                                              |
| 5   | Checkout shows the hidden properties?                                        | No                                                                                                        |
| 6   | Thank-you page shows the hidden properties?                                  | No: Label PDF and Papier only                                                                             |
| 7   | Order confirmation email shows the hidden properties? Label PDF?             | No hidden properties; Label PDF not shown either (only the variant name)                                  |
| 8   | Admin order shows all four properties                                        | Yes (#1012): Label PDF, Papier, \_Label design, \_Design ID, \_Label template                             |
| 9   | Customer account order page shows the hidden properties? (optional)          | Skipped                                                                                                   |
| 10  | Original design link opens in a private window, starts with `"format"`       | Yes: downloads, HTTP 200, `application/json`, starts with `"format": "fonsultancy-wine-label"`, unchanged |
| 11  | Flow offers the key `_Label design` in the condition                         | Not tested: both workflows run without a condition (see note 3)                                           |
| 12  | Flow run succeeded; `order-<number>-design-<ID>.json` is in Files            | Yes (#1014): `order-1014-design-49fdd80d-….json` in Files                                                 |
| 13  | The PDF workflow still copied the PDF                                        | Yes: `order-1014-label.pdf` in Files                                                                      |
| 14  | `wldCheckDesign` with the Files link: HTTP, type, wine name, or "could NOT"  | HTTP 200, `application/json`, 4064 characters, wine name "Test 2026-12-08T09-08": readable                |
| 15  | `wldCheckDesign` with the original link                                      | The same: HTTP 200, readable, identical to the Files copy                                                 |
| 16  | The Files copy opens in the designer with the test wine name                 | Yes: opens with the test wine name                                                                        |
| 17  | Largest design file that works next to the PDF (optional): 10 MB? 19 MB?     | Skipped                                                                                                   |
| 18  | Atelier / Dwell: both files in the cart, hidden properties hidden (optional) | Skipped                                                                                                   |

Tested by the project owner on 2026-12-08 in the development store (Horizon), with the test script and Flow workflow above.

Notes on the results:

1. **Test run A (#1011), variant "Original label":** the cart item had all four properties (HTTP 200), but the order arrived without their values: the admin showed none, and the PDF workflow failed with an empty `originalSource`. A label only ever comes with the personalised variant (the app leaves its field out for the original label, `src/embed/themeForm.ts`), so this does not affect the shop. The rows above come from the runs with **"Personalised label"**.
2. **Test run B (#1012), "Personalised label":** rows 1 to 10. The app's own `Label PDF` and `Papier` and the script's three hidden properties reached the order. #1013 was placed without the script (no design, so the design workflow failed with an empty `originalSource`).
3. **Test run C (#1014), "Personalised label":** rows 12 to 16 (design ID `49fdd80d-1e56-4a58-8e62-1ddf478fa3d1`, wine name "Test 2026-12-08T09-08"). The shop's PDF workflow has no condition, so the design workflow was made as a copy of it, also without one: both run on every order and fail harmlessly when the order has no label. The Flow setup in the README should get a condition (Key equal to `Label PDF` or `_Label design`).
4. **Side observation:** before test run C the Wine Label Designer block had disappeared from the product template in the theme editor (cause unknown; nothing in the app or the test removes blocks). Adding it again fixed it.

## After the test

- If the design reaches the order and Files: AGENTS.md ("Order upload") gets the approved wording, and step 1 is built (tests first): "Save label" attaches the design with its ID and template, the notice before "Save label" mentions the design, the design gets a stable ID (a new schema version), and the shop's Flow setup in the README gets the second workflow.
- If the shop refuses the JSON file, or Flow cannot copy it: the alternatives are explained to the owner before any code is written (for example the `.txt` file, or the design carried inside the label PDF as an attachment).
- The design file has the same known gap as the PDF: the original cart upload stays online behind its unguessable link (README, "Open issues"). Since 2026-12-08 the shop can delete both at the order (SHOPIFY-ORDER-TEST.md, "Follow-up").
- Remove the test items from the cart. Keep the test orders until the erasure test (SHOPIFY-ORDER-TEST.md, Part 5) is finished.
- Afterwards this file and its script move to `docs/history`, like the earlier tests (done on 2026-12-08).
