# Shopify "Designs to delete" test (step 3, part 1)

The first part of "My label designs" (AGENTS.md, "My label designs", point 3; README, "My label designs"): two Flow workflows collect the design files that must be deleted on a shop-wide list, **"Designs to delete"**. The app's admin page will delete them later (part 2); this test only checks that the list fills correctly. Flow cannot delete files itself (docs/history/SHOPIFY-MY-DESIGNS-TEST.md, row 14).

- **"Collect removed designs":** when a buyer removes a design in "My label designs", its file names land in the customer field `wine_label.removed`. The workflow adds them to the list, emails the shop owner and empties the field.
- **"Collect older versions":** daily. A design ordered again has an older file; it goes on the list 30 days after its order was fulfilled. The latest version always stays.

**The list:** one metaobject entry (type `designs_to_delete`, handle `designs-to-delete`) with a JSON field `files`: `[{"file":"order-1022-design-….json","reason":"removed","date":"2026-12-14"}, …]`. Only file names: no customer, no name, no email.

The workflow code is in `docs/shopify/designs-to-delete-*.liquid`.

## You need

- The development store with the test customer from step 3. Its field **Removed label designs** (`wine_label.removed`) still holds the two files removed in the step 3 test (#1022 and #1021).
- Nothing from the app: no `npm run dev`.

## Part 1: the metaobject definition (5 minutes)

1. **Settings** → **Metafields and metaobjects** → **Metaobject definitions** → **Add definition**.
2. Name **Designs to delete**. Check the **type** below the name: it must be **`designs_to_delete`** (change it if Shopify proposes something else).
3. **Add field**: name **Files**, key **`files`**, type **JSON**.
4. **Storefronts** access: off. Leave "Active-draft status" and the other options off.
5. **Save.** Do not add an entry: the workflows create it.

## Part 2: "Collect removed designs" (15 minutes)

1. **Flow** → **Create workflow**, name **Collect removed designs**.
2. **Trigger:** **Customer updated**; under "Fields changed" choose **`metafield(key: 'removed', namespace: 'wine_label').value`** (as in the step 3 test).
3. **Condition:** **customer** → **removedLabelDesigns** (Flow offers the field by its name) → **value** · **Includes** · `.json`. (When the workflow empties the field, it starts again; this condition stops it.)
4. On the **Then** path: **Get metaobject entries**: type **Designs to delete**; query **`handle:designs-to-delete`**.
5. **Directly below** "Get metaobject entries" (its **+**): **Send Admin API request** → mutation **`metaobjectUpsert`**. In **Mutation inputs**, delete everything (⌘ A) and paste the code from `docs/shopify/designs-to-delete-removed.liquid` (from the line after the comment). Check that nothing of Flow's example is left after the last `}`: two JSON blocks fail with "Mutation input evaluated to invalid JSON". (If the action is not below "Get metaobject entries", Flow says `"getMetaobjectEntries" is invalid`.)
6. Below it: **Send internal email** to the shop's address. Subject: `Label designs to delete`. Body: `A customer removed label designs. Delete their files in the app's admin page (Apps → Wine Label Designer → Designs to delete) within a few days: {{ customer.removedLabelDesigns.value }}`
7. Below it: **Update customer metafield**: **Customer** exactly `{{ customer.id }}` (left empty, Flow takes a wrong "default customer" from the previous step's answer); metafield **Removed label designs** (`wine_label.removed`); value **`[]`**.
8. **Turn on workflow.**

**Run it:** **Customers** → the test customer → **Metafields** → **Removed label designs**: the value is `["order-1022-design-ff02686e-….json","order-1021-design-9aeba48e-….json"]` (or the other way round). **Swap the two names** (cut the second one with its quotes and put it first, the comma between them), then **Save**. A real change starts the trigger; a JSON value with only an extra space may count as unchanged.

Check:

- **Flow** → **Recent runs**: one run of **Collect removed designs** that went through all steps, and **one more** that stopped at the condition (after the field was emptied).
- The email arrived, with both file names.
- **Removed label designs** of the test customer is now **`[]`**.
- **Content** → **Metaobjects** → **Designs to delete**: one entry, **designs-to-delete**, with **Files**: two entries, `"reason":"removed"`, today's date.

**Run it again** (this checks that the list grows and skips names already on it): set the customer's **Removed label designs** to `["order-1022-design-ff02686e-76e2-4a36-886b-4fe49b570bf1.json","order-1020-design-aa0a2223-4174-41a2-8129-6b243b6f77ac.json"]` and **Save**. Expected: the list now has **three** entries (#1022 only once, #1020 new), the field is `[]` again.

Afterwards, take the #1020 entry off the list again: open the entry, delete `{"file":"order-1020-…","reason":"removed","date":"…"}` with its comma, **Save** (#1020's design was not really removed; Part 3 needs it).

## Part 3: "Collect older versions" (20 minutes)

**Make an older version:** a design ordered twice.

1. **Content** → **Files** → `order-1020-design-aa0a2223-….json` → download it.
2. On the storefront, signed in as the test customer: the label product → **Design label** → **Open design** → choose the downloaded file. The design keeps its ID.
3. **Save label** → **Add to cart** → order. Write down the order number (#1023?).
4. **Orders** → **#1020** → **Mark as fulfilled** (fulfil all items).
5. The test customer's **Label designs** now has two entries with `"designId":"aa0a2223-…"`: #1020 and the new order. #1020's file is the older version.

**The workflow:**

1. **Flow** → **Create workflow**, name **Collect older versions**.
2. **Trigger:** **Scheduled time**: every day, at a time **5 minutes from now** (for the test). Check the **time zone**: the development store proposed Eastern Time; choose the shop's own (for example Berlin or Netherlands Time).
3. **Get order data**: **advanced query**: the code from `docs/shopify/designs-to-delete-orders-query.liquid` (from the line after the comment). Maximum number of orders: the highest Flow offers.
4. Below it: **Get metaobject entries**: type **Designs to delete**; query **`handle:designs-to-delete`**.
5. Below it: **Send Admin API request** → **`metaobjectUpsert`**; **Mutation inputs**: the code from `docs/shopify/designs-to-delete-older.liquid`.
6. **For the test only:** in the pasted code, change `{%- assign latest_s = now_s | minus: 2592000 -%}` to `{%- assign latest_s = now_s | minus: 0 -%}`. Then an order fulfilled today counts as "30 days ago".
7. **Turn on workflow** and wait for the scheduled time.

Check:

- **Recent runs**: **Collect older versions** ran and went through all steps.
- **Designs to delete** now also has `{"file":"order-1020-design-aa0a2223-….json","reason":"older version",…}`. The new order's file (the latest version) is **not** on the list.

**After the test:** in the workflow, change `minus: 0` back to **`minus: 2592000`**, set the time to a quiet hour (for example 03:00), and **Save**. Keep both workflows: they are the real ones.

## Results

| #   | Check                                                                                 | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Definition **Designs to delete** with type `designs_to_delete` and field `files`      | Yes: **Designs to delete**, type `designs_to_delete`, field **Files** (`files`, JSON), Storefronts off                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2   | The condition (value **Includes** `.json`) can be set up as described                 | Yes, simpler than described: Flow offers the field by its name, **customer** → **removedLabelDesigns** → **value** · **Includes** · `.json`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 3   | First run: list created with two "removed" entries; email with both names; field `[]` | Yes (2026-12-14): **Files** = `[{"file":"order-1022-design-ff02686e-….json","reason":"removed","date":"2026-12-14"},{"file":"order-1021-design-9aeba48e-….json","reason":"removed","date":"2026-12-14"}]`; email "Label designs to delete" with both names; the customer's field `[]`. Run: 4 actions completed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 4   | The second start (field emptied) stopped at the condition                             | Yes: a second run right after, "None" (stopped at the condition)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 5   | Second run: three entries, no name twice                                              | Yes: #1022 and #1020 sent; **Files** = #1022, #1021, #1020, each once (#1020 added at the end). The list is one entry ("Designs To Delete", added by "Flow Platform"); the names are inside its field **Files**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 6   | An older version made (order number); #1020 fulfilled                                 | Yes: #1020's design file opened in the popup ("Open design") kept its ID; ordered again as **#1023** (2026-12-14), so the list has `aa0a2223-…` twice (#1020, #1023). #1020 marked as fulfilled                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 7   | "Collect older versions": #1020's file on the list, the latest version not            | Yes (2026-12-15, test version `minus: 0`): run "3 completed"; **Files** gained `{"file":"order-1020-design-aa0a2223-….json","reason":"older version","date":"2026-12-15"}`; #1023 (the latest version) not on the list; #1022 and #1021 unchanged                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 8   | Anything unexpected (error messages from Flow, field names that differ)               | (1) Pasting into "Mutation inputs" can leave Flow's example after the code: "Mutation input evaluated to invalid JSON". (2) "Update customer metafield" with the Customer field empty takes a wrong "default customer" from the previous step: set `{{ customer.id }}`. (3) An action not directly below "Get metaobject entries" cannot use `getMetaobjectEntries`. (4) Flow traces a variable made from the buyer's list back to the order and refuses `.size`, `.last` and even the filters on it ("getOrderData.customer.metafields.value.size is invalid"): the code copies the list with `capture` first. (5) "Send Admin API request" offers its answer to later steps (`sendAdminApiRequest.metaobject…`), unlike Shopify's assistant said: worth a look for `fileCreate` (file IDs). (6) The CLI's theme editor link wraps in a narrow terminal (`…/edit` + `or`) |
