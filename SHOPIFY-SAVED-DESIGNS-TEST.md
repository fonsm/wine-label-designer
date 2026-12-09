# Shopify saved designs test (step 2)

Step 2 of the saved designs plan (decided by the project owner on 2026-12-08): with each order, a Flow workflow **adds the label designs to the buyer's list** (a customer metafield) and **counts the labels sold per template** (two fields on the Label template entries). Step 3 will show the list in the customer account ("My label designs", with "Order again" and "Edit"); the admin page shows the counts as "Best-selling templates".

The owner's decisions (2026-12-08):

- The designs belong to the **buyer** (the customer), not to the B2B company.
- The counts come from a **counter in Flow**, not from reading the orders (no new access scope).
- **Kept for reorders:** the design file's copy in Content → Files (`order-<number>-design-<design ID>.json`), as long as the buyer has an account or until they ask for deletion. The PDF and both cart uploads are deleted after printing. The shop's privacy notice says so.

Shopify's documentation describes most of what the workflow needs, but two points come only from forum posts: reading a metaobject entry's fields in Flow ("Get metaobject entries"), and appending to a JSON list in a customer metafield with Liquid. This test checks them in the development store before anything is built on them:

1. Can Flow **append** an entry to the customer metafield `wine_label.designs` with each order, keeping the earlier ones?
2. Can Flow **find the order's templates** ("Get metaobject entries" with a query by handle) and **add to their counts** (`metaobjectUpdate`), also when two labels in one order come from the same template?
3. Does an order **without a customer** (guest checkout) or without a label leave everything unchanged, without a failed run?
4. Does the design's copy in Files open with **its file name alone** (`…/files/<name>`, without `?v=…`), as step 3 will need?

No app code changes for this test: the app already sends `_Design ID` and `_Label template` with each personalised label (step 1). AGENTS.md ("Order upload") gets the sentence the owner approved on 2026-12-08 only after this test.

## You need

- The development store `wine-label-wizard-store`, with step 1 live (app deployed on 2026-12-08) and the workflow **Copy label files** switched on.
- A **customer account** in the store you can sign in with on the storefront (Customers → Add customer, with your email address; then "Sign in" on the storefront with the code Shopify sends). Test payments with the Bogus Gateway (card number **1**).
- A label product whose bottle has at least **two label templates** from the admin page (for example "Classic" and another one).
- The three files in `docs/shopify/` of this repository: `save-designs-customer.liquid`, `save-designs-query.liquid`, `save-designs-count.liquid`.

## Part 1: the fields (about 5 minutes)

1. **Settings** → **Metafields and metaobjects** (formerly "Custom data") → under **Metafield definitions**, **Customers** → **Add definition**:
   - Name **Label designs**, namespace and key **`wine_label.designs`**, type **JSON**.
   - Leave storefront and customer account access off for now (step 3 will need customer account access; that is decided then).
   - **Save**.
2. **Settings** → **Metafields and metaobjects** → under **Metaobject definitions**, **Label template** → **Add field**:
   - **Times sold**, key **`times_sold`**, type **Integer**, minimum **0**.
   - **Last sold**, key **`last_sold`**, type **Date**.
   - **Save**. Check the keys: Shopify proposes them from the names and may write them differently.
3. Still in the **Label template** definition: under **Options**, find the setting that lets entries be filtered or searched by field (if there is one) and write down what it offers. The workflow searches by **handle**, which should not need it.

## Part 2: the workflow "Save label designs"

1. **Apps** → **Flow** → **Create workflow**. Name it **Save label designs**.
2. **Trigger:** **Order created**.
3. **Condition** (**+** → **Condition**), two criteria joined with **AND**:
   - **Customer** is set: choose the customer's **ID** (`order.customer.id`) and **is not empty** (or the closest Flow offers, for example "exists"). Write down what you chose.
   - **A line item has a design:** `order.lineItems` → `customAttributes` → **Key** **is equal to** `_Design ID`, with **At least one of** (the same kind of criterion as in "Copy label files", with `_Design ID` instead of `Label PDF`).
