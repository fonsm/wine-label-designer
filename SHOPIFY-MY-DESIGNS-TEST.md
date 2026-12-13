# Shopify "My label designs" test (step 3)

Step 3 of the saved designs plan: a page **"My label designs"** in the customer account, where buyers reorder or edit their earlier label designs and remove the ones they no longer want. Step 2 (tested on 2026-12-09, `SHOPIFY-SAVED-DESIGNS-TEST.md`) fills the list: with each order, a Flow workflow appends the design to the buyer's customer metafield `wine_label.designs`.

The owner's decisions (2026-12-10):

1. **Two AGENTS.md exceptions, agreed in principle:** the customer account page reads (and, for "Remove", changes) the signed-in buyer's **own** list through Shopify's Customer Account API; the product page loads a design file from the shop's own Files (`GET` only, without credentials, checked completely like "Open design"). The exact wording comes after this test, for the owner's approval.
2. **"Remove" for buyers, in the first version.** It removes the design from the buyer's list **and its files are deleted completely** by a Flow workflow. The page says: "Removed. Your design will be deleted from our shop within a day."
3. **"Use this design" carries only the design's ID** (`/products/<handle>?design=<ID>`); the product page looks it up in the **signed-in buyer's own list** and only then loads the file (B). If the sign-in does not reach the product page: the link carries the file's name, and only names in exactly the form `order-<number>-design-<ID>.json` from the shop's Files are accepted (A).
4. **No preview image** for now.
5. **Versions:** nothing is overwritten. Each order adds a new file and list entry with the same design ID. The page shows each design **once** (its latest version, "ordered 3 times, last on …"); "Use this design" loads the latest; "Remove" removes all its entries and files. **Older versions are deleted automatically 30 days after their order is fulfilled.**
6. **Approved for the test and the feature:** the packages `@shopify/ui-extensions` and `preact` in the app repository, and the Customer Account API scopes `customer_read_customers` and `customer_write_customers` (they act only for the signed-in buyer, on their own data). The owner requests "Protected customer data" access in the Dev Dashboard.

This test checks what Shopify's documentation leaves open, before anything is built on it:

