# Label studio: connecting Claude Code to your shop

For the shop owner, on their own computer. You request label ideas for your bottles in the app's
admin page ("Template ideas"). Claude Code, with your own Claude account, makes the ideas, checks
them and sends them back to your shop, where you review them. Only your approval in the admin page
makes an idea a label template. How it works: [docs/specs/design-studio.md](../docs/specs/design-studio.md),
"Shop mode"; the rules: AGENTS.md, "Template ideas".

Claude Code reaches your shop through a small app of your own that can only read and write
metaobjects: no customer, order or shopper data.

## 1. Create the app (once)

Since 2026, Shopify creates such apps in the **Dev Dashboard** (no longer under "Develop apps" in
the shop's admin).

1. Open the Dev Dashboard (dev.shopify.com) in the organization your shop belongs to. **Apps** →
   **Create app** → **Start from Dev Dashboard**. Name it, for example "Label studio".
2. **Versions** → a new version. **Scopes:** exactly `read_metaobjects`, `write_metaobjects` and
   `read_metaobject_definitions`, nothing else. Leave the redirect URLs empty. Then **Release**.
3. On the app's page, **Install app** → choose your shop → **Install**.
4. **Settings:** there you find the **Client ID** and the **Client secret**.

Shopify gives the script access only to a shop in the **same organization** as the app (your
development store is). If not, the script says so ("not in the same organization"). Shopify's
documentation for this: "Authenticate an app for stores in your organization" (client credentials
grant).

## 2. Save the settings on your computer (once)

Outside the repository, readable only by you:

```sh
mkdir -p ~/.config/wine-label-studio
touch ~/.config/wine-label-studio/shop.env
chmod 600 ~/.config/wine-label-studio/shop.env
open -e ~/.config/wine-label-studio/shop.env
```

Write into it (your values):

```sh
SHOPIFY_STORE=your-shop.myshopify.com
SHOPIFY_STUDIO_CLIENT_ID=...
SHOPIFY_STUDIO_CLIENT_SECRET=...
```

Type the secret into this file yourself. Never paste it into Claude Code, a chat, an issue or the
repository. The script asks Shopify for a fresh access token on every run (valid for 24 hours) and
keeps it only in memory. Neither is ever printed. (Another file: `STUDIO_SHOP_ENV=/path/to/file`.)

## 3. Use it

1. In the admin page, on a bottle: **Request label ideas**: your brief, how many ideas, which
   bottles.
2. In Claude Code, in this repository: "Make the shop's label ideas". Claude follows the
   `label-batch` skill, "Shop mode":
   - `npm run studio:shop new`: says whether there is new work, and notes on the requests with
     work for Claude that your computer looked (`checked_at`, below);
   - `npm run studio:shop pull`: takes your open requests and shows what to make;
   - `npm run studio:shop check`: checks and draws each idea at its bottles' label size;
   - `npm run studio:shop push`: sends the ideas that passed, for your review.
3. In the admin page, **Drafts** ("Entwürfe"): open a draft and **Approve** it (onto the
   requested bottles, more under "More options"), **Ask for changes** or **Discard** it (a reason
   is optional). The next run reads your decisions and comments.
4. On an approved idea, **Recreate for other bottles**: tick the bottles; Claude lays the same
   design out again for each label size. Needs the optional field `source_idea` (Metaobject
   reference, Template idea) in the definition "Template request": in the shop's admin, Settings > Metafields and metaobjects (older: Custom data) > Template request > Add field.

5. **Ask Claude something** about a draft; the answer appears
   there. Needs the optional fields `chat_shop` and `chat_claude` (both JSON) in the definition
   "Template idea". In Claude Code by hand: "Answer the messages about the shop's ideas" (the
   `label-chat` skill).
6. **"Last active n minutes ago"** under "With Claude" ("Bei Claude"): needs the optional field
   `checked_at` (Date and time) in the definition "Template request": Settings > Metafields and
   metaobjects > Template request > Add field > Date and time, key `checked_at`. Your computer's
   check writes it at most every 5 minutes on requests with work for Claude. Without it, the page
   only says that Claude works while your computer is on.

## What Claude Code reads and writes

- **Reads:** the bottles (name, shape, label size, glass and capsule colour, their templates), the
  label templates (design, sales count), the template requests and ideas with your decisions.
- **Writes:** new "Template idea" entries, its answers in an idea's conversation, and a
  request's status, note and the time it last looked (`checked_at`).
- Its work folder, `design-studio/shop/`, stays on your computer (not in git).
- What it reads goes to Anthropic as part of your own use of Claude Code.
- **To end its access:** uninstall the app in your shop's admin (Apps), or create a new client
  secret in the Dev Dashboard.