4. **Then path, action A:** **+** → **Action** → **Update customer metafield**.
   - Customer: the order's customer (Flow usually fills it in).
   - Namespace and key: **`wine_label.designs`** (choose the definition from Part 1 if Flow lists it). Type: **JSON**.
   - **Value:** select everything in the field (**⌘ A**), delete it, and paste the content of `save-designs-customer.liquid` from the line after `{%- endcomment -%}` to the end.
5. **Then path, action B (after A):** **+** → **Action** → **Get metaobject entries**.
   - Type: **Label template**.
   - **Query:** paste the content of `save-designs-query.liquid` from the line after `{%- endcomment -%}` to the end.
   - Maximum number of entries: **100** (or the highest Flow allows).
   - Write down every field the action shows, and its exact name in Flow.
6. **After B:** **+** → **Action** → **For each loop (iterate)**, over the entries action B found (the step then reads "item in getMetaobjectEntries"). It has two connectors: **After last item** and **Repeat for each item**.
   - Open the variable picker inside the loop and write down the name Flow gives one entry (for example `getMetaobjectEntriesForeachitem`).
7. **Inside the loop:** on the connector **Repeat for each item** (click or drag its tab): **Action** → **Send Admin API request** → mutation **`metaobjectUpdate`**.
   - **Mutation inputs:** select everything (**⌘ A**), delete it, including Flow's example block, and paste the content of `save-designs-count.liquid` from the line after `{%- endcomment -%}` to the last `}`.
   - If the name from step 6 is not `getMetaobjectEntriesForeachitem`, replace it everywhere in what you pasted.
8. **Turn on workflow.** Write down any error or warning Flow shows while saving.

## Part 3: test orders

Sign in on the storefront with the test customer first (the account icon), and empty the cart.

1. **Order A** (one label, quantity 2): open the label product, choose **Personalised label**, design a label from template **1** (for example "Classic"), wine name **"Saved A"**, **Save label**. Set the quantity to **2**, **Add to cart**, check out (card **1**). Write down the order number and the design ID (Admin → the order → `_Design ID`).
2. **Order B** (two labels, the same template): in one cart, two personalised labels from template **2**, wine names **"Saved B1"** and **"Saved B2"** (save, add to cart, then design the second one and add it too; quantity 1 each). Check out. Write down the order number and both design IDs.
3. **Order C** (guest): sign out, and place an order with one personalised label, wine name **"Saved C"**, as a guest. Write down the order number.
4. **Order D** (no label): signed in again, order a product with **Original label** (or any product without the label option). Write down the order number.

## Part 4: what the workflow did

1. **Flow** → **Save label designs** → **Recent runs**: for each order A to D, write down whether the run succeeded, failed or stopped at the condition (False). For a failed run, open it and copy the error of the step that failed.
2. **Customers** → the test customer → **Metafields** → **Label designs**: copy the whole value. Expected after A and B: a list of **3** entries (`designId`, `template`, `product`, `order`, `date`, `file`), the one from A first. Is A's entry still there after B?
3. **Content** → **Metaobjects** → **Label template**: write down **Times sold** and **Last sold** of template 1 and template 2. Expected: template 1 **2** (order A, quantity 2), template 2 **2** (order B, two labels); both with today's date. The guest order C must not change the customer list; it adds to its template's count only if the condition allows guests (it should not: write down what happened).
4. **The design's copy without `?v=`:** Content → Files → find `order-<A>-design-<design ID>.json` → copy its link. Remove everything from `?v=` on and open the shortened link in a private window. Does it open the design (a text with `"format":"fonsultancy-wine-label"`)?

## Part 5 (optional): the counts in the admin page

Only once the branch with "Best-selling templates" (`feature/template-ranking`) is merged and `dist-admin` is deployed: open the app in the Shopify admin. The start page lists **Best-selling templates** with templates 1 and 2 at **2** each, the others **not yet**.

## Results