1. Does a **page of our app in the customer account** work (a Customer Account extension, `customer-account.page.render`), and how does it get into the account menu?
2. Can it **read and change** the buyer's own fields `wine_label.designs` and `wine_label.removed`?
3. Is the buyer **still signed in on the product page** when they follow "Use this design", can Liquid read their list there, and does the design file **load from Files** in the browser? (B or A)
4. Can the workflow **"Save label designs" also store the product's handle**, so that "Use this design" opens the product page directly?
5. Can **Flow delete the files** of removed designs (`fileDelete` needs each file's ID: can Flow find it?), started by a field change or on a daily schedule?
6. Can Flow find **older versions whose order was fulfilled more than 30 days ago**?

The test code is in the app repository, on the branch **`test/my-label-designs`** only (not on `main`): the page `extensions/my-label-designs-test/` (English only, plain, it shows Shopify's raw answers) and a test block **"Design link test"** for the product page (`blocks/design_link_test.liquid`). It is not the finished feature. Part 7 only looks at what Flow offers; nothing is built there yet.

## You need

- The development store `wine-label-wizard-store` with step 2 running (workflows **Copy label files** and **Save label designs** on).
- The test customer from step 2, with its list (orders #1018 to #1020), and the storefront sign-in by email code.
- The app repository on the test branch: `cd ~/projects/wine-label-app && git switch test/my-label-designs && npm install`.

## Part 1: settings in the shop and the Dev Dashboard (about 10 minutes)

1. **New customer accounts:** **Settings** → **Customer accounts**. Customer Account extensions only work with the **new** customer accounts ("Customer accounts", sign-in by email code), not the legacy ones. Write down which one the store uses, and switch to the new ones if needed.
2. **The list field's access:** **Settings** → **Metafields and metaobjects** → **Customers** → **Label designs** (`wine_label.designs`):
   - **Customer accounts** access: **Read and write**.
   - **Storefronts** access: write down what the definition offers; leave it off for now (Part 4 shows whether Liquid needs it).
   - **Save.**
3. **The second field:** same place, **Add definition**: name **Removed label designs**, namespace and key **`wine_label.removed`**, type **JSON**, **Customer accounts** access **Read and write**. **Save.** It holds the names of the files a buyer removed, until Flow deletes them.
4. **Protected customer data** (Shopify's [Dev Dashboard](https://dev.shopify.com/dashboard) → **Wine Label Designer** → **Settings** → **Access requests** → **Protected customer data access** → **Manage**). Proposed answers:
   - **Level 1** only (no name, email, address or phone).
   - Purpose: "Shows the signed-in customer their own saved label designs in their customer account ("My label designs"), lets them reorder or remove them."
   - Data: "Only the app's own customer metafields `wine_label.designs` and `wine_label.removed` of the signed-in customer. No other customer data is read, stored or sent; the app has no server."
   - Retention: "Removed designs are deleted from the shop's Files by a Flow workflow within a day; older versions 30 days after their order is fulfilled."
   - Write down what the form asks and whether a development store needs Shopify's review.

## Part 2: start the test app (about 5 minutes)

1. In the app repository on the test branch: **`npm run dev`**. Choose the development store if asked.
2. When the CLI asks, or in the store's **Apps** → **Wine Label Designer**: **approve the new access** (customer account scopes). Write down the exact wording Shopify shows.
3. **Add the page to the account menu:** **Content** → **Menus** → **Customer account main menu** → **Add menu item** → the app page **My label designs (test)** → **Save**. (Not in the checkout and accounts editor: it lists only Shopify's own pages.)
4. **The test block:** open the theme editor **through the link the CLI shows**, open the **label product's** template, **Add block** → **Design link test (test only)** (under the app's blocks) → **Save**.

## Part 3: "My label designs" in the customer account

1. On the storefront, **sign in** as the test customer → open the **account** → **My label designs (test)**.
2. Write down:
   - Is the page there and does it load? How many designs does it show? (Expected **3**: #1018's design, #1019's two designs, and #1020's, unless #1020 reused one of them; each design **once**, with "ordered N times".)
   - **Test details** at the bottom: the **storefront URL** and the **answer to reading the list** (copy it). Look for `errors` in the answer.

## Part 4: "Use this design" (B or A)

1. On one design, click **Use this design**. The old entries have no product handle yet, so the link goes to the shop's **search** for the product's name with `&design=<ID>`: open the label product from the search results and **add `?design=<ID>`** to its address yourself (copy the ID from the search page's address).
2. The **Design link test** block on the product page shows three lines. Write them down:
   - **Signed in:** yes or no?
   - **List readable in Liquid:** yes (with the number of entries) or no?
   - **Design in the link:** "found in your list …, file loaded from … keys: …" (B works), or the error.
3. If "List readable" says **no**: turn on **Storefronts** access (Part 1, step 2) and reload. Write down whether that changed it.
4. **A forwarded link:** copy the product page's address with `?design=<ID>` and open it in a **private window** (not signed in). Expected: "Signed in: no" and the design is not loaded.

## Part 5: the product's handle in the list

1. **Flow** → **Save label designs** → action **Update customer metafield** → in the value, find `"product":{{ lineItems_item.title | json }},` and add **right after it**: `"productHandle":{{ lineItems_item.product.handle | json }},`. **Save.**
2. Signed in as the test customer, order one personalised label (wine name **"Step 3 A"**). Write down the order number.
3. The run succeeded? The test customer's **Label designs** field: copy the new entry. Does it have `"productHandle":"…"`?
4. **My label designs (test)** → the new design → **Use this design**: does it open the **product page directly**, with the Design link test showing the design loaded?

## Part 6: "Remove"

1. **My label designs (test)** → on the design from Part 5, click **Remove**. Copy the **Answer to Remove** the page shows (look for `userErrors`).
2. Is the design gone from the page?
3. **Admin** → **Customers** → the test customer → **Metafields**: copy **Label designs** and **Removed label designs**. Expected: the design's entry is gone from the first; its file name (`order-<number>-design-<ID>.json`) is in the second.
4. The file itself is still in **Content → Files** (Flow deletes it later, Part 7).

## Part 7: what Flow offers for deleting (look only, nothing is built)

Open **Flow** → **Create workflow** (do not turn it on; delete it afterwards). Write down:

1. **Triggers:** search for "metafield" and "customer". Is there a trigger when a **customer's metafield changes** (or "Customer updated")? Is there **Scheduled time** (daily)?
2. **With Scheduled time:** **+** → **Action** → **Get customer data**. What does its **query** accept? Try `metafields.wine_label.removed:*` and write down whether Flow accepts it (and, after a run, whether it found the test customer).
3. **A file's ID:** **+** → **Action** → search for "file". Is there **Get file data** (or anything that finds files by name)? Write down every action that mentions files.
4. **The answer of "Send Admin API request":** open the workflow **Copy label files** (do not change it). After its **Send Admin API request** (`fileCreate`), add a temporary action and open its variable picker: does it offer anything from the request's answer (for example `sendAdminApiRequest` with the new file's `id`)? Remove the temporary action again without saving.
5. **Fulfilment date:** in **Get order data**, does the query accept `fulfillment_status:shipped` together with a date, and does an order offer its fulfilment's date (`fulfillments` → `createdAt`) in the variable picker?

## Results

| #   | Check                                                                    | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | New customer accounts on (or switched on)                                | Yes, already on (sign-in by email code); **Customize** is on the same page                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2   | Field access set; second field `wine_label.removed` created              | `wine_label.designs`: **Customer Account API access** set to **Read and write**; **Storefront API access** was already on (switch only, no other options); `wine_label.removed` (JSON) created: Customer Account API **Read and write**, Storefront API off                                                                                                                                                                                                                                                                                                                                                              |
| 3   | Protected customer data: what the form asked; review needed?             | In the Dev Dashboard under **Settings** → **Access requests** → **Protected customer data access** (not "API access"). **Level 1: Customer data** on, reason **App functionality**; Level 2 (name, email, phone, address) not requested. "Development access: … Only public apps need to submit for review": no review for this app; "Data protection details" (9 questions) left open                                                                                                                                                                                                                                   |
| 4   | `npm run dev` started; new access approved (Shopify's wording)           | Started after a fresh CLI sign-in with two-step verification (`shopify auth logout`, log out in the browser, `shopify auth login`); before that: "This action requires you to log in with a secure method, like a passkey or two-step authentication". No request to approve the new access: the app just opened (dev preview)                                                                                                                                                                                                                                                                                           |
| 5   | The page in the account menu: where it is added                          | **Content** → **Menus** → **Customer account main menu** → **Add menu item** → app page **My label designs (test)**. Not in the checkout and accounts editor (**Customize**): its page list has only Shopify's own pages                                                                                                                                                                                                                                                                                                                                                                                                 |
| 6   | The page loads the list; each design once; storefront URL shown          | Yes, after opening the page once through the CLI's **Developer Console** preview link (opened from the menu without it: "There's a problem loading this page", because the active app version has no test page). Customer Account API read the list without `errors`: 4 entries, 4 different design IDs (#1018, #1019 twice, #1020), so **4 designs**, each "ordered 1 time"; `removed` is `null`. **Storefront URL: `undefined`**: `shopify.shop` (with `storefrontUrl`) exists only on the order pages, not on a full page (`customer-account.page.render`); the feature needs another way to link to the product page |
| 7   | Product page: signed in? list readable in Liquid? file loaded? (B or A)  |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 8   | Storefronts access needed for Liquid?                                    |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 9   | Forwarded link in a private window: nothing loaded                       |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 10  | Workflow stores `productHandle`; "Use this design" opens the product     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 11  | "Remove": answer, list and `wine_label.removed` as expected              |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 12  | Flow: trigger on a field change? Scheduled time?                         |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 13  | Flow: Get customer data by `wine_label.removed`?                         |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 14  | Flow: a way to get a file's ID (Get file data, or the request's answer)? |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 15  | Flow: orders fulfilled more than 30 days ago, with the date?             |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 16  | Anything unexpected                                                      |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

## After the test

- **The theme editor:** remove the **Design link test** block from the product template. Stop `npm run dev`. The test branch in the app repository is not merged; the finished feature is built new, tests first.
- **If B works** (rows 7 to 9): the designer opens a design from the signed-in buyer's list. **If not:** A, with the file name in the link.
- **If Flow can find files' IDs** (row 14): the workflows "Delete removed designs" and "Delete older versions" are built in Flow. **If not:** the fallbacks are explained to the owner before anything is built (for example "Designs removed by customers" in the app's admin page, which needs another scope).
- The exact AGENTS.md wording (both repositories) for the two exceptions, shown to the owner for approval; README, PRIVACY-NOTES.md, GO-LIVE.md and SETUP.md (app) after that.
- Afterwards this file moves to `docs/history`, like the earlier tests.