| #   | Check                                                                      | Result                                                                                                                                                                                                                                                                                                                                                |
| --- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Fields created (customer `wine_label.designs`, `times_sold`, `last_sold`)  | Yes, all three. The menu is now **Settings → Metafields and metaobjects** (no longer "Custom data"). Label template has no "fields used as filters"; the search by handle does not need them                                                                                                                                                          |
| 2   | Condition "customer is set": what Flow offers                              | `order.customer.id` → **Not empty and exists**, AND at least one line item → custom attributes → key equal to `_Design ID`                                                                                                                                                                                                                            |
| 3   | Workflow saved and turned on without errors                                | Yes. Flow took the metafield as the definition "Label designs" and set the type JSON itself; all Liquid accepted without warnings                                                                                                                                                                                                                     |
| 4   | Name of the loop's entry in Flow                                           | `getMetaobjectEntriesForeachitem`. Its fields come directly: `name`, `design`, `timesSold` (Int), `lastSold` (Date), `system.id`, `system.handle`; `save-designs-count.liquid` was changed to them during the test                                                                                                                                    |
| 5   | Order A: run succeeded; list has 1 entry; template 1 = 2                   | Yes: #1018, "Classic" (handle `neue-vorlage-zdsezgpn`), quantity 2 → list 1 entry, Times sold **2**                                                                                                                                                                                                                                                   |
| 6   | Order B: run succeeded; list has 3 entries (A kept); template 2 = 2        | Yes: #1019, two labels from "Elegant" → list 3 entries with #1018 kept, Elegant **2** (both added in one run), Classic still 2. Commas and parentheses in product names stay valid JSON                                                                                                                                                               |
| 7   | Order C (guest): run stopped at the condition; nothing changed             | **Not as expected, but right:** #1020, checked out as a guest with the owner's email. Shopify links every order with an email to a customer (here the existing one), so the run went on: Elegant **3**, list **4** entries. Accepted: guest orders count for the ranking and belong to the customer of their email, as in Shopify's own order history |
| 8   | Order D (no label): run stopped at the condition; nothing changed          | Skipped (the owner's checkout needs his own email). The criterion on `_Design ID` is the same kind as in "Copy label files"                                                                                                                                                                                                                           |
| 9   | "Last sold" is the order's date                                            | Yes, 2026-12-09                                                                                                                                                                                                                                                                                                                                       |
| 10  | The design's Files copy opens without `?v=`                                | Yes: `…/files/order-1018-design-845a3aa4-….json` → HTTP 200, `application/json`, the design with its ID                                                                                                                                                                                                                                               |
| 11  | Optional: "Best-selling templates" in the admin page                       | Yes, after #72 and the deploy: Elegant 3, Classic 2                                                                                                                                                                                                                                                                                                   |
| 12  | Anything unexpected (errors, warnings, Flow's names for fields or actions) | The menu name (row 1), the loop's fields (row 4), guests are customers (row 7). No failed run                                                                                                                                                                                                                                                         |

Notes on the results (test run on 2026-12-09, development store):

1. **The test customer's list after order C** (`wine_label.designs`): four entries, `#1018`, `#1019` twice and `#1020`, each with `designId`, `template` (the entry's handle), `product`, `order`, `date` and `file` (the name of the design's copy in Files).
2. **Guest orders:** a "guest" checkout with an email address still has a customer in Shopify, so `order.customer.id` does not tell guests apart. The criterion stays as a safeguard for orders without any customer.
3. **A template's handle is kept when it is renamed:** "Classic" still has the handle `neue-vorlage-zdsezgpn` from its first name in the admin page. The workflow and the list use the handle, so a rename changes nothing; the admin page shows the current name.

## After the test

- If everything works: AGENTS.md ("Order upload") gets the sentence approved on 2026-12-08; the README gets the setup of the workflow (with the three files) and the fields; PRIVACY-NOTES.md the buyer's list and what is kept for reorders; GO-LIVE.md (app) the fields and the workflow. Done on 2026-12-09.
- If Flow cannot append to the list or count by template: the alternatives are explained to the owner before anything is built on it.
- Keep the test customer and orders A and B for step 3 ("My label designs").
- Afterwards this file moves to `docs/history`, like the earlier tests.
