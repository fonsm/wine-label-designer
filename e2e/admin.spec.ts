// The template editor in the Shopify admin (AGENTS.md, "Template editor in the Shopify admin"):
// the built admin page (dist-admin, served here at a stand-in address), with a stand-in for
// Shopify's App Bridge that answers the Admin API like a shop would.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from './fixtures';
import {
  IMAGE_INPUT,
  captureDownloads,
  chooseFile,
  download,
  openGraphics as openGraphicsBlock,
  typeOnLabel,
} from './helpers';
import { inspectPdf } from '../src/export/testing/inspectPdf';
import { adminMessages } from '../src/admin/messages';
import { addMessages, createI18n } from '../src/i18n';
import classicTemplate from '../src/templates/data/templates/classic.json' with { type: 'json' };
import { collarSheet } from '../src/collar/sheet';
import { COLLAR_TEMPLATE_VERSION } from '../src/collar/templateFile';
import { bottleShape } from '../src/templates/bottleCatalog';
import type { Candidate } from '../src/studio/candidate';
import { sampleCandidate, sampleDesign, sampleText } from '../src/studio/testing';

addMessages('admin', adminMessages);
const { t } = createI18n('en');
const ADMIN = 'https://wine-admin.example';
const APP_BRIDGE = 'https://cdn.shopify.com/shopifycloud/app-bridge.js';

const TYPES: Record<string, string> = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
};

/** What the stand-in shop answers; templates by id. Saves are recorded in window.shopCalls. */
type Answers = {
  definitions: unknown;
  bottles: unknown;
  templates?: Record<string, unknown>;
  /** The shop's Graphic entries (AGENTS.md, "Shop graphics"). */
  graphics?: unknown[];
  /** The list "Designs to delete" (AGENTS.md, "My label designs"): its entries, as JSON. */
  deletionList?: string;
  /** The shop's files, for finding and deleting design files. */
  shopFiles?: { id: string; url: string }[];
  /** Refuses this many times to link a template to a bottle (a field set up wrongly). */
  refuseLinks?: number;
  /** "Label template" has no field "occasion" yet. */
  refuseOccasion?: boolean;
  /** "Template request" and "Template idea" entries (AGENTS.md, "Template ideas"). */
  requests?: unknown[];
  ideas?: unknown[];
};

/** An idea's entry, which the stand-in shop changes like a real one. */
interface IdeaNode {
  id: string;
  fields: { key: string; value: string }[];
}

/** Shopify's upload target for staged uploads (a stand-in records what is sent). */
const UPLOAD_TARGET = 'https://shopify-staged-uploads.storage.googleapis.com/tmp/1';
/** The shop's files on Shopify's CDN. */
const SHOP_FILES = 'https://cdn.shopify.com/s/files/1/0001';
const LOGO_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10" viewBox="0 0 20 10"><path fill="#123456" d="M0 0H20V10z"/></svg>';

async function openAdmin(page: Page, answers: Answers | null) {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.route(`${ADMIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    const file = path === '/' ? 'index.html' : path.slice(1);
    if (!/^[\w./-]+$/.test(file) || file.includes('..')) return route.fulfill({ status: 404 });
    return route.fulfill({
      path: `dist-admin/${file}`,
      contentType: TYPES[file.split('.').pop() ?? ''] ?? 'application/octet-stream',
    });
  });
  await page.route(`${UPLOAD_TARGET}**`, (route) =>
    route.fulfill({ status: 201, headers: { 'access-control-allow-origin': '*' }, body: '' }),
  );
  await page.route(`${SHOP_FILES}/**`, (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      headers: { 'access-control-allow-origin': '*' },
      body: LOGO_SVG,
    }),
  );
  // App Bridge is Shopify's; here a stand-in that only marks itself as loaded.
  await page.route(APP_BRIDGE, (route) =>
    route.fulfill({ contentType: 'text/javascript', body: 'window.shopify = { loaded: true };' }),
  );
  // Inside the Shopify admin, App Bridge answers "shopify:" URLs; here the stand-in shop does.
  await page.addInitScript(
    ({ shop, upload, files }) => {
      const real = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (!url.startsWith('shopify:')) return real(input, init);
        if (!shop) throw new TypeError('URL scheme "shopify" is not supported.');
        const body = typeof init?.body === 'string' ? init.body : '{}';
        const { query, variables } = JSON.parse(body) as {
          query: string;
          variables: Record<string, unknown>;
        };
        const calls = ((window as unknown as { shopCalls?: unknown[] }).shopCalls ??= []);
        let data: unknown;
        const memory = window as unknown as {
          deletionList?: string;
          shopFiles?: { id: string; url: string }[];
        };
        memory.deletionList ??= shop.deletionList;
        memory.shopFiles ??= shop.shopFiles ?? [];
        if (query.includes('metaobjectByHandle')) {
          data = {
            metaobjectByHandle:
              memory.deletionList === undefined
                ? null
                : { id: 'gid://shopify/Metaobject/90', files: { value: memory.deletionList } },
          };
        } else if (query.includes('files(first')) {
          const name = String(variables.query).replace('filename:', '');
          data = { files: { nodes: memory.shopFiles.filter((file) => file.url.includes(name)) } };
        } else if (query.includes('fileDelete')) {
          calls.push({ deleteFiles: variables });
          const ids = variables.fileIds as string[];
          memory.shopFiles = memory.shopFiles.filter((file) => !ids.includes(file.id));
          data = { fileDelete: { deletedFileIds: ids, userErrors: [] } };
        } else if (query.includes('DesignsToDeleteUpdate')) {
          calls.push({ deletionList: variables });
          const fields = (variables.metaobject as { fields: { value: string }[] }).fields;
          memory.deletionList = fields[0]?.value;
          data = {
            metaobjectUpdate: { metaobject: { id: variables.id as string }, userErrors: [] },
          };
        } else if (query.includes('metaobjectDefinitions')) data = shop.definitions;
        else if (query.includes('metaobjects(type') && variables.type === 'collar_template') {
          data = {
            metaobjects: {
              nodes: Object.values(shop.templates ?? {}).filter((entry) =>
                JSON.stringify(entry).includes('fonsultancy-wine-collar'),
              ),
            },
          };
        } else if (query.includes('metaobjects(type') && variables.type === 'graphic') {
          data = { metaobjects: { nodes: shop.graphics ?? [] } };
        } else if (query.includes('stagedUploadsCreate')) {
          calls.push({ staged: variables });
          const filename = (variables.input as { filename: string }[])[0]?.filename ?? '';
          data = {
            stagedUploadsCreate: {
              stagedTargets: [
                {
                  url: upload,
                  resourceUrl: `${upload}/${filename}`,
                  parameters: [{ name: 'key', value: `tmp/1/${filename}` }],
                },
              ],
              userErrors: [],
            },
          };
        } else if (query.includes('fileCreate')) {
          calls.push({ file: variables });
          // The new file is in the shop's Files under its name, like Shopify's.
          const source = (variables.files as { originalSource: string }[])[0]?.originalSource;
          const name = source?.split('/').pop() ?? '';
          const id = `gid://shopify/GenericFile/${String(7 + memory.shopFiles.length)}`;
          memory.shopFiles.push({ id, url: `${files}/files/${name}?v=9` });
          data = { fileCreate: { files: [{ id }], userErrors: [] } };
        } else if (query.includes('node(id')) {
          const file = memory.shopFiles.find((each) => each.id === variables.id);
          data = { node: { fileStatus: 'READY', url: file?.url.replace('/files/', '/') } };
        } else if (query.includes('times_sold')) {
          const value = (entry: unknown, key: string) => {
            const field = (entry as { fields: { key: string; value: string }[] }).fields.find(
              (each) => each.key === key,
            );
            return field ? { value: field.value } : null;
          };
          data = {
            metaobjects: {
              nodes: Object.values(shop.templates ?? {})
                .filter((entry) => !JSON.stringify(entry).includes('fonsultancy-wine-collar'))
                .map((entry) => ({
                  id: (entry as { id: string }).id,
                  handle: (entry as { handle: string }).handle,
                  name: value(entry, 'name'),
                  timesSold: value(entry, 'times_sold'),
                  lastSold: value(entry, 'last_sold'),
                })),
            },
          };
        } else if (query.includes('metaobjects(type') && variables.type === 'template_request') {
          data = { metaobjects: { nodes: shop.requests ?? [] } };
        } else if (query.includes('metaobject(id')) {
          // One field of an idea, as it is now (the conversation).
          const idea = (shop.ideas as IdeaNode[] | undefined)?.find(
            (each) => each.id === variables.id,
          );
          const field = idea?.fields.find((each) => each.key === variables.key);
          data = { metaobject: { field: field ? { value: field.value } : null } };
        } else if (query.includes('metaobjects(type') && variables.type === 'template_idea') {
          data = { metaobjects: { nodes: shop.ideas ?? [] } };
        } else if (query.includes('metaobjects(type') && variables.type === 'label_template') {
          data = {
            metaobjects: {
              nodes: Object.values(shop.templates ?? {}).filter(
                (entry) => !JSON.stringify(entry).includes('fonsultancy-wine-collar'),
              ),
            },
          };
        } else if (query.includes('metaobjects(type')) data = shop.bottles;
        else if (query.includes('nodes(ids')) {
          const ids = variables.ids as string[];
          data = { nodes: ids.map((id) => shop.templates?.[id] ?? null) };
        } else if (query.includes('metaobjectCreate')) {
          // The first one is ".../new", then ".../new-2", and so on.
          const made = calls.filter((call) => (call as { create?: unknown }).create).length + 1;
          const handle = made === 1 ? 'new' : `new-${String(made)}`;
          calls.push({ create: variables });
          // Like a real shop, it has the new entry from now on.
          const id = `gid://shopify/Metaobject/${handle}`;
          const { fields } = variables.metaobject as { fields: unknown[] };
          shop.templates = { ...shop.templates, [id]: { id, handle, fields } };
          data = {
            metaobjectCreate: {
              metaobject: { id, handle },
              userErrors: [],
            },
          };
        } else if (query.includes('metaobjectDelete')) {
          calls.push({ delete: variables.id });
          // Like a real shop, it no longer has the entry from now on.
          shop.ideas = (shop.ideas as IdeaNode[] | undefined)?.filter(
            (each) => each.id !== variables.id,
          );
          data = { metaobjectDelete: { deletedId: variables.id as string, userErrors: [] } };
        } else if (query.includes('metaobjectUpdate')) {
          const linking = /"key":"(collar_)?templates"/.test(JSON.stringify(variables));
          const state = window as unknown as { refused?: number };
          if (linking && (state.refused ?? 0) < (shop.refuseLinks ?? 0)) {
            state.refused = (state.refused ?? 0) + 1;
            const message = 'Value require that you select a metaobject.';
            data = { metaobjectUpdate: { metaobject: null, userErrors: [{ message }] } };
            return new Response(JSON.stringify({ data }), { status: 200 });
          }
          if (shop.refuseOccasion && JSON.stringify(variables).includes('"key":"occasion"')) {
            const message = 'Field definition "occasion" does not exist';
            data = { metaobjectUpdate: { metaobject: null, userErrors: [{ message }] } };
            return new Response(JSON.stringify({ data }), { status: 200 });
          }
          calls.push({ update: variables });
          // Like a real shop, an idea has its new values from now on.
          const idea = (shop.ideas as IdeaNode[] | undefined)?.find(
            (each) => each.id === variables.id,
          );
          if (idea) {
            const { fields } = variables.metaobject as { fields: IdeaNode['fields'] };
            const changed = new Set(fields.map((each) => each.key));
            idea.fields = [...idea.fields.filter((each) => !changed.has(each.key)), ...fields];
          }
          data = {
            metaobjectUpdate: { metaobject: { id: variables.id as string }, userErrors: [] },
          };
        }
        return new Response(JSON.stringify({ data }), { status: 200 });
      };
    },
    { shop: answers, upload: UPLOAD_TARGET, files: SHOP_FILES },
  );
  await page.goto(`${ADMIN}/`);
  return requests;
}

const shop: Answers = {
  definitions: {
    metaobjectDefinitions: {
      nodes: [
        { type: 'bottle', name: 'Bottle' },
        { type: 'label_template', name: 'Label template' },
      ],
    },
  },
  templates: {
    'gid://shopify/Metaobject/20': {
      id: 'gid://shopify/Metaobject/20',
      handle: 'silver-wide',
      displayName: 'Silver wide',
      fields: [
        { key: 'name', value: 'Silver wide' },
        {
          key: 'design',
          value: JSON.stringify({ ...classicTemplate, labelSize: { widthMm: 100, heightMm: 80 } }),
        },
      ],
    },
    'gid://shopify/Metaobject/10': {
      id: 'gid://shopify/Metaobject/10',
      handle: 'gold-classic',
      fields: [
        { key: 'name', value: 'Gold classic' },
        { key: 'design', value: JSON.stringify(classicTemplate) },
      ],
    },
  },
  bottles: {
    metaobjects: {
      nodes: [
        {
          id: 'gid://shopify/Metaobject/1',
          handle: 'schlegel-olive',
          displayName: 'Schlegel olive',
          fields: [
            { key: 'shape', value: 'schlegel-750' },
            { key: 'label_width_mm', value: '90.0' },
            { key: 'label_height_mm', value: '120.0' },
            { key: 'templates', value: '["gid://shopify/Metaobject/10"]' },
          ],
        },
        {
          id: 'gid://shopify/Metaobject/2',
          handle: 'champagne',
          displayName: 'Champagne gold',
          fields: [{ key: 'shape', value: 'champagne-750' }],
        },
      ],
    },
  },
};

/** One of the page's five tabs (docs/specs/admin.md). */
const TABS = {
  templates: 'admin:tabTemplates',
  bottles: 'admin:bottles',
  ideas: 'admin:tabIdeas',
  orders: 'admin:tabOrders',
  settings: 'admin:tabSettings',
} as const;
const openTab = (page: Page, tab: keyof typeof TABS) =>
  page
    .getByRole('navigation', { name: t('admin:sections') })
    .getByRole('button', { name: new RegExp(`^${t(TABS[tab])}`) })
    .click();
/** A bottle's section in the "Bottles" tab. */
const shelf = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

test("lists the shop's bottles with their shape and label size", async ({ page }) => {
  await openAdmin(page, shop);
  await expect(page.getByRole('heading', { level: 1, name: t('admin:title') })).toBeVisible();
  await openTab(page, 'bottles');
  const bottles = page.locator('.admin-shelf');
  await expect(bottles).toHaveCount(2);
  await expect(bottles.nth(0)).toContainText('Schlegel olive');
  await expect(bottles.nth(0)).toContainText('schlegel-750');
  await expect(bottles.nth(0)).toContainText('90 × 120 mm');
  await expect(bottles.nth(1)).toContainText(t('admin:sizeMissing'));
  // A small picture of each; the label on it only where its size is known.
  const pictures = page.locator('.admin-shelf-bottle svg');
  await expect(pictures).toHaveCount(2);
  await expect(pictures.nth(0).locator('rect')).toHaveCount(2);
  await expect(pictures.nth(1).locator('rect')).toHaveCount(1);
});

/** The shop above, with the counters the order workflow keeps on each Label template. */
const withSales: Answers = {
  ...shop,
  templates: {
    'gid://shopify/Metaobject/20': {
      id: 'gid://shopify/Metaobject/20',
      handle: 'silver-wide',
      fields: [
        { key: 'name', value: 'Silver wide' },
        { key: 'times_sold', value: '3' },
        { key: 'last_sold', value: '2026-12-01' },
      ],
    },
    'gid://shopify/Metaobject/10': {
      id: 'gid://shopify/Metaobject/10',
      handle: 'gold-classic',
      fields: [
        { key: 'name', value: 'Gold classic' },
        { key: 'times_sold', value: '12' },
        { key: 'last_sold', value: '2026-12-08' },
      ],
    },
    'gid://shopify/Metaobject/30': {
      id: 'gid://shopify/Metaobject/30',
      handle: 'unused',
      fields: [{ key: 'name', value: 'Never ordered' }],
    },
  },
};

test('ranks the templates by sales, with the bottles that offer them', async ({ page }) => {
  await openAdmin(page, withSales);
  await openTab(page, 'orders');
  const table = page.getByRole('table', { name: t('admin:rankingTitle') });
  await expect(table).toBeVisible();
  const rows = table.getByRole('row');
  // The header, then best-selling first; a template never sold is listed last.
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(1)).toContainText('Gold classic');
  await expect(rows.nth(1)).toContainText('12');
  await expect(rows.nth(1)).toContainText('2026-12-08');
  await expect(rows.nth(1)).toContainText('Schlegel olive');
  await expect(rows.nth(2)).toContainText('Silver wide');
  await expect(rows.nth(3)).toContainText('Never ordered');
  await expect(rows.nth(3)).toContainText(t('admin:rankingNever'));
});

test('says when no sales are counted yet, and where the counts come from', async ({ page }) => {
  await openAdmin(page, shop);
  await openTab(page, 'orders');
  await expect(page.getByRole('heading', { name: t('admin:rankingTitle') })).toBeVisible();
  await expect(page.getByText(t('admin:rankingNone'))).toBeVisible();
  await expect(page.getByRole('table', { name: t('admin:rankingTitle') })).toHaveCount(0);
});

test('says what is wrong when it runs outside the Shopify admin', async ({ page }) => {
  await openAdmin(page, null);
  await expect(page.getByRole('alert')).toContainText(t('admin:failed'));
  await expect(page.getByRole('alert')).toContainText('shopify');
});

test('loads only its own files and App Bridge from Shopify, nothing else', async ({ page }) => {
  const requests = await openAdmin(page, shop);
  for (const tab of ['bottles', 'ideas', 'orders', 'settings', 'templates'] as const)
    await openTab(page, tab);
  await expect(page.getByRole('list', { name: t('admin:tabTemplates') })).toBeVisible();
  const others = requests.filter((url) => !url.startsWith(`${ADMIN}/`) && url !== APP_BRIDGE);
  expect(others).toEqual([]);
  expect(requests).toContain(APP_BRIDGE);
});

type ShopCall = { create?: Record<string, unknown>; update?: Record<string, unknown> };
const shopCalls = (page: Page) =>
  page.evaluate(() => (window as unknown as { shopCalls?: unknown[] }).shopCalls ?? []) as Promise<
    ShopCall[]
  >;
/** The value of a field in a recorded mutation. */
const fieldOf = (call: ShopCall | undefined, key: string) => {
  const input = (call?.create ?? call?.update)?.metaobject as
    { fields: { key: string; value: string }[] } | undefined;
  return input?.fields.find((field) => field.key === key)?.value;
};

/** Opens the "Bottles" tab; returns the bottle's section. */
async function openBottle(page: Page, name: string, answers: Answers = shop) {
  await openAdmin(page, answers);
  await openTab(page, 'bottles');
  return shelf(page, name);
}

test("shows a bottle's templates with a drawn preview", async ({ page }) => {
  const bottle = await openBottle(page, 'Schlegel olive');
  await expect(bottle.getByRole('heading', { level: 3, name: 'Schlegel olive' })).toBeVisible();
  const templates = bottle.getByRole('list', { name: t('admin:templates') }).getByRole('listitem');
  await expect(templates).toHaveCount(1);
  await expect(templates.first()).toContainText('Gold classic');
  await expect(templates.first().locator('img')).toHaveAttribute('src', /^data:image\/png/, {
    timeout: 20_000,
  });
  await expect(bottle.getByRole('button', { name: t('admin:newTemplate') })).toBeVisible();
});

test('edits a template at the bottle size and saves it to the shop', async ({ page }) => {
  await openBottle(page, 'Schlegel olive');
  await page.getByRole('button', { name: `${t('admin:edit')}: Gold classic` }).click();
  const name = page.getByLabel(t('admin:templateName'));
  await expect(name).toHaveValue('Gold classic');
  // The designer, with the template's label, and no bottle or size choice.
  await expect(page.getByTestId('label-canvas')).toBeVisible();
  await expect(page.getByRole('group', { name: t('templates:bottles') })).toHaveCount(0);
  await expect(page.getByLabel(t('editor:labelSize.title'), { exact: true })).toHaveCount(0);

  await name.fill('Gold classic 2');
  await page.getByRole('button', { name: t('admin:save') }).click();
  await expect(page.getByRole('status')).toHaveText(t('admin:saved'));
  const [call] = await shopCalls(page);
  expect(call?.update?.id).toBe('gid://shopify/Metaobject/10');
  expect(fieldOf(call, 'name')).toBe('Gold classic 2');
  const design = JSON.parse(fieldOf(call, 'design') ?? '{}') as {
    labelSize: unknown;
    elements: unknown[];
  };
  expect(design.labelSize).toEqual({ widthMm: 90, heightMm: 120 });
  expect(design.elements.length).toBe(classicTemplate.elements.length);
});

test('a click on an empty photo spot only selects it here: the spot is left for the shopper', async ({
  page,
}) => {
  const bottle = await openBottle(page, 'Schlegel olive');
  await bottle.getByRole('button', { name: t('admin:newTemplate'), exact: true }).click();
  await chooseFile(page, IMAGE_INPUT, 'photo.png', 'image/png', {
    canvas: { type: 'image/png', width: 600, height: 800 },
  });
  const toolbar = page.getByRole('toolbar', { name: t('editor:objectToolbar.photo') });
  await toolbar.getByRole('button', { name: t('editor:photoSpot.remove') }).click();
  const add = toolbar.getByRole('button', { name: t('editor:photoSpot.add') });
  await expect(add).toBeVisible();
  let choosers = 0;
  page.on('filechooser', () => choosers++);
  const label = page.getByTestId('label-canvas');
  await label.press('Escape');
  await expect(add).toHaveCount(0);
  await label.click();
  await expect(add).toBeVisible();
  expect(choosers).toBe(0);
  // "Add photo" still opens it.
  const chooser = page.waitForEvent('filechooser');
  await add.click();
  await chooser;
});

test('creates a new template for the bottle and links it', async ({ page }) => {
  const bottle = await openBottle(page, 'Schlegel olive');
  await bottle.getByRole('button', { name: t('admin:newTemplate') }).click();
  await page.getByLabel(t('admin:templateName')).fill('Riesling 2025');
  await page.getByRole('button', { name: t('editor:addText') }).click();
  await page.getByRole('button', { name: t('admin:save') }).click();
  await expect(page.getByRole('status')).toHaveText(t('admin:saved'));
  const [create, link] = await shopCalls(page);
  expect(fieldOf(create, 'name')).toBe('Riesling 2025');
  expect(create?.create?.metaobject).toMatchObject({ type: 'label_template' });
  expect(link?.update?.id).toBe('gid://shopify/Metaobject/1');
  expect(fieldOf(link, 'templates')).toBe(
    JSON.stringify(['gid://shopify/Metaobject/10', 'gid://shopify/Metaobject/new']),
  );
});

test('unlinks a template from the bottle after a confirmation, without deleting it', async ({
  page,
}) => {
  const bottle = await openBottle(page, 'Schlegel olive');
  await bottle.getByRole('button', { name: `${t('admin:unlink')}: Gold classic` }).click();
  expect(await shopCalls(page)).toEqual([]);
  await bottle.getByRole('button', { name: t('admin:confirmUnlink') }).click();
  await expect(bottle.getByRole('list', { name: t('admin:templates') })).toHaveCount(0);
  const [call] = await shopCalls(page);
  expect(call?.update?.id).toBe('gid://shopify/Metaobject/1');
  expect(fieldOf(call, 'templates')).toBe('[]');
  expect((await shopCalls(page)).some((each) => each.create)).toBe(false);
});

// "Templates": the gallery of all templates, the shop's and the library's (docs/specs/admin.md,
// "One gallery"; the project owner, 2026-12-20).
const gallery = (page: Page) => page.getByRole('list', { name: t('admin:tabTemplates') });
const card = (page: Page, name: string) =>
  gallery(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('checkbox', { name, exact: true }) });
const chip = (page: Page, group: string, name: string) =>
  page.getByRole('group', { name: t(group) }).getByRole('button', { name, exact: true });
/** The bar of the ticked templates: "Offer on" a bottle. */
const offerOn = (page: Page, bottle: string) =>
  page
    .getByRole('region', { name: t('admin:chosenTemplates') })
    .getByRole('button', { name: bottle, exact: true });
/** The opened template's panel, and its row for a bottle. */
async function openCard(page: Page, name: string) {
  await card(page, name)
    .getByRole('button', { name: t('admin:openTemplate', { name }) })
    .click();
  const panel = page.getByRole('complementary', { name, exact: true });
  return {
    panel,
    row: (bottle: string) => panel.getByRole('listitem').filter({ hasText: bottle }),
  };
}
/** The shop with its first bottle's label at another size. */
const withSize = (width: string, height: string): Answers => ({
  ...shop,
  bottles: JSON.parse(
    JSON.stringify(shop.bottles).replace('"90.0"', `"${width}"`).replace('"120.0"', `"${height}"`),
  ) as unknown,
});
const ELEGANT = t('templates:templateNames.elegant');
const MODERN = t('templates:templateNames.modern');
const NUTCRACKER = t('library:names.nussknacker');

test('shows every template once, with the bottles it is on, and filters them', async ({ page }) => {
  await openAdmin(page, shop);
  // The app's "Classic" is "Gold classic" in this shop: one card, on its bottle.
  await expect(card(page, 'Gold classic')).toContainText('Schlegel olive');
  await expect(card(page, t('templates:templateNames.classic'))).toHaveCount(0);
  await expect(card(page, ELEGANT)).toContainText(t('admin:noBottle'));
  // Drawn once it comes into view.
  await card(page, 'Gold classic').scrollIntoViewIfNeeded();
  await expect(card(page, 'Gold classic').locator('img')).toHaveAttribute(
    'src',
    /^data:image\/png/,
    { timeout: 20_000 },
  );

  await chip(page, 'admin:offeredOn', 'Schlegel olive').click();
  await expect(gallery(page).getByRole('listitem')).toHaveCount(1);
  await chip(page, 'admin:offeredOn', t('admin:noBottle')).click();
  await expect(card(page, 'Gold classic')).toHaveCount(0);
  await expect(card(page, 'Silver wide')).toHaveCount(1);

  await chip(page, 'admin:occasion', t('library:occasions.christmas')).click();
  await expect(gallery(page).getByRole('listitem')).toHaveCount(11);
  await expect(card(page, NUTCRACKER)).toHaveCount(1);
  await chip(page, 'admin:offeredOn', 'Schlegel olive').click();
  await expect(page.getByText(t('admin:galleryNone'))).toBeVisible();
});

// The occasion buyers filter by in step 1 (the project owner, 2026-12-20).
test("sets the occasion of the shop's own template, and a copy keeps it", async ({ page }) => {
  await openAdmin(page, shop);
  const { panel } = await openCard(page, 'Silver wide');
  const occasion = panel.getByLabel(t('admin:occasion'));
  await expect(occasion).toHaveValue('more');
  await occasion.selectOption(t('library:occasions.wedding'));
  await expect(page.getByRole('status')).toHaveText(
    t('admin:occasionSaved', {
      name: 'Silver wide',
      occasion: t('library:occasions.wedding'),
    }),
  );
  const calls = await shopCalls(page);
  expect(calls).toHaveLength(1);
  expect(calls[0]?.update).toEqual({
    id: 'gid://shopify/Metaobject/20',
    metaobject: { fields: [{ key: 'occasion', value: 'wedding' }] },
  });
  await chip(page, 'admin:occasion', t('library:occasions.wedding')).click();
  await expect(card(page, 'Silver wide')).toHaveCount(1);

  await panel.getByRole('button', { name: t('admin:copyTemplate') }).click();
  await panel
    .getByRole('group', { name: t('admin:copyFor') })
    .getByRole('button', { name: /Schlegel olive/ })
    .click();
  await page.getByRole('button', { name: t('admin:save') }).click();
  await expect(page.getByRole('status')).toHaveText(t('admin:saved'));
  const create = (await shopCalls(page)).find((call) => call.create);
  expect(fieldOf(create, 'occasion')).toBe('wedding');
});

test('without the field "occasion", the page says how to add it', async ({ page }) => {
  await openAdmin(page, { ...shop, refuseOccasion: true });
  const { panel } = await openCard(page, 'Silver wide');
  const occasion = panel.getByLabel(t('admin:occasion'));
  await occasion.selectOption(t('library:occasions.wedding'));
  await expect(page.getByRole('alert')).toHaveText(
    t('admin:occasionFailed', { details: 'Field definition "occasion" does not exist' }),
  );
  await expect(occasion).toHaveValue('more');
});

test('a template that is only in the library has its occasion from there: nothing to set', async ({
  page,
}) => {
  await openAdmin(page, shop);
  const { panel } = await openCard(page, NUTCRACKER);
  await expect(panel.getByText(t('library:occasions.christmas'))).toBeVisible();
  await expect(panel.getByRole('combobox')).toHaveCount(0);
});

test('finds a template by its name', async ({ page }) => {
  await openAdmin(page, shop);
  await page.getByLabel(t('admin:search')).fill('silver');
  await expect(gallery(page).getByRole('listitem')).toHaveCount(1);
  await expect(card(page, 'Silver wide')).toHaveCount(1);
});

test('offers an existing template of the shop on another bottle, and takes it off again', async ({
  page,
}) => {
  await openAdmin(page, shop);
  const { row } = await openCard(page, 'Gold classic');
  await expect(row('Schlegel olive')).toContainText(
    t('admin:stateOffered', { size: '90 × 120 mm' }),
  );
  // Without a label size a bottle counts as 90 × 120 mm.
  await expect(row('Champagne gold')).toContainText(t('admin:stateReady', { size: '90 × 120 mm' }));
  await row('Champagne gold')
    .getByRole('button', { name: `${t('admin:offer')}: Champagne gold` })
    .click();
  await expect(page.getByRole('status')).toHaveText(
    t('admin:offeredOne', { name: 'Gold classic', bottle: 'Champagne gold' }),
  );
  await expect(card(page, 'Gold classic')).toContainText('Schlegel olive, Champagne gold');
  const [link] = await shopCalls(page);
  expect(link?.update?.id).toBe('gid://shopify/Metaobject/2');
  expect(fieldOf(link, 'templates')).toBe(JSON.stringify(['gid://shopify/Metaobject/10']));

  await row('Schlegel olive')
    .getByRole('button', { name: `${t('admin:takeOff')}: Schlegel olive` })
    .click();
  await expect(page.getByRole('status')).toHaveText(
    t('admin:takenOff', { name: 'Gold classic', bottle: 'Schlegel olive' }),
  );
  const calls = await shopCalls(page);
  expect(calls.at(-1)?.update?.id).toBe('gid://shopify/Metaobject/1');
  expect(fieldOf(calls.at(-1), 'templates')).toBe('[]');
  // Only linked and unlinked: no copy, nothing deleted.
  expect(calls).toHaveLength(2);
  await expect(card(page, 'Gold classic')).toHaveCount(1);
});

test('offers several templates on a bottle at once', async ({ page }) => {
  await openAdmin(page, shop);
  await card(page, ELEGANT).getByRole('checkbox').check();
  await card(page, MODERN).getByRole('checkbox').check();
  await expect(page.getByText(t('admin:chosen', { count: 2 }))).toBeVisible();
  // The bar stays in view, however long the gallery is.
  const add = offerOn(page, 'Schlegel olive');
  await expect(add).toBeInViewport({ ratio: 1 });
  expect(await shopCalls(page)).toEqual([]);
  await add.click();
  await expect(page.getByRole('status')).toHaveText(
    t('admin:offeredMany', { count: 2, bottle: 'Schlegel olive' }),
  );
  await expect(page.getByRole('region', { name: t('admin:chosenTemplates') })).toHaveCount(0);
  const calls = await shopCalls(page);
  expect(calls.filter((call) => call.create)).toHaveLength(2);
  const updates = calls.filter((call) => call.update);
  expect(updates).toHaveLength(1);
  expect(fieldOf(updates[0], 'templates')).toBe(
    JSON.stringify([
      'gid://shopify/Metaobject/10',
      'gid://shopify/Metaobject/new',
      'gid://shopify/Metaobject/new-2',
    ]),
  );
  await expect(card(page, ELEGANT)).toContainText('Schlegel olive');

  // Offered again on the same bottle: says so, and sends nothing.
  await card(page, ELEGANT).getByRole('checkbox').check();
  await add.click();
  await expect(page.getByRole('status')).toHaveText(
    t('admin:offeredAlready', { bottle: 'Schlegel olive' }),
  );
  expect(await shopCalls(page)).toHaveLength(calls.length);

  // Offered on another bottle: the same entries, no copies.
  await offerOn(page, 'Champagne gold').click();
  await expect(page.getByRole('status')).toHaveText(
    t('admin:offeredOne', { name: ELEGANT, bottle: 'Champagne gold' }),
  );
  expect((await shopCalls(page)).filter((call) => call.create)).toHaveLength(2);
});

test("offers the library's version for the bottle's label size", async ({ page }) => {
  await openAdmin(page, withSize('90.0', '110.0'));
  await card(page, NUTCRACKER).getByRole('checkbox').check();
  await offerOn(page, 'Schlegel olive').click();
  await expect(page.getByRole('status')).toHaveText(
    t('admin:offeredOne', { name: NUTCRACKER, bottle: 'Schlegel olive' }),
  );
  const call = (await shopCalls(page)).find((each) => each.create);
  expect(fieldOf(call, 'name')).toBe(NUTCRACKER);
  const design = JSON.parse(fieldOf(call, 'design') ?? '{}') as {
    labelSize: unknown;
    bottleId: string;
  };
  expect(design.labelSize).toEqual({ widthMm: 90, heightMm: 110 });
  expect(design.bottleId).toBe('schlegel-750');
});

test('recreates templates for a bottle of another label height, after a look at both versions', async ({
  page,
}) => {
  await openAdmin(page, withSize('90.0', '105.0'));
  for (const name of ['Gold classic', ELEGANT, MODERN])
    await card(page, name).getByRole('checkbox').check();
  // "Gold classic" is on this bottle already; the two others have no version of its size.
  await offerOn(page, 'Schlegel olive').click();
  await expect(
    page.getByRole('heading', {
      level: 2,
      name: t('admin:reviewTitle', { bottle: 'Schlegel olive' }),
    }),
  ).toBeVisible();
  const items = page.locator('.admin-review > li');
  await expect(items).toHaveCount(2);
  const first = items.filter({ has: page.getByRole('heading', { name: ELEGANT }) });
  await expect(first).toContainText(t('admin:reviewOriginal', { size: '90 × 120 mm' }));
  await expect(first).toContainText(t('admin:reviewNew', { size: '90 × 105 mm' }));
  await expect(first.locator('img')).toHaveCount(2, { timeout: 20_000 });
  // Checked here: says that it passed, or what to look at.
  await expect(
    first.getByText(t('admin:reviewPassed')).or(first.getByText(t('admin:reviewLook'))),
  ).toBeVisible({ timeout: 20_000 });
  expect(await shopCalls(page)).toEqual([]);

  await page.getByRole('button', { name: `${t('admin:leaveOut')}: ${MODERN}` }).click();
  await expect(items).toHaveCount(1);
  await page
    .getByRole('button', { name: t('admin:reviewSave', { count: 1, bottle: 'Schlegel olive' }) })
    .click();
  await expect(page.getByRole('status')).toHaveText(
    t('admin:offeredOne', { name: ELEGANT, bottle: 'Schlegel olive' }),
  );
  // A new entry at the bottle's size, linked after the others; the originals are untouched.
  const calls = await shopCalls(page);
  expect(calls).toHaveLength(2);
  expect(fieldOf(calls[0], 'name')).toBe(ELEGANT);
  const design = JSON.parse(fieldOf(calls[0], 'design') ?? '{}') as { labelSize: unknown };
  expect(design.labelSize).toEqual({ widthMm: 90, heightMm: 105 });
  expect(fieldOf(calls[1], 'templates')).toBe(
    JSON.stringify(['gid://shopify/Metaobject/10', 'gid://shopify/Metaobject/new']),
  );
  // Still one card, now on the bottle.
  await expect(card(page, ELEGANT)).toContainText('Schlegel olive');
  await expect(gallery(page).getByRole('checkbox', { name: ELEGANT, exact: true })).toHaveCount(1);
});

test('a recreated template can be adjusted in the designer before it is saved', async ({
  page,
}) => {
  await openAdmin(page, withSize('90.0', '105.0'));
  const { row } = await openCard(page, ELEGANT);
  await expect(row('Schlegel olive')).toContainText(
    t('admin:stateMissing', { size: '90 × 105 mm' }),
  );
  await row('Schlegel olive')
    .getByRole('button', { name: `${t('admin:recreateOne')}: Schlegel olive` })
    .click();
  await page.getByRole('button', { name: `${t('admin:adjust')}: ${ELEGANT}` }).click();
  await expect(page.getByLabel(t('admin:templateName'))).toHaveValue(ELEGANT);
  await expect(page.getByTestId('label-canvas')).toBeVisible();
  await page.getByRole('button', { name: t('admin:save') }).click();
  await expect(page.getByRole('status')).toHaveText(t('admin:saved'));
  const [create] = await shopCalls(page);
  const design = JSON.parse(fieldOf(create, 'design') ?? '{}') as { labelSize: unknown };
  expect(design.labelSize).toEqual({ widthMm: 90, heightMm: 105 });
  // Back at the check: this one is done.
  await page.getByRole('button', { name: `← ${t('admin:backToReview')}` }).click();
  await expect(page.getByText(t('admin:reviewNone'))).toBeVisible();
});

test('a label of another width is laid out by hand: the app says so', async ({ page }) => {
  await openAdmin(page, shop);
  const { row } = await openCard(page, 'Silver wide');
  await row('Schlegel olive')
    .getByRole('button', { name: `${t('admin:adjust')}: Schlegel olive` })
    .click();
  await expect(page.getByLabel(t('admin:templateName'))).toHaveValue('Silver wide');
  await page.getByRole('button', { name: t('admin:save') }).click();
  await expect(page.getByRole('status')).toHaveText(t('admin:saved'));
  const [create, link] = await shopCalls(page);
  const design = JSON.parse(fieldOf(create, 'design') ?? '{}') as { labelSize: unknown };
  expect(design.labelSize).toEqual({ widthMm: 90, heightMm: 120 });
  expect(link?.update?.id).toBe('gid://shopify/Metaobject/1');

  // Ticked for the bar, the check says it instead of guessing, and offers nothing to save.
  await openAdmin(page, withSize('100.0', '120.0'));
  await card(page, ELEGANT).getByRole('checkbox').check();
  await offerOn(page, 'Schlegel olive').click();
  await expect(page.getByText(t('admin:reviewWidth'))).toBeVisible();
  await expect(
    page.getByRole('button', {
      name: t('admin:reviewSave', { count: 1, bottle: 'Schlegel olive' }),
    }),
  ).toHaveCount(0);
});

test('edits a template from the gallery at its own label size, and comes back to it', async ({
  page,
}) => {
  await openAdmin(page, shop);
  await page.getByLabel(t('admin:search')).fill('silver');
  const { panel } = await openCard(page, 'Silver wide');
  await panel.getByRole('button', { name: t('admin:editDesign') }).click();
  await page.getByLabel(t('admin:templateName')).fill('Silver wider');
  await page.getByRole('button', { name: t('admin:save') }).click();
  await expect(page.getByRole('status')).toHaveText(t('admin:saved'));
  const calls = await shopCalls(page);
  // The same entry, at the size it was made for; no bottle changed.
  expect(calls).toHaveLength(1);
  expect(calls[0]?.update?.id).toBe('gid://shopify/Metaobject/20');
  const design = JSON.parse(fieldOf(calls[0], 'design') ?? '{}') as { labelSize: unknown };
  expect(design.labelSize).toEqual({ widthMm: 100, heightMm: 80 });
  await page.getByRole('button', { name: `← ${t('admin:backToTemplates')}` }).click();
  await expect(page.getByLabel(t('admin:search'))).toHaveValue('silver');
});

test('copies a template as a new one for a bottle', async ({ page }) => {
  await openAdmin(page, shop);
  const { panel } = await openCard(page, NUTCRACKER);
  await panel.getByRole('button', { name: t('admin:copyTemplate') }).click();
  await panel
    .getByRole('group', { name: t('admin:copyFor') })
    .getByRole('button', { name: /Schlegel olive/ })
    .click();
  const name = t('admin:copyName', { name: NUTCRACKER });
  await expect(page.getByLabel(t('admin:templateName'))).toHaveValue(name);
  await page.getByRole('button', { name: t('admin:save') }).click();
  await expect(page.getByRole('status')).toHaveText(t('admin:saved'));
  await page.getByRole('button', { name: `← ${t('admin:backToTemplates')}` }).click();
  // A card of its own, next to the original.
  await expect(card(page, name)).toContainText('Schlegel olive');
  await expect(card(page, NUTCRACKER)).toContainText(t('admin:noBottle'));
});

test('a bottle offers its templates in the order the shop owner sets', async ({ page }) => {
  const bottles = JSON.parse(
    JSON.stringify(shop.bottles).replace(
      '[\\"gid://shopify/Metaobject/10\\"]',
      '[\\"gid://shopify/Metaobject/10\\",\\"gid://shopify/Metaobject/20\\"]',
    ),
  ) as unknown;
  const bottle = await openBottle(page, 'Schlegel olive', { ...shop, bottles });
  const items = bottle.getByRole('list', { name: t('admin:templates') }).getByRole('listitem');
  await expect(items).toHaveText([/Gold classic/, /Silver wide/]);
  await bottle.getByRole('button', { name: `${t('admin:moveLeft')}: Silver wide` }).click();
  await expect(items).toHaveText([/Silver wide/, /Gold classic/]);
  const [call] = await shopCalls(page);
  expect(call?.update?.id).toBe('gid://shopify/Metaobject/1');
  expect(fieldOf(call, 'templates')).toBe(
    JSON.stringify(['gid://shopify/Metaobject/20', 'gid://shopify/Metaobject/10']),
  );
  // At the end already: it cannot go further.
  await expect(
    bottle.getByRole('button', { name: `${t('admin:moveRight')}: Gold classic` }),
  ).toBeDisabled();

  // "Add templates" leads to the gallery and says what to do there.
  await bottle.getByRole('button', { name: t('admin:addTemplates') }).click();
  await expect(page.getByRole('status')).toHaveText(
    t('admin:chooseFor', { bottle: 'Schlegel olive' }),
  );
});

/** A shop whose first bottle has these library templates, by id, under these names. */
function shelfShop(names: readonly [id: string, name: string][]): Answers {
  const templates = Object.fromEntries(
    names.map(([templateId, name], index) => {
      const id = `gid://shopify/Metaobject/${String(300 + index)}`;
      const fields = [
        { key: 'name', value: name },
        { key: 'design', value: JSON.stringify({ ...classicTemplate, templateId }) },
      ];
      return [id, { id, handle: `shelf-${String(index)}`, fields }];
    }),
  );
  const bottles = JSON.parse(
    JSON.stringify(shop.bottles).replace(
      JSON.stringify('["gid://shopify/Metaobject/10"]'),
      JSON.stringify(JSON.stringify(Object.keys(templates))),
    ),
  ) as unknown;
  return { ...shop, templates, bottles };
}
const FOUR: [string, string][] = [
  ['our-wine', 'Wine'],
  ['nussknacker', 'Guard'],
  ['our-other', 'Other'],
  ['foto-kugel', 'Bauble'],
];
const shelfItems = (bottle: Locator) =>
  bottle.getByRole('list', { name: t('admin:templates') }).getByRole('listitem');

test('drags a template to another place in the order', async ({ page }) => {
  const bottle = await openBottle(page, 'Schlegel olive', shelfShop(FOUR));
  const items = shelfItems(bottle);
  // Each says its place in the buyers' order.
  await expect(items).toHaveText([/1.*Wine/, /2.*Guard/, /3.*Other/, /4.*Bauble/]);
  // Onto the left half of "Guard": before it.
  await items.nth(3).dragTo(items.nth(1), { targetPosition: { x: 20, y: 60 } });
  await expect(items).toHaveText([/1.*Wine/, /2.*Bauble/, /3.*Guard/, /4.*Other/]);
  const calls = await shopCalls(page);
  expect(calls).toHaveLength(1);
  expect(fieldOf(calls[0], 'templates')).toBe(
    JSON.stringify([300, 303, 301, 302].map((id) => `gid://shopify/Metaobject/${String(id)}`)),
  );
  // In the gap, where the line is: it counts too.
  const from = await items.nth(3).boundingBox();
  const to = await items.nth(1).boundingBox();
  if (!from || !to) throw new Error('no cards');
  await page.mouse.move(from.x + 20, from.y + 60);
  await page.mouse.down();
  await page.mouse.move(to.x + 20, to.y + 60, { steps: 4 });
  await page.mouse.move(to.x - 6, to.y + 60, { steps: 2 });
  await page.mouse.up();
  await expect(items).toHaveText([/Wine/, /Other/, /Bauble/, /Guard/]);
  // Dropped where it is: nothing to save.
  await items.nth(1).dragTo(items.nth(1), { targetPosition: { x: 20, y: 60 } });
  expect(await shopCalls(page)).toHaveLength(2);
});

test('puts the templates of an occasion first with one click', async ({ page }) => {
  const bottle = await openBottle(page, 'Schlegel olive', shelfShop(FOUR));
  const first = bottle
    .getByRole('group', { name: t('admin:showFirst') })
    .getByRole('button', { name: t('library:occasions.christmas') });
  await first.click();
  await expect(shelfItems(bottle)).toHaveText([/Guard/, /Bauble/, /Wine/, /Other/]);
  await expect(page.getByRole('status')).toHaveText(
    t('admin:shownFirst', {
      occasion: t('library:occasions.christmas'),
      bottle: 'Schlegel olive',
    }),
  );
  await expect(first).toBeDisabled();
  expect(await shopCalls(page)).toHaveLength(1);
});

test('a moved template keeps the focus on its button, for the next step', async ({ page }) => {
  const bottle = await openBottle(page, 'Schlegel olive', shelfShop(FOUR));
  const right = bottle.getByRole('button', { name: `${t('admin:moveRight')}: Wine` });
  await right.click();
  await expect(shelfItems(bottle)).toHaveText([/Guard/, /Wine/, /Other/, /Bauble/]);
  await expect(right).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(shelfItems(bottle)).toHaveText([/Guard/, /Other/, /Wine/, /Bauble/]);
});

test('a bottle with many templates shows the first ones, and all on request', async ({ page }) => {
  const many = Array.from({ length: 30 }, (_, index): [string, string] => [
    'own',
    `No ${String(index)}`,
  ]);
  const bottle = await openBottle(page, 'Schlegel olive', shelfShop(many));
  await expect(shelfItems(bottle)).toHaveCount(14);
  await bottle.getByRole('button', { name: t('admin:showAll', { count: 30 }) }).click();
  await expect(shelfItems(bottle)).toHaveCount(30);
  await bottle.getByRole('button', { name: t('admin:showFewer') }).click();
  await expect(shelfItems(bottle)).toHaveCount(14);
});

test.describe('in German, with its longer words', () => {
  test.use({ locale: 'de-DE' });
  test('no button on a template breaks a word or is cut off', async ({ page }) => {
    const de = createI18n('de').t;
    await openAdmin(page, shelfShop(FOUR));
    await page.getByRole('button', { name: de('admin:bottles'), exact: true }).click();
    const items = page.locator('.admin-shelf-list > li');
    await expect(items).toHaveCount(4);
    await items
      .nth(1)
      .getByRole('button', { name: `${de('admin:unlink')}: Guard` })
      .click();
    await expect(items.nth(1).getByText(de('admin:unlinkAsk'))).toBeVisible();
    await expect(
      items.nth(1).getByRole('button', { name: de('admin:confirmUnlink') }),
    ).toBeFocused();
    const broken = await items.locator('button').evaluateAll((buttons) =>
      buttons
        .filter((button) => {
          // One line of text, inside the button.
          const range = document.createRange();
          range.selectNodeContents(button);
          const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
          const oneLine = button.querySelector('svg') !== null || lines.size === 1;
          return !oneLine || button.scrollWidth > button.clientWidth;
        })
        .map((button) => button.textContent),
    );
    expect(broken).toEqual([]);
    // "Cancel" leads back to where it was asked.
    await items
      .nth(1)
      .getByRole('button', { name: de('admin:cancel') })
      .click();
    await expect(
      items.nth(1).getByRole('button', { name: `${de('admin:unlink')}: Guard` }),
    ).toBeFocused();
  });
});

test('says when a bottle has more templates than buyers can see', async ({ page }) => {
  const ids = Array.from(
    { length: 251 },
    (_, index) => `gid://shopify/Metaobject/${String(100 + index)}`,
  );
  const templates = Object.fromEntries(
    ids.map((id, index) => [
      id,
      {
        id,
        handle: `many-${String(index)}`,
        fields: [{ key: 'name', value: `No ${String(index)}` }],
      },
    ]),
  );
  const bottles = JSON.parse(
    JSON.stringify(shop.bottles).replace(
      JSON.stringify('["gid://shopify/Metaobject/10"]'),
      JSON.stringify(JSON.stringify(ids)),
    ),
  ) as unknown;
  const bottle = await openBottle(page, 'Schlegel olive', { ...shop, templates, bottles });
  await expect(bottle.getByText(t('admin:tooMany', { number: 251, max: 250 }))).toBeVisible();
});

test('asks Claude for a version the app cannot lay out well', async ({ page }) => {
  await openAdmin(page, ideasShop);
  await card(page, ELEGANT).getByRole('checkbox').check();
  await offerOn(page, 'Bordeaux').click();
  await page.getByRole('button', { name: `${t('admin:askClaude')}: ${ELEGANT}` }).click();
  const brief = t('admin:askClaudeBrief', { name: ELEGANT });
  await expect(page.getByLabel(t('admin:requestBrief'))).toHaveValue(brief);
  await expect(page.getByLabel('Bordeaux (80 × 110 mm)')).toBeChecked();
  expect(await shopCalls(page)).toEqual([]);
  await page.getByRole('button', { name: t('admin:requestSend') }).click();
  await expect(page.getByText(t('admin:requestSaved'))).toBeVisible();
  const [call] = await shopCalls(page);
  expect(fieldOf(call, 'brief')).toBe(brief);
  expect(fieldOf(call, 'bottles')).toBe(JSON.stringify(['gid://shopify/Metaobject/4']));
});

test('"Licences" in the template editor shows the notices', async ({ page }) => {
  await openBottle(page, 'Schlegel olive');
  await page.getByRole('button', { name: `${t('admin:edit')}: Gold classic` }).click();
  await page.getByRole('button', { name: t('editor:licences') }).click();
  const notices = page.getByRole('dialog', { name: t('editor:licencesTitle') });
  await expect(notices.getByTestId('licence-notices')).toHaveText(/^zod \d+\.\d+\.\d+ \(MIT\)$/m);
});

const withGraphics: Answers = {
  ...shop,
  definitions: {
    metaobjectDefinitions: {
      nodes: [
        { type: 'bottle', name: 'Bottle' },
        { type: 'label_template', name: 'Label template' },
        { type: 'graphic', name: 'Graphic' },
      ],
    },
  },
  graphics: [
    {
      id: 'gid://shopify/Metaobject/40',
      handle: 'logo',
      fields: [
        { key: 'name', value: 'Our logo', reference: null },
        {
          key: 'file',
          value: 'gid://shopify/GenericFile/5',
          reference: { url: `${SHOP_FILES}/logo.svg?v=1` },
        },
        { key: 'one_colour', value: 'true', reference: null },
      ],
    },
  ],
};

const SVG_INPUT = 'input[type="file"][accept=".svg,image/svg+xml"]';
const graphicsList = (page: Page) => page.getByRole('list', { name: t('admin:graphics') });

async function openGraphics(page: Page, answers: Answers) {
  await openAdmin(page, answers);
  await openTab(page, 'settings');
}

test("lists the shop's graphics and uploads a new one through Shopify", async ({ page }) => {
  await openGraphics(page, withGraphics);
  const logo = graphicsList(page).getByRole('listitem').filter({ hasText: 'Our logo' });
  await expect(logo.locator('img')).toHaveAttribute('src', /^data:image\/svg\+xml/);

  await chooseFile(page, SVG_INPUT, 'divider.svg', 'image/svg+xml', {
    text: '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 2"><path d="M0 1H20" stroke="#000"/></svg>',
  });
  await page.getByLabel(t('admin:graphicName'), { exact: true }).fill('Divider');
  const uploads: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith(UPLOAD_TARGET)) uploads.push(request.method());
  });
  await page.getByRole('button', { name: t('admin:upload') }).click();
  const graphics = page.getByRole('region', { name: t('admin:graphics') });
  await expect(graphics.getByRole('status')).toHaveText(t('admin:uploaded', { name: 'Divider' }));
  expect(uploads).toEqual(['POST']);
  const calls = await shopCalls(page);
  expect(calls.map((call) => Object.keys(call)[0])).toEqual(['staged', 'file', 'create']);
  expect(JSON.stringify(calls[2])).toContain('"type":"graphic"');
  await expect(graphicsList(page).getByRole('listitem')).toHaveCount(2);
});

test('refuses a file that is not a plain drawing, before anything is uploaded', async ({
  page,
}) => {
  await openGraphics(page, withGraphics);
  await chooseFile(page, SVG_INPUT, 'bad.svg', 'image/svg+xml', {
    text: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><script>alert(1)</script></svg>',
  });
  await page.getByRole('button', { name: t('admin:upload') }).click();
  await expect(page.getByRole('alert')).toContainText('<script>');
  expect(await shopCalls(page)).toEqual([]);
});

test("the template editor offers the shop's graphics first", async ({ page }) => {
  await openBottle(page, 'Schlegel olive', withGraphics);
  await page.getByRole('button', { name: `${t('admin:edit')}: Gold classic` }).click();
  await openGraphicsBlock(page);
  const gallery = page.getByRole('region', { name: t('editor:graphics.title') });
  await expect(gallery.getByLabel(t('editor:graphics.category'), { exact: true })).toHaveValue(
    'shop',
  );
  await expect(gallery.getByRole('button', { name: 'Our logo', exact: true })).toBeVisible();
});

test('a shop without the Graphic definition: says what to create, the bottles still work', async ({
  page,
}) => {
  await openGraphics(page, shop);
  await expect(page.getByText(t('admin:graphicsMissing'))).toBeVisible();
  await openTab(page, 'bottles');
  await expect(shelf(page, 'Schlegel olive')).toBeVisible();
});

test('a draft graphic is marked, and "Show in the shop" makes it active', async ({ page }) => {
  const draft = {
    id: 'gid://shopify/Metaobject/41',
    handle: 'draft-logo',
    capabilities: { publishable: { status: 'DRAFT' } },
    fields: [
      { key: 'name', value: 'Draft logo', reference: null },
      { key: 'file', value: 'f', reference: { url: `${SHOP_FILES}/draft.svg?v=1` } },
      { key: 'one_colour', value: 'false', reference: null },
    ],
  };
  await openGraphics(page, { ...withGraphics, graphics: [draft] });
  const item = graphicsList(page).getByRole('listitem').filter({ hasText: 'Draft logo' });
  await expect(item).toContainText(t('admin:draft'));
  await item.getByRole('button', { name: `${t('admin:publish')}: Draft logo` }).click();
  await expect(item).not.toContainText(t('admin:draft'));
  const [call] = await shopCalls(page);
  expect(call?.update?.id).toBe('gid://shopify/Metaobject/41');
  expect(JSON.stringify(call?.update)).toContain('"status":"ACTIVE"');
});

test('warns when the shop page cannot read the graphics (storefront access off)', async ({
  page,
}) => {
  const hidden: Answers = {
    ...withGraphics,
    definitions: {
      metaobjectDefinitions: {
        nodes: [
          { type: 'bottle', name: 'Bottle' },
          { type: 'graphic', name: 'Graphic', access: { storefront: 'NONE' } },
        ],
      },
    },
  };
  await openGraphics(page, hidden);
  await expect(page.getByText(t('admin:storefrontOff'))).toBeVisible();
});

/** A stored collar template: a cream band with a bordeaux bar. */
const goldBand = {
  format: 'fonsultancy-wine-collar',
  schemaVersion: 6,
  background: '#f2ede4',
  seal: false,
  widthMm: 50,
  heightMm: 16,
  elements: [
    {
      id: 'bar',
      type: 'shape',
      shape: 'rect',
      x: 5,
      y: 3,
      width: 40,
      height: 10,
      rotation: 0,
      opacity: 1,
      style: { fill: '#7b1e3a', stroke: null, strokeWidthMm: 0, cornerRadiusMm: 0 },
    },
  ],
};

/**
 * A shop whose Riesling bottle (Schlegel) and Champagner bottle offer a collar label with one
 * collar template.
 */
const withCollars: Answers = {
  ...shop,
  definitions: {
    metaobjectDefinitions: {
      nodes: [
        { type: 'bottle', name: 'Bottle' },
        { type: 'label_template', name: 'Label template' },
        { type: 'collar_template', name: 'Collar template' },
      ],
    },
  },
  templates: {
    ...shop.templates,
    'gid://shopify/Metaobject/70': {
      id: 'gid://shopify/Metaobject/70',
      handle: 'gold-band',
      fields: [
        { key: 'name', value: 'Gold band' },
        { key: 'design', value: JSON.stringify(goldBand) },
      ],
    },
  },
  bottles: {
    metaobjects: {
      nodes: [
        {
          id: 'gid://shopify/Metaobject/3',
          handle: 'sekt',
          displayName: 'Riesling',
          fields: [
            { key: 'shape', value: 'schlegel-750' },
            { key: 'collar', value: 'true' },
            { key: 'collar_templates', value: '["gid://shopify/Metaobject/70"]' },
          ],
        },
        {
          id: 'gid://shopify/Metaobject/4',
          handle: 'champagne',
          displayName: 'Champagner',
          fields: [
            { key: 'shape', value: 'champagne-750' },
            { key: 'collar', value: 'true' },
            { key: 'collar_templates', value: '["gid://shopify/Metaobject/70"]' },
          ],
        },
        {
          id: 'gid://shopify/Metaobject/1',
          handle: 'schlegel-olive',
          displayName: 'Schlegel olive',
          fields: [{ key: 'shape', value: 'schlegel-750' }],
        },
      ],
    },
  },
};

const collarList = (bottle: Locator) =>
  bottle.getByRole('list', { name: t('admin:collarTemplates') });

async function openCollarBottle(page: Page, name: string) {
  return openBottle(page, name, withCollars);
}

test('a bottle with a collar label lists its collar templates with a drawn preview', async ({
  page,
}) => {
  const bottle = await openCollarBottle(page, 'Riesling');
  const item = collarList(bottle).getByRole('listitem').filter({ hasText: 'Gold band' });
  await expect(item.locator('img')).toHaveAttribute('src', /^data:image\/png/, { timeout: 20_000 });
});

/** A design file from an order (Content → Files), with the collar label switched on. */
const ORDER_DESIGN_ID = '12340d09-06f2-4e7e-a292-555333ec0af6';
const orderDesign = (patch: Record<string, unknown> = {}) => ({
  ...classicTemplate,
  designId: ORDER_DESIGN_ID,
  bottleId: 'schlegel-750',
  collar: { enabled: true, text: 'Riesling', background: '#ffffff' },
  ...patch,
});
const ORDER_FILE = `order-1016-design-${ORDER_DESIGN_ID}.json`;

async function chooseDesignFile(page: Page, name: string, content: unknown) {
  const text = typeof content === 'string' ? content : JSON.stringify(content);
  await chooseFile(page, '.admin-print input[type="file"]', name, 'application/json', { text });
}

test("prints an order's design file with its bottle: label and collar, made here, nothing sent", async ({
  page,
}) => {
  await captureDownloads(page);
  const requests = await openAdmin(page, withCollars);
  await openTab(page, 'orders');
  await expect(page.getByRole('heading', { name: t('admin:printTitle') })).toBeVisible();
  const before = requests.length;
  await chooseDesignFile(page, ORDER_FILE, orderDesign());
  const print = page.getByRole('region', { name: t('admin:printTitle') });
  await expect(print.getByRole('status')).toContainText(ORDER_DESIGN_ID);
  await expect(print.getByRole('status')).toContainText('classic');
  // The page finds the bottle by itself: this shape, with the collar label the design has.
  await expect(print.getByLabel(t('admin:printBottle')).locator('option:checked')).toHaveText(
    'Riesling',
  );

  const { name, bytes } = await download(page, t('admin:printDownload'));
  expect(name).toBe(`order-1016-design-${ORDER_DESIGN_ID}-print.pdf`);
  const pages = await inspectPdf(bytes);
  // As the order PDF: the label with 3 mm bleed on each side, the collar on page 2.
  expect(pages).toHaveLength(2);
  expect(pages[0]?.widthMm).toBeCloseTo(96, 0);
  expect(pages[0]?.heightMm).toBeCloseTo(126, 0);
  // Read and made in the browser: at most the admin's own files (the PDF code) load.
  expect(requests.slice(before).filter((url) => !url.startsWith(`${ADMIN}/`))).toEqual([]);
});

test('says when a design file was made for another bottle or label size, and still prints it', async ({
  page,
}) => {
  await captureDownloads(page);
  await openAdmin(page, withCollars);
  await openTab(page, 'orders');
  await chooseDesignFile(
    page,
    ORDER_FILE,
    orderDesign({ bottleId: 'champagne-750', labelSize: { widthMm: 100, heightMm: 80 } }),
  );
  // Its own bottle is found; chosen for another one, the page says so.
  const choice = page.getByLabel(t('admin:printBottle'));
  await expect(choice.locator('option:checked')).toHaveText('Champagner');
  await choice.selectOption({ label: 'Riesling' });
  await expect(
    page.getByText(t('admin:printOtherBottle', { bottle: 'champagne-750' })),
  ).toBeVisible();
  await expect(
    page.getByText(t('admin:printOtherSize', { width: '100', height: '80' })),
  ).toBeVisible();
  const { bytes } = await download(page, t('admin:printDownload'));
  expect((await inspectPdf(bytes))[0]?.widthMm).toBeCloseTo(106, 0);
});

test('refuses a file that is not a valid design file, with the reason', async ({ page }) => {
  await openAdmin(page, withCollars);
  await openTab(page, 'orders');
  await chooseDesignFile(page, 'notes.json', '{ "hello": 1 }');
  await expect(page.getByRole('alert')).toContainText('notes.json');
  await expect(page.getByRole('button', { name: t('admin:printDownload') })).toHaveCount(0);
});

test('a bottle without a collar label shows no collar templates, and says why', async ({
  page,
}) => {
  const bottle = await openCollarBottle(page, 'Schlegel olive');
  await expect(bottle.getByText(t('admin:collarNotOffered'))).toBeVisible();
  await expect(collarList(bottle)).toHaveCount(0);
  await expect(bottle.getByRole('button', { name: t('admin:newCollarTemplate') })).toHaveCount(0);
});

test("creates a collar template on the bottle's front area, without photos, and links it", async ({
  page,
}) => {
  const bottle = await openCollarBottle(page, 'Riesling');
  await bottle.getByRole('button', { name: t('admin:newCollarTemplate') }).click();
  await page.getByLabel(t('admin:templateName'), { exact: true }).fill('Cream band');
  await page.getByLabel(t('admin:collarBackground'), { exact: true }).fill('#1d1a2b');
  // No photos on a collar template; texts at most 120 characters.
  await expect(page.locator('input[type="file"][accept*="image"]')).toHaveCount(0);
  await page.getByRole('button', { name: t('editor:addText') }).click();
  await page.getByTestId('label-canvas').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('textbox', { name: t('editor:textOnLabel') })).toHaveAttribute(
    'maxlength',
    '120',
  );
  await page.keyboard.press('Escape');
  await typeOnLabel(page, 'WEINGUT SONNENHANG');
  await page.getByRole('button', { name: t('admin:save') }).click();
  await expect(page.getByRole('status')).toHaveText(t('admin:saved'));

  const calls = await shopCalls(page);
  const created = calls.find((call) => call.create)?.create as {
    metaobject: { type: string; fields: { key: string; value: string }[] };
  };
  expect(created.metaobject.type).toBe('collar_template');
  const stored = JSON.parse(
    created.metaobject.fields.find((field) => field.key === 'design')?.value ?? '{}',
  ) as typeof goldBand & { elements: { text?: string }[] };
  expect(stored.format).toBe('fonsultancy-wine-collar');
  expect(stored.background).toBe('#1d1a2b');
  expect(stored.seal).toBeNull();
  // The Riesling bottle's whole collar sheet (fixed by the bottle, not chosen): about once
  // around the neck, and tall enough for the seal (twice the 18 mm collar).
  expect(stored.widthMm).toBeGreaterThan(80);
  expect(stored.heightMm).toBeGreaterThanOrEqual(36);
  expect(stored.elements[0]?.text).toBe('WEINGUT SONNENHANG');
  const linked = calls.filter((call) => call.update).at(-1)?.update as {
    metaobject: { fields: { key: string; value: string }[] };
  };
  expect(linked.metaobject.fields[0]).toEqual({
    key: 'collar_templates',
    value: JSON.stringify(['gid://shopify/Metaobject/70', 'gid://shopify/Metaobject/new']),
  });
});

/** One CSS millimetre in CSS pixels (96 per inch): about real size on a screen. */
const CSS_PX_PER_MM = 96 / 25.4;

test('on a desktop the collar is shown at most at its printed size, layers and properties left of it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 2240, height: 1260 });
  const bottle = await openCollarBottle(page, 'Champagner');
  await collarList(bottle)
    .getByRole('button', { name: `${t('admin:edit')}: Gold band` })
    .click();
  const canvas = page.locator('.label-canvas');
  await expect(canvas).toBeVisible();
  const sheet = collarSheet(bottleShape('champagne-750'));
  const printed = (sheet?.widthMm ?? 0) * CSS_PX_PER_MM;
  const box = await canvas.boundingBox();
  expect(box?.width ?? 0).toBeLessThanOrEqual(printed + 1);
  expect(box?.width ?? 0).toBeGreaterThan(printed - 2);
  // The layers and the properties on the left, the 3D bottle below the collar.
  for (const left of [page.locator('.editor-layers-area'), page.locator('.editor-panel')]) {
    const area = await left.boundingBox();
    expect((area?.x ?? 0) + (area?.width ?? 0)).toBeLessThanOrEqual(box?.x ?? 0);
  }
  const preview = await page.locator('.editor-preview').boundingBox();
  expect(preview?.y ?? 0).toBeGreaterThanOrEqual((box?.y ?? 0) + (box?.height ?? 0));
});

test('on a phone the collar fills the width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const bottle = await openCollarBottle(page, 'Champagner');
  await collarList(bottle)
    .getByRole('button', { name: `${t('admin:edit')}: Gold band` })
    .click();
  const canvas = page.locator('.label-canvas');
  await expect(canvas).toBeVisible();
  const editorWidth = (await page.locator('.editor').boundingBox())?.width ?? 0;
  expect((await canvas.boundingBox())?.width ?? 0).toBeGreaterThan(editorWidth - 2);
});

test('edits a collar template and saves it back', async ({ page }) => {
  const bottle = await openCollarBottle(page, 'Riesling');
  await collarList(bottle)
    .getByRole('button', { name: `${t('admin:edit')}: Gold band` })
    .click();
  await expect(page.getByLabel(t('admin:collarBackground'), { exact: true })).toHaveValue(
    '#f2ede4',
  );
  await page.getByLabel(t('admin:templateName'), { exact: true }).fill('Gold band 2');
  await page.getByRole('button', { name: t('admin:save') }).click();
  await expect(page.getByRole('status')).toHaveText(t('admin:saved'));
  const [call] = await shopCalls(page);
  expect(call?.update?.id).toBe('gid://shopify/Metaobject/70');
  expect(JSON.stringify(call?.update)).toContain('Gold band 2');
  expect(JSON.stringify(call?.update)).toContain('fonsultancy-wine-collar');
});

for (const kind of ['label', 'collar'] as const) {
  test(`${kind} template: when the bottle refuses it, saving again links the same entry (no second entry)`, async ({
    page,
  }) => {
    const bottle = await openBottle(page, 'Riesling', { ...withCollars, refuseLinks: 2 });
    await bottle
      .getByRole('button', {
        name: t(kind === 'label' ? 'admin:newTemplate' : 'admin:newCollarTemplate'),
      })
      .click();
    await page.getByRole('button', { name: t('admin:save') }).click();
    const alert = page.getByRole('alert');
    await expect(alert).toContainText('select a metaobject');
    await expect(alert).toContainText(kind === 'label' ? '"templates"' : '"collar_templates"');

    // Refused again: the same message.
    await page.getByRole('button', { name: t('admin:save') }).click();
    await expect(alert).toContainText(kind === 'label' ? '"templates"' : '"collar_templates"');

    await page.getByRole('button', { name: t('admin:save') }).click();
    await expect(page.getByRole('status')).toHaveText(t('admin:saved'));
    const calls = await shopCalls(page);
    expect(calls.filter((call) => call.create)).toHaveLength(1);
    const link = calls.filter((call) => call.update).at(-1)?.update as {
      metaobject: { fields: { key: string; value: string }[] };
    };
    expect(link.metaobject.fields[0]).toEqual(
      kind === 'label'
        ? { key: 'templates', value: JSON.stringify(['gid://shopify/Metaobject/new']) }
        : {
            key: 'collar_templates',
            value: JSON.stringify(['gid://shopify/Metaobject/70', 'gid://shopify/Metaobject/new']),
          },
    );
  });
}

test('designs a collar template on the whole sheet: band and seal as one, with a photo spot', async ({
  page,
}) => {
  const bottle = await openCollarBottle(page, 'Riesling');
  await bottle.getByRole('button', { name: t('admin:newCollarTemplate') }).click();
  await page.getByLabel(t('admin:templateName'), { exact: true }).fill('Seal band');
  // One designer for band and seal (no switch between them), on the sheet as printed.
  await expect(page.getByText(t('admin:collarSheet', { size: '' }).slice(0, 30))).toBeVisible();
  const paper = page.locator('.konvajs-content canvas').first();
  await page.getByLabel(t('admin:withSeal')).check();
  await page.getByLabel(t('admin:sealPhoto')).check();
  await page.getByRole('button', { name: t('editor:addText') }).click();
  await typeOnLabel(page, 'WEINGUT');
  await page.getByRole('button', { name: t('editor:addText') }).click();
  await typeOnLabel(page, '2024');
  await expect(paper).toBeVisible();
  await page.getByRole('button', { name: t('admin:save') }).click();
  await expect(page.getByRole('status')).toHaveText(t('admin:saved'));

  const calls = await shopCalls(page);
  const created = calls.find((call) => call.create)?.create as {
    metaobject: { fields: { key: string; value: string }[] };
  };
  const stored = JSON.parse(
    created.metaobject.fields.find((field) => field.key === 'design')?.value ?? '{}',
  ) as {
    schemaVersion: number;
    elements: { text?: string }[];
    seal: unknown;
  };
  expect(stored.schemaVersion).toBe(COLLAR_TEMPLATE_VERSION);
  // Both texts in the one design; the seal only says whether it has a photo spot.
  expect(stored.elements.map((element) => element.text)).toEqual(['WEINGUT', '2024']);
  expect(stored.seal).toEqual({ photo: true });
});

test('a collar template without a seal is stored with seal null; switching it off removes it', async ({
  page,
}) => {
  const bottle = await openCollarBottle(page, 'Riesling');
  await bottle.getByRole('button', { name: t('admin:newCollarTemplate') }).click();
  await page.getByLabel(t('admin:withSeal')).check();
  await page.getByLabel(t('admin:withSeal')).uncheck();
  await expect(page.getByLabel(t('admin:sealPhoto'))).toHaveCount(0);
  await page.getByRole('button', { name: t('admin:save') }).click();
  await expect(page.getByRole('status')).toHaveText(t('admin:saved'));
  const calls = await shopCalls(page);
  const created = calls.find((call) => call.create)?.create as {
    metaobject: { fields: { key: string; value: string }[] };
  };
  const stored = JSON.parse(
    created.metaobject.fields.find((field) => field.key === 'design')?.value ?? '{}',
  ) as { seal: unknown };
  expect(stored.seal).toBeNull();
});

const DESIGN_A = 'order-1022-design-ff02686e-76e2-4a36-886b-4fe49b570bf1.json';
const DESIGN_B = 'order-1020-design-aa0a2223-4174-41a2-8129-6b243b6f77ac.json';
const DESIGN_GONE = 'order-1021-design-9aeba48e-825c-4c65-b41a-6e4106c68575.json';
const withDeletions: Answers = {
  ...shop,
  deletionList: JSON.stringify([
    { file: DESIGN_A, reason: 'removed', date: '2026-12-14' },
    { file: DESIGN_GONE, reason: 'removed', date: '2026-12-14' },
    { file: DESIGN_B, reason: 'older version', date: '2026-12-15' },
  ]),
  shopFiles: [
    { id: 'gid://shopify/GenericFile/1', url: `${SHOP_FILES}/files/${DESIGN_A}?v=1` },
    { id: 'gid://shopify/GenericFile/2', url: `${SHOP_FILES}/files/${DESIGN_B}?v=1` },
    // Only starts like a listed name: never deleted.
    {
      id: 'gid://shopify/GenericFile/3',
      url: `${SHOP_FILES}/files/${DESIGN_A.replace('.json', '_1.json')}?v=1`,
    },
  ],
};

test('lists the designs to delete and deletes exactly their files after a confirmation', async ({
  page,
}) => {
  const requests = await openAdmin(page, withDeletions);
  await openTab(page, 'orders');
  const section = page.getByRole('region', { name: t('admin:deletionTitle') });
  const table = section.getByRole('table', { name: t('admin:deletionTitle') });
  await expect(table.getByRole('row')).toHaveCount(4);
  await expect(table).toContainText(DESIGN_A);
  await expect(table).toContainText(t('admin:deletionRemoved'));
  await expect(table).toContainText(t('admin:deletionOlder'));
  await expect(table).toContainText('2026-12-15');

  await section.getByRole('button', { name: t('admin:deletionDelete', { count: 3 }) }).click();
  // Nothing is deleted before the confirmation.
  expect(
    await page.evaluate(() => (window as unknown as { shopCalls?: unknown[] }).shopCalls ?? []),
  ).toEqual([]);
  await section.getByRole('button', { name: t('admin:deletionConfirm') }).click();

  await expect(section.getByRole('status')).toContainText(t('admin:deletionDone', { count: 2 }));
  // The file not found is named, and stays on the list until taken off on purpose.
  await expect(section.getByRole('alert')).toContainText(DESIGN_GONE);
  const calls = await page.evaluate(
    () => (window as unknown as { shopCalls?: unknown[] }).shopCalls ?? [],
  );
  expect(calls[0]).toEqual({
    deleteFiles: { fileIds: ['gid://shopify/GenericFile/1', 'gid://shopify/GenericFile/2'] },
  });
  await expect(table.getByRole('row')).toHaveCount(2);
  await expect(table).toContainText(DESIGN_GONE);

  await section.getByRole('button', { name: t('admin:deletionDrop', { count: 1 }) }).click();
  await expect(section.getByText(t('admin:deletionNone'))).toBeVisible();
  const last = await page.evaluate(
    () => (window as unknown as { deletionList?: string }).deletionList,
  );
  expect(last).toBe('[]');
  // Only the shop's own Admin API (and the page's own files): nothing else.
  expect(requests.every((url) => url.startsWith(ADMIN) || url.startsWith(APP_BRIDGE))).toBe(true);
});

// "Photo styles" (AGENTS.md, "Photo styles", point 1): the admin page puts its own style files
// into the shop's Files once.
test("installs the photo style files into the shop's Files, each once under its own name", async ({
  page,
}) => {
  const requests = await openAdmin(page, shop);
  await openTab(page, 'settings');
  const section = page.getByRole('region', { name: t('admin:stylesTitle') });
  await expect(section.getByText(t('admin:stylesMissing'))).toHaveCount(4);

  await section.getByRole('button', { name: t('admin:stylesInstall') }).click();
  await expect(section.getByRole('status')).toHaveText(t('admin:stylesDone'), { timeout: 30_000 });
  await expect(section.getByText(t('admin:stylesInstalled'))).toHaveCount(4);
  await expect(section.getByRole('button', { name: t('admin:stylesInstall') })).toHaveCount(0);

  const calls = await page.evaluate(
    () => (window as unknown as { shopCalls?: unknown[] }).shopCalls ?? [],
  );
  const staged = calls
    .filter((call): call is { staged: { input: { filename: string }[] } } =>
      Object.hasOwn(call as object, 'staged'),
    )
    .map((call) => call.staged.input[0]?.filename);
  expect(staged).toEqual([
    'wine-label-style-runtime-1.31.1.wasm.gz',
    'wine-label-style-udnie-1.onnx',
    'wine-label-style-sketch-1.onnx',
    'wine-label-style-ink-1.onnx',
  ]);
  // The admin page's own files, Shopify's upload target and the Admin API: nothing else.
  expect(
    requests.every(
      (url) => url.startsWith(ADMIN) || url.startsWith(APP_BRIDGE) || url.startsWith(UPLOAD_TARGET),
    ),
  ).toBe(true);
});

test('says when there is nothing to delete', async ({ page }) => {
  await openAdmin(page, shop);
  await openTab(page, 'orders');
  const section = page.getByRole('region', { name: t('admin:deletionTitle') });
  await expect(section.getByText(t('admin:deletionNone'))).toBeVisible();
  await expect(section.getByRole('button')).toHaveCount(0);
});

// "Template ideas" (AGENTS.md, "Template ideas"; docs/specs/admin.md): a request for two bottles,
// one of them since changed to another label size, and two ideas Claude Code made for it: one
// that passes every check, and one whose wine text is too small to print.
const IDEA_REQUEST = 'gid://shopify/Metaobject/50';

function ideaEntry(id: string, candidate: Candidate, design: unknown) {
  const details = Object.fromEntries(Object.entries(candidate).filter(([key]) => key !== 'status'));
  return {
    id,
    handle: candidate.id,
    fields: [
      { key: 'request', value: IDEA_REQUEST },
      { key: 'details', value: JSON.stringify(details) },
      { key: 'design', value: JSON.stringify(design) },
      { key: 'status', value: 'pending_review' },
    ],
  };
}

const bottleEntry = (id: number, name: string, shape: string, size: [number, number] | null) => ({
  id: `gid://shopify/Metaobject/${String(id)}`,
  handle: name.toLowerCase().replace(/ /g, '-'),
  displayName: name,
  fields: [
    { key: 'shape', value: shape },
    ...(size
      ? [
          { key: 'label_width_mm', value: String(size[0]) },
          { key: 'label_height_mm', value: String(size[1]) },
        ]
      : []),
    ...(id === 1 ? [{ key: 'templates', value: '["gid://shopify/Metaobject/10"]' }] : []),
  ],
});

const ideasShop: Answers = {
  ...shop,
  definitions: {
    metaobjectDefinitions: {
      nodes: [
        { type: 'bottle', name: 'Bottle' },
        { type: 'label_template', name: 'Label template' },
        { type: 'template_request', name: 'Template request' },
        { type: 'template_idea', name: 'Template idea' },
      ],
    },
  },
  bottles: {
    metaobjects: {
      nodes: [
        bottleEntry(1, 'Schlegel olive', 'schlegel-750', [90, 120]),
        bottleEntry(2, 'Champagne gold', 'champagne-750', null),
        bottleEntry(3, 'Schlegel green', 'schlegel-750', [90, 120]),
        bottleEntry(4, 'Bordeaux', 'bordeaux-750', [80, 110]),
      ],
    },
  },
  requests: [
    {
      id: IDEA_REQUEST,
      handle: 'request-1',
      fields: [
        { key: 'brief', value: 'Weddings, playful' },
        {
          key: 'bottles',
          value: JSON.stringify(['gid://shopify/Metaobject/1', 'gid://shopify/Metaobject/4']),
        },
        { key: 'idea_count', value: '2' },
        { key: 'status', value: 'done' },
        { key: 'requested_at', value: '2026-12-17T09:00:00Z' },
        { key: 'note', value: 'Two ideas for 90 × 120 mm.' },
      ],
    },
  ],
  ideas: [
    ideaEntry('gid://shopify/Metaobject/60', sampleCandidate({ id: 'quiet-gold' }), {
      ...sampleDesign(),
      templateId: 'quiet-gold',
    }),
    ideaEntry(
      'gid://shopify/Metaobject/61',
      sampleCandidate({ id: 'tiny-type', title: { de: 'Winzige Schrift', en: 'Tiny Type' } }),
      {
        // Another layout (no frame, other font and colour), so it is no near copy of the first.
        ...sampleDesign([
          sampleText(
            'estate',
            { x: 8, y: 8, width: 74 },
            { fontFamily: 'Inter', color: '#1d3557' },
          ),
          sampleText(
            'wine',
            { x: 8, y: 60, width: 74 },
            { fontFamily: 'Inter', color: '#1d3557', fontSizePt: 4 },
          ),
          sampleText(
            'vintage',
            { x: 8, y: 100, width: 74 },
            { fontFamily: 'Inter', color: '#1d3557' },
          ),
        ]),
        templateId: 'tiny-type',
      },
    ),
  ],
};

/** Today as the page writes it (YYYY-MM-DD, local time). */
function today() {
  const now = new Date();
  const two = (value: number) => String(value).padStart(2, '0');
  return `${String(now.getFullYear())}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

async function openIdeas(page: Page) {
  const requests = await openAdmin(page, ideasShop);
  // The tab says how many wait, before it is opened.
  await expect(page.getByTitle(t('admin:ideasWaiting', { count: 2 }))).toHaveText('2');
  await openTab(page, 'ideas');
  await expect(page.getByRole('heading', { level: 2, name: t('admin:ideasTitle') })).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 3, name: t('admin:draftsToReview', { count: 2 }) }),
  ).toBeVisible();
  return requests;
}

/** Opens a draft from its picture; its side panel. */
async function openDraft(page: Page, name: string) {
  await page.getByRole('button', { name: t('admin:draftOpen', { name }) }).click();
  const panel = page.getByRole('complementary', { name });
  await expect(panel.getByRole('heading', { name })).toBeFocused();
  return panel;
}

test('template ideas: a bottle asks for drafts at exactly its label size, in three steps', async ({
  page,
}) => {
  const bottle = await openBottle(page, 'Schlegel olive', ideasShop);
  await expect(bottle).toContainText('90 × 120 mm');
  await bottle.getByRole('button', { name: t('admin:requestIdeas') }).click();

  await page.getByRole('button', { name: t('admin:requestSend') }).click();
  await expect(page.getByRole('alert')).toHaveText(t('admin:requestNeedsBrief'));
  // 1. An occasion, as in the shop's step 1, and the shop owner's own words.
  const occasions = page.getByRole('group', { name: t('admin:requestOccasion') });
  await expect(occasions.getByRole('button')).toHaveCount(6);
  await occasions.getByRole('button', { name: t('library:occasions.wedding') }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByLabel(t('admin:requestBrief')).fill('playful');
  // 2. Bottles with a label size, with their pictures.
  await expect(page.getByLabel('Schlegel olive (90 × 120 mm)')).toBeChecked();
  await expect(
    page.getByLabel(t('admin:requestBottleNoSize', { name: 'Champagne gold' })),
  ).toBeDisabled();
  await expect(page.locator('.admin-request-bottle svg')).toHaveCount(4);
  await page.getByLabel('Schlegel green (90 × 120 mm)').check();
  // 3. Three drafts to start with, up to ten; the page says what Claude will make.
  const count = page.getByLabel(t('admin:requestCount'));
  await expect(count).toHaveValue('3');
  await expect(count.getByRole('option')).toHaveCount(10);
  await count.selectOption('2');
  const groups = 'Schlegel olive, Schlegel green (90 × 120 mm)';
  await expect(page.getByText(t('admin:requestSummary', { count: 2, groups }))).toBeVisible();
  await page.getByLabel('Bordeaux (80 × 110 mm)').check();
  await expect(
    page.getByText(
      t('admin:requestSummaryEach', {
        count: 2,
        total: 4,
        groups: `${groups} and Bordeaux (80 × 110 mm)`,
      }),
    ),
  ).toBeVisible();
  await page.getByLabel('Bordeaux (80 × 110 mm)').uncheck();
  await page.getByRole('button', { name: t('admin:requestSend') }).click();
  await expect(page.getByText(t('admin:requestSaved'))).toBeVisible();

  const [call] = await shopCalls(page);
  expect((call?.create?.metaobject as { type: string }).type).toBe('template_request');
  expect(fieldOf(call, 'brief')).toBe(`${t('library:occasions.wedding')}: playful`);
  expect(fieldOf(call, 'bottles')).toBe(
    JSON.stringify(['gid://shopify/Metaobject/1', 'gid://shopify/Metaobject/3']),
  );
  expect(fieldOf(call, 'idea_count')).toBe('2');
  expect(fieldOf(call, 'status')).toBe('open');
  expect(Date.parse(fieldOf(call, 'requested_at') ?? '')).not.toBeNaN();

  // The bottle's own drafts: the page opens with this bottle chosen.
  await page.getByRole('button', { name: t('admin:ideasOpen') }).click();
  await expect(page.getByLabel(t('admin:ideasFilter'))).toHaveValue('gid://shopify/Metaobject/1');
  await expect(
    page.getByRole('heading', { level: 3, name: t('admin:draftsToReview', { count: 2 }) }),
  ).toBeVisible();
});

test('template ideas: a bottle without a label size gets no ideas', async ({ page }) => {
  const bottle = await openBottle(page, 'Champagne gold', ideasShop);
  await expect(bottle.getByText(t('admin:bottleIdeasNoSize'))).toBeVisible();
  await expect(bottle.getByRole('button', { name: t('admin:requestIdeas') })).toHaveCount(0);
});

test('template ideas: each draft is checked and drawn here, and approved with one click', async ({
  page,
}) => {
  const requests = await openIdeas(page);
  const before = requests.length;
  // The request, with its steps, worked out by the page: the label size that got none is named.
  await page.getByText(t('admin:draftsRequests', { count: 1 })).click();
  await expect(page.getByText('Weddings, playful')).toBeVisible();
  await expect(page.getByText(t('admin:stepReady', { count: 2 }))).toBeVisible();
  await expect(page.getByText(t('admin:stepMissing', { sizes: '80 × 110 mm' }))).toBeVisible();
  await expect(page.getByText('Two ideas for 90 × 120 mm.')).toHaveCount(0);

  const tiny = await openDraft(page, 'Tiny Type');
  await expect(tiny.getByText(t('admin:ideaIssueFontSize'))).toBeVisible({ timeout: 20_000 });
  await expect(tiny.getByText(t('admin:ideaCannotApprove'))).toBeVisible();
  await expect(tiny.getByRole('button', { name: t('admin:draftApprove') })).toHaveCount(0);

  const good = await openDraft(page, 'Quiet Gold');
  await expect(tiny).toHaveCount(0);
  await expect(good.getByText(t('admin:ideaPassed'))).toBeVisible({ timeout: 20_000 });
  await expect(
    good.getByRole('img', { name: `Quiet Gold: ${t('admin:ideaPreview')}` }),
  ).toBeVisible();
  await good.getByRole('button', { name: t('admin:ideaStressPreview') }).click();
  await expect(
    good.getByRole('img', { name: `Quiet Gold: ${t('admin:ideaStressPreview')}` }),
  ).toBeVisible();
  // Claude's description, and the shop owner's own words.
  await expect(good.getByText('A centred label with a thin gold frame.')).toBeVisible();
  await expect(good.getByText('Weddings, playful')).toBeVisible();

  // One click with the defaults: the requested bottle of exactly its label size. Under "More
  // options" another one of that size, the name; the requested bottle whose label changed since
  // is named.
  await expect(
    good.getByText(t('admin:draftAddHint', { bottles: 'Schlegel olive' })),
  ).toBeVisible();
  await good.getByText(t('admin:draftOptions')).click();
  await expect(good.getByLabel('Schlegel olive')).toBeChecked();
  await expect(good.getByLabel('Schlegel green')).not.toBeChecked();
  await expect(good.getByLabel('Bordeaux')).toHaveCount(0);
  await expect(good.getByLabel('Champagne gold')).toHaveCount(0);
  await expect(
    good.getByText(
      t('admin:ideaResized', { name: 'Bordeaux', size: '90 × 120 mm', now: '80 × 110 mm' }),
    ),
  ).toBeVisible();

  await good.getByLabel('Schlegel green').check();
  await good.getByLabel(t('admin:ideaName')).fill('Quiet gold for weddings');
  await good.getByRole('button', { name: t('admin:draftApprove') }).click();
  await expect(
    good.getByText(t('admin:draftApprovedOn', { bottles: 'Schlegel olive, Schlegel green' })),
  ).toBeVisible();
  await expect(good.getByText(t('admin:ideaApproved', { date: today() }))).toBeVisible();
  await expect(good.getByRole('button', { name: t('admin:draftApprove') })).toHaveCount(0);
  // It leaves the drafts to review.
  await expect(
    page.getByRole('heading', { level: 3, name: t('admin:draftsToReview', { count: 1 }) }),
  ).toBeVisible();
  await expect(page.getByText(t('admin:draftsApproved', { count: 1 }))).toBeVisible();

  const [create, linkOlive, linkGreen, decision] = await shopCalls(page);
  expect((create?.create?.metaobject as { type: string }).type).toBe('label_template');
  expect(fieldOf(create, 'name')).toBe('Quiet gold for weddings');
  expect(JSON.parse(fieldOf(create, 'design') ?? '{}')).toMatchObject({
    templateId: 'quiet-gold',
    bottleId: 'schlegel-750',
    labelSize: { widthMm: 90, heightMm: 120 },
  });
  expect(linkOlive?.update?.id).toBe('gid://shopify/Metaobject/1');
  expect(fieldOf(linkOlive, 'templates')).toBe(
    JSON.stringify(['gid://shopify/Metaobject/10', 'gid://shopify/Metaobject/new']),
  );
  expect(linkGreen?.update?.id).toBe('gid://shopify/Metaobject/3');
  expect(fieldOf(linkGreen, 'templates')).toBe(JSON.stringify(['gid://shopify/Metaobject/new']));
  expect(decision?.update?.id).toBe('gid://shopify/Metaobject/60');
  expect(fieldOf(decision, 'status')).toBe('approved');
  expect(fieldOf(decision, 'decided_at')).toBe(today());
  expect(fieldOf(decision, 'template')).toBe('gid://shopify/Metaobject/new');

  // Checked and drawn here: only the admin's own files load, nothing is sent elsewhere.
  expect(
    requests
      .slice(before)
      .filter(
        (url) =>
          !url.startsWith(`${ADMIN}/`) && !url.startsWith('data:') && !url.startsWith('blob:'),
      ),
  ).toEqual([]);
});

test('template ideas: a change says what, a discarded draft may say why; both saved for Claude', async ({
  page,
}) => {
  await openIdeas(page);
  const tiny = await openDraft(page, 'Tiny Type');
  await tiny.getByRole('button', { name: t('admin:draftDiscard') }).click();
  await tiny.getByLabel(t('admin:draftDiscardLabel')).fill('Far too small to read.');
  await tiny.getByRole('button', { name: t('admin:draftDiscardSend') }).click();
  await expect(
    tiny.getByText(t('admin:ideaRejected', { date: today(), comment: 'Far too small to read.' })),
  ).toBeVisible();
  await expect(page.getByText(t('admin:draftsRejected', { count: 1 }))).toBeVisible();

  const good = await openDraft(page, 'Quiet Gold');
  await good.getByRole('button', { name: t('admin:draftChange') }).click();
  await good.getByRole('button', { name: t('admin:draftChangeSend') }).click();
  await expect(good.getByRole('alert')).toHaveText(t('admin:draftNeedsChange'));
  expect(await shopCalls(page)).toHaveLength(1);
  await good.getByLabel(t('admin:draftChangeLabel')).fill('A bigger estate name, please.');
  await good.getByRole('button', { name: t('admin:draftChangeSend') }).click();
  await expect(
    good.getByText(
      t('admin:ideaRevisionRequested', { date: today(), comment: 'A bigger estate name, please.' }),
    ),
  ).toBeVisible();
  // Now on its way from Claude, and nothing waits for the shop owner.
  await expect(
    page.getByRole('button', { name: t('admin:taskRevision', { name: 'Quiet Gold' }) }),
  ).toBeVisible();
  await expect(page.getByText(t('admin:ideasNoneWaiting'))).toBeVisible();

  const [rejected, revision] = await shopCalls(page);
  expect(rejected?.update?.id).toBe('gid://shopify/Metaobject/61');
  expect(fieldOf(rejected, 'status')).toBe('rejected');
  expect(fieldOf(rejected, 'comment')).toBe('Far too small to read.');
  expect(fieldOf(rejected, 'decided_at')).toBe(today());
  expect(revision?.update?.id).toBe('gid://shopify/Metaobject/60');
  expect(fieldOf(revision, 'status')).toBe('revision_requested');
  expect(fieldOf(revision, 'comment')).toBe('A bigger estate name, please.');
});

test('template ideas: a draft can be discarded without a reason', async ({ page }) => {
  await openIdeas(page);
  const tiny = await openDraft(page, 'Tiny Type');
  await tiny.getByRole('button', { name: t('admin:draftDiscard') }).click();
  await tiny.getByRole('button', { name: t('admin:draftDiscardSend') }).click();
  await expect(tiny.getByText(t('admin:draftDiscarded', { date: today() }))).toBeVisible();
  const [rejected] = await shopCalls(page);
  expect(fieldOf(rejected, 'status')).toBe('rejected');
  expect(fieldOf(rejected, 'comment')).toBe('');
});

/** The shop with an approved "Quiet Gold", whose label (70) is on the first bottle. */
function approvedShop(more: { status?: string; second?: boolean } = {}): Answers {
  const [gold] = ideasShop.ideas as ReturnType<typeof ideaEntry>[];
  const design = gold?.fields.find((field) => field.key === 'design')?.value;
  if (!gold || !design) throw new Error('no idea');
  const label = 'gid://shopify/Metaobject/70';
  const first = {
    ...gold,
    fields: [
      ...gold.fields.filter((field) => field.key !== 'status'),
      { key: 'status', value: more.status ?? 'approved' },
      { key: 'comment', value: more.status ? 'Pink cheeks, please.' : '' },
      { key: 'decided_at', value: '2026-12-18' },
      { key: 'template', value: label },
    ],
  };
  const second = ideaEntry(
    'gid://shopify/Metaobject/62',
    sampleCandidate({ id: 'quiet-gold', version: 2, revisionNote: 'Pink cheeks.' }),
    JSON.parse(design),
  );
  return {
    ...ideasShop,
    templates: {
      [label]: {
        id: label,
        handle: 'quiet-gold',
        fields: [
          { key: 'name', value: 'Our quiet gold' },
          { key: 'design', value: design },
        ],
      },
    },
    bottles: {
      metaobjects: {
        nodes: [
          {
            ...bottleEntry(1, 'Schlegel olive', 'schlegel-750', [90, 120]),
            fields: [
              ...bottleEntry(1, 'Schlegel olive', 'schlegel-750', [90, 120]).fields.filter(
                (field) => field.key !== 'templates',
              ),
              { key: 'templates', value: JSON.stringify([label]) },
            ],
          },
          bottleEntry(3, 'Schlegel green', 'schlegel-750', [90, 120]),
        ],
      },
    },
    ideas: more.second ? [first, second] : [first],
  };
}

/** Opens a draft that is in the shop. */
async function openApproved(page: Page, name: string) {
  await page.getByText(t('admin:draftsApproved', { count: 1 })).click();
  return openDraft(page, name);
}

test('template ideas: an approved draft can be changed, and its label stays until then', async ({
  page,
}) => {
  await openAdmin(page, approvedShop());
  await openTab(page, 'ideas');
  const panel = await openApproved(page, 'Quiet Gold');
  // Discarding would not take the label out of the shop: not offered.
  await expect(panel.getByRole('button', { name: t('admin:draftDiscard') })).toHaveCount(0);
  await panel.getByRole('button', { name: t('admin:draftChange') }).click();
  await expect(panel.getByText(t('admin:draftChangeLive'))).toBeVisible();
  await panel.getByLabel(t('admin:draftChangeLabel')).fill('Pink cheeks, please.');
  await panel.getByRole('button', { name: t('admin:draftChangeSend') }).click();
  await expect(panel.getByText(t('admin:ideaStillOffered'))).toBeVisible();
  const calls = await shopCalls(page);
  expect(calls).toHaveLength(1);
  expect(calls[0]?.update?.id).toBe('gid://shopify/Metaobject/60');
  expect(fieldOf(calls[0], 'status')).toBe('revision_requested');
  expect(fieldOf(calls[0], 'comment')).toBe('Pink cheeks, please.');
});

test('template ideas: only the newest version is offered, it replaces the label', async ({
  page,
}) => {
  await openAdmin(page, approvedShop({ status: 'revision_requested', second: true }));
  await openTab(page, 'ideas');
  await expect(
    page.getByRole('button', { name: t('admin:draftOpen', { name: 'Quiet Gold' }) }),
  ).toHaveCount(1);
  const panel = await openDraft(page, 'Quiet Gold');
  await expect(panel.getByText(t('admin:ideaPassed'))).toBeVisible({ timeout: 20_000 });
  // The earlier version as a small picture, to compare.
  const history = panel.getByRole('group', { name: t('admin:draftHistory') });
  await expect(history.getByRole('button')).toHaveCount(2);
  await history.getByRole('button', { name: t('admin:draftVersion', { version: 1 }) }).click();
  await expect(
    panel.getByRole('img', {
      name: `Quiet Gold: ${t('admin:ideaPreview')} (${t('admin:draftVersion', { version: 1 })})`,
    }),
  ).toBeVisible();
  await expect(
    panel.getByText(t('admin:ideaReplaceHint', { bottles: 'Schlegel olive' })),
  ).toBeVisible();
  await panel.getByText(t('admin:draftOptions')).click();
  await expect(
    panel.getByRole('radio', { name: t('admin:ideaReplace', { name: 'Our quiet gold' }) }),
  ).toBeChecked();
  await expect(panel.getByLabel(t('admin:ideaName'))).toHaveValue('Our quiet gold');
  const radio = await panel.getByRole('radio').first().boundingBox();
  expect(radio?.width).toBe(20);
  await expect(panel.getByRole('checkbox')).toHaveCount(0);
  await panel.getByRole('button', { name: t('admin:ideaReplaceConfirm') }).click();
  await expect(panel.getByText(t('admin:ideaApproved', { date: today() }))).toBeVisible();
  await expect(
    panel.getByText(t('admin:draftApprovedOn', { bottles: 'Schlegel olive' })),
  ).toBeVisible();

  // The same label, so its bottles, its place and its sales stay: no new one, no list changed.
  const calls = await shopCalls(page);
  expect(calls).toHaveLength(2);
  expect(calls[0]?.update?.id).toBe('gid://shopify/Metaobject/70');
  expect(fieldOf(calls[0], 'name')).toBe('Our quiet gold');
  expect(JSON.parse(fieldOf(calls[0], 'design') ?? '{}')).toMatchObject({
    templateId: 'quiet-gold',
  });
  expect(calls[1]?.update?.id).toBe('gid://shopify/Metaobject/62');
  expect(fieldOf(calls[1], 'status')).toBe('approved');
  expect(fieldOf(calls[1], 'template')).toBe('gid://shopify/Metaobject/70');
});

test('template ideas: the new version can also be a second label', async ({ page }) => {
  await openAdmin(page, approvedShop({ status: 'revision_requested', second: true }));
  await openTab(page, 'ideas');
  const panel = await openDraft(page, 'Quiet Gold');
  await panel.getByText(t('admin:draftOptions')).click({ timeout: 20_000 });
  await panel.getByRole('radio', { name: t('admin:ideaKeepBoth') }).check();
  await expect(panel.getByLabel('Schlegel olive')).toBeChecked();
  await expect(panel.getByLabel(t('admin:ideaName'))).toHaveValue('Quiet Gold');
  await panel.getByRole('button', { name: t('admin:draftApprove') }).click();
  await expect(panel.getByText(t('admin:ideaApproved', { date: today() }))).toBeVisible();
  const [create, link, decision] = await shopCalls(page);
  expect(fieldOf(create, 'name')).toBe('Quiet Gold');
  expect(fieldOf(link, 'templates')).toBe(
    JSON.stringify(['gid://shopify/Metaobject/70', 'gid://shopify/Metaobject/new']),
  );
  expect(fieldOf(decision, 'template')).toBe('gid://shopify/Metaobject/new');
});

test('template ideas: a discarded draft can be deleted for good, with its earlier versions', async ({
  page,
}) => {
  const [gold, tiny] = ideasShop.ideas as ReturnType<typeof ideaEntry>[];
  if (!gold || !tiny) throw new Error('no ideas');
  const decided = (entry: typeof gold, status: string, comment: string) => ({
    ...entry,
    fields: [
      ...entry.fields.filter((field) => field.key !== 'status'),
      { key: 'status', value: status },
      { key: 'comment', value: comment },
      { key: 'decided_at', value: '2026-12-18' },
    ],
  });
  const second = ideaEntry(
    'gid://shopify/Metaobject/62',
    sampleCandidate({
      id: 'tiny-type',
      title: { de: 'Winzige Schrift', en: 'Tiny Type' },
      version: 2,
    }),
    JSON.parse(tiny.fields.find((field) => field.key === 'design')?.value ?? 'null'),
  );
  await openAdmin(page, {
    ...ideasShop,
    ideas: [
      gold,
      decided(tiny, 'revision_requested', 'Bigger, please.'),
      decided(second, 'rejected', 'Still too small.'),
    ],
  });
  await openTab(page, 'ideas');
  const tile = page.getByRole('button', { name: t('admin:draftOpen', { name: 'Tiny Type' }) });
  await page.getByText(t('admin:draftsRejected', { count: 1 })).click();
  await expect(tile).toHaveCount(1);
  // Only a discarded draft, on its newest version: not one that waits for the review.
  const remove = page.getByRole('button', { name: t('admin:ideaDelete') });
  await openDraft(page, 'Quiet Gold');
  await expect(remove).toHaveCount(0);
  await openDraft(page, 'Tiny Type');
  await expect(remove).toHaveCount(1);

  // It asks first, and says what is lost.
  await remove.click();
  await expect(page.getByText(t('admin:ideaDeleteHint'))).toBeVisible();
  await page.getByRole('button', { name: t('admin:cancel') }).click();
  await expect(remove).toBeFocused();
  expect(await shopCalls(page)).toEqual([]);

  await remove.click();
  await page.getByRole('button', { name: t('admin:ideaDeleteConfirm') }).click();
  await expect(tile).toHaveCount(0);
  await expect(page.getByText(t('admin:ideaDeleted', { name: 'Tiny Type' }))).toBeVisible();
  const gold1 = page.getByRole('button', { name: t('admin:draftOpen', { name: 'Quiet Gold' }) });
  await expect(gold1).toBeVisible();
  expect(await shopCalls(page)).toEqual([
    { delete: 'gid://shopify/Metaobject/61' },
    { delete: 'gid://shopify/Metaobject/62' },
  ]);

  // Gone in the shop too, not only on this page.
  await openTab(page, 'templates');
  await openTab(page, 'ideas');
  await expect(gold1).toBeVisible();
  await expect(tile).toHaveCount(0);
});

test('template ideas: an approved draft is recreated for the bottles ticked', async ({ page }) => {
  const [gold, ...rest] = ideasShop.ideas as ReturnType<typeof ideaEntry>[];
  if (!gold) throw new Error('no idea');
  const approved = {
    ...gold,
    fields: [
      ...gold.fields.filter((field) => field.key !== 'status'),
      { key: 'status', value: 'approved' },
      { key: 'decided_at', value: '2026-12-18' },
    ],
  };
  await openAdmin(page, { ...ideasShop, ideas: [approved, ...rest] });
  await openTab(page, 'ideas');
  // Only a draft that made it into the shop.
  const tiny = await openDraft(page, 'Tiny Type');
  await expect(tiny.getByRole('button', { name: t('admin:recreate') })).toHaveCount(0);
  const good = await openApproved(page, 'Quiet Gold');
  await good.getByRole('button', { name: t('admin:recreate') }).click();

  // Bottles with another label size; one without a size cannot be ticked.
  await expect(good.getByLabel(/Schlegel/)).toHaveCount(0);
  await expect(
    good.getByLabel(t('admin:requestBottleNoSize', { name: 'Champagne gold' })),
  ).toBeDisabled();
  await good.getByRole('button', { name: t('admin:recreateSend') }).click();
  await expect(good.getByRole('alert')).toHaveText(t('admin:requestNeedsBottle'));
  expect(await shopCalls(page)).toEqual([]);

  await good.getByLabel('Bordeaux (80 × 110 mm)').check();
  await expect(good.getByRole('alert')).toHaveCount(0);
  await good.getByRole('button', { name: t('admin:recreateSend') }).click();
  await expect(good.getByRole('status')).toHaveText(t('admin:recreateSent'));

  const [call] = await shopCalls(page);
  expect((call?.create?.metaobject as { type: string }).type).toBe('template_request');
  expect(fieldOf(call, 'source_idea')).toBe('gid://shopify/Metaobject/60');
  expect(fieldOf(call, 'bottles')).toBe(JSON.stringify(['gid://shopify/Metaobject/4']));
  expect(fieldOf(call, 'idea_count')).toBe('1');
  expect(fieldOf(call, 'status')).toBe('open');
  const brief = t('admin:recreateBrief', { title: 'Quiet Gold' });
  expect(fieldOf(call, 'brief')).toBe(brief);

  // The new request is with Claude at once, sent; the bottle says so too.
  const claude = page.getByRole('region', { name: t('admin:draftsWithClaude', { count: 1 }) });
  await expect(claude.getByText(brief)).toBeVisible();
  await expect(claude.getByText(t('admin:stepSent'))).toBeVisible();
  await expect(claude.getByText(t('admin:macUnknown'))).toBeVisible();
  await good.getByRole('button', { name: t('admin:recreate') }).click();
  await expect(
    good.getByLabel(t('admin:recreateAsked', { bottle: 'Bordeaux (80 × 110 mm)' })),
  ).not.toBeChecked();
});

test("template ideas: the page says when the shop owner's Mac last looked", async ({ page }) => {
  const [request] = ideasShop.requests as {
    id: string;
    handle: string;
    fields: { key: string; value: string }[];
  }[];
  if (!request) throw new Error('no request');
  const working = (checkedAt: string) => ({
    ...request,
    fields: [
      ...request.fields.filter((field) => field.key !== 'status'),
      { key: 'status', value: 'working' },
      { key: 'checked_at', value: checkedAt },
    ],
  });
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  await openAdmin(page, { ...ideasShop, requests: [working(ago(3))] });
  await openTab(page, 'ideas');
  const claude = page.getByRole('region', { name: t('admin:draftsWithClaude', { count: 1 }) });
  await expect(claude.getByText(t('admin:stepWorking'))).toBeVisible();
  const pattern = (text: string, wild: string, as: string) =>
    new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(wild, as)}$`);
  await expect(page.locator('.admin-mac-recent')).toHaveText(
    pattern(t('admin:macRecent', { count: 3 }), '3', '[34]'),
  );

  // A day ago: the page says when, and that Claude works only while the computer is on.
  await openAdmin(page, { ...ideasShop, requests: [working(ago(60 * 26))] });
  await openTab(page, 'ideas');
  await expect(page.locator('.admin-inbox .admin-warning')).toHaveText(
    pattern(t('admin:macAway', { time: '@@' }), '@@', '.+'),
  );
});

test('template ideas: a question to Claude is a conversation that stays, and decides nothing', async ({
  page,
}) => {
  test.slow();
  await page.addInitScript(() => {
    // Claude's answer, as the owner's Mac writes it into the shop.
    (window as unknown as { answer: (id: string, text: string) => Promise<void> }).answer = async (
      id,
      text,
    ) => {
      const call = async (query: string, variables: unknown) =>
        (await (
          await fetch('shopify:admin/api/graphql.json', {
            method: 'POST',
            body: JSON.stringify({ query, variables }),
          })
        ).json()) as { data: { metaobject: { field: { value: string } } } };
      const asked = await call('metaobject(id', { id, key: 'chat_shop' });
      const messages = JSON.parse(asked.data.metaobject.field.value) as { at: string }[];
      const value = JSON.stringify([
        { at: new Date().toISOString(), text, to: messages.at(-1)?.at },
      ]);
      await call('metaobjectUpdate', {
        id,
        metaobject: { fields: [{ key: 'chat_claude', value }] },
      });
    };
  });
  await openIdeas(page);
  const good = await openDraft(page, 'Quiet Gold');
  const chat = good.getByRole('log', { name: t('admin:chatTitle') });
  await expect(chat).toHaveCount(0);
  await good.getByRole('button', { name: t('admin:draftAsk') }).click();
  await expect(good.getByText(t('admin:draftAskHint'))).toBeVisible();
  await good.getByRole('button', { name: t('admin:chatSend') }).click();
  await expect(good.getByRole('alert')).toHaveText(t('admin:chatEmpty'));

  await good.getByLabel(t('admin:draftAskLabel')).fill('Could the name be bigger?');
  await good.getByRole('button', { name: t('admin:chatSend') }).click();
  await expect(chat).toContainText('Could the name be bigger?');
  await expect(chat).toContainText(t('admin:chatWaiting'));
  await expect(good.getByLabel(t('admin:draftAskLabel'))).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: t('admin:taskQuestion', { name: 'Quiet Gold' }) }),
  ).toBeVisible();
  const [sent] = await shopCalls(page);
  expect(sent?.update?.id).toBe('gid://shopify/Metaobject/60');
  expect(JSON.parse(fieldOf(sent, 'chat_shop') ?? '[]')).toMatchObject([
    { text: 'Could the name be bigger?' },
  ]);
  // Asking decides nothing: it can still be approved.
  await expect(good.getByRole('button', { name: t('admin:draftApprove') })).toBeVisible({
    timeout: 20_000,
  });

  // The answer appears by itself, next to what was asked.
  await page.evaluate(() =>
    (window as unknown as { answer: (id: string, text: string) => Promise<void> }).answer(
      'gid://shopify/Metaobject/60',
      'Yes, by a third. Shall I make a new version?',
    ),
  );
  await expect(chat).toContainText('Yes, by a third.', { timeout: 30_000 });
  await expect(chat).not.toContainText(t('admin:chatWaiting'));

  // A change follows the conversation: no need to write it all again.
  await good.getByRole('button', { name: t('admin:draftChange') }).click();
  await good.getByRole('button', { name: t('admin:draftChangeSend') }).click();
  await expect(
    good.getByText(
      t('admin:ideaRevisionRequested', { date: today(), comment: 'Could the name be bigger?' }),
    ),
  ).toBeVisible();

  // It stays in the shop: there again after leaving the page.
  await openTab(page, 'templates');
  await openTab(page, 'ideas');
  await page.getByRole('button', { name: t('admin:taskRevision', { name: 'Quiet Gold' }) }).click();
  await expect(chat.locator('.admin-chat-message')).toHaveCount(2);
  await expect(chat).toContainText('Could the name be bigger?');
  await expect(chat).toContainText('Yes, by a third.');
});

test('template ideas: no accessibility problems in the drafts, a draft and the request form', async ({
  page,
}) => {
  test.slow();
  const found: string[] = [];
  const scan = async (state: string) => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    found.push(...violations.map((violation) => `${state}: ${violation.id}`));
  };
  await openIdeas(page);
  await page.getByText(t('admin:draftsRequests', { count: 1 })).click();
  await scan('drafts');
  const good = await openDraft(page, 'Quiet Gold');
  await expect(good.getByText(t('admin:ideaPassed'))).toBeVisible({ timeout: 20_000 });
  await good.getByText(t('admin:draftOptions')).click();
  await good.getByRole('button', { name: t('admin:draftChange') }).click();
  await scan('draft');
  await page.getByRole('button', { name: t('admin:requestIdeas') }).click();
  await page.getByRole('button', { name: t('library:occasions.wedding') }).click();
  await scan('request');
  expect(found).toEqual([]);
});

test('template ideas: without the two definitions, the page says how to set them up', async ({
  page,
}) => {
  const bottle = await openBottle(page, 'Schlegel olive');
  await expect(bottle.getByRole('button', { name: t('admin:addTemplates') })).toBeVisible();
  await expect(page.getByRole('button', { name: t('admin:requestIdeas') })).toHaveCount(0);
  await openTab(page, 'ideas');
  await expect(page.getByText(t('admin:ideasSetup'))).toBeVisible();
  await expect(page.getByRole('button', { name: t('admin:requestIdeas') })).toHaveCount(0);
});

test('no accessibility problems in any tab, nor in the check of recreated templates', async ({
  page,
}) => {
  test.slow();
  const found: string[] = [];
  const scan = async (state: string) => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    found.push(...violations.map((violation) => `${state}: ${violation.id}`));
  };
  await openAdmin(page, withSize('90.0', '105.0'));
  await card(page, ELEGANT).getByRole('checkbox').check();
  await openCard(page, ELEGANT);
  await scan('templates');
  await offerOn(page, 'Schlegel olive').click();
  await expect(page.locator('.admin-review img')).toHaveCount(2, { timeout: 20_000 });
  await scan('recreate');
  for (const tab of ['bottles', 'ideas', 'orders', 'settings'] as const) {
    await openTab(page, tab);
    await scan(tab);
  }
  expect(found).toEqual([]);
});

// Full-cover templates (docs/specs/full-cover-label.md, "In the admin page"): Label template
// entries whose design is a full cover, in the bottle's own field `full_cover_templates`.
const greenCover = {
  ...classicTemplate,
  // Saved at its bottle's front size, as the editor does.
  labelSize: { widthMm: 120, heightMm: 110 },
  labelKind: 'fullCover',
  fullCover: { panelColor: '#1f4d2b' },
};

/**
 * A shop whose Riesling bottle (Schlegel) has a full cover of 247 × 110 mm with one full-cover
 * template next to its label template, and whose Sekt bottle's full cover does not fit.
 */
const withFullCovers: Answers = {
  ...shop,
  templates: {
    ...shop.templates,
    'gid://shopify/Metaobject/80': {
      id: 'gid://shopify/Metaobject/80',
      handle: 'green-cover',
      fields: [
        { key: 'name', value: 'Green cover' },
        { key: 'design', value: JSON.stringify(greenCover) },
      ],
    },
  },
  bottles: {
    metaobjects: {
      nodes: [
        {
          id: 'gid://shopify/Metaobject/3',
          handle: 'riesling',
          displayName: 'Riesling',
          fields: [
            { key: 'shape', value: 'schlegel-750' },
            { key: 'label_width_mm', value: '90.0' },
            { key: 'label_height_mm', value: '120.0' },
            { key: 'templates', value: '["gid://shopify/Metaobject/10"]' },
            { key: 'full_cover_width_mm', value: '247' },
            { key: 'full_cover_height_mm', value: '110' },
            { key: 'full_cover_panel_width_mm', value: '127' },
            { key: 'full_cover_templates', value: '["gid://shopify/Metaobject/80"]' },
          ],
        },
        {
          id: 'gid://shopify/Metaobject/6',
          handle: 'spaetlese',
          displayName: 'Spätlese',
          fields: [
            { key: 'shape', value: 'schlegel-750' },
            { key: 'full_cover_width_mm', value: '247' },
            { key: 'full_cover_height_mm', value: '110' },
            { key: 'full_cover_panel_width_mm', value: '127' },
          ],
        },
        {
          id: 'gid://shopify/Metaobject/7',
          handle: 'auslese',
          displayName: 'Auslese',
          fields: [
            { key: 'shape', value: 'schlegel-750' },
            { key: 'full_cover_width_mm', value: '247' },
            { key: 'full_cover_height_mm', value: '110' },
            { key: 'full_cover_panel_width_mm', value: '117' },
          ],
        },
        {
          id: 'gid://shopify/Metaobject/5',
          handle: 'sekt',
          displayName: 'Sekt',
          fields: [
            { key: 'shape', value: 'schlegel-750' },
            { key: 'full_cover_width_mm', value: '200' },
            { key: 'full_cover_height_mm', value: '110' },
            { key: 'full_cover_panel_width_mm', value: '127' },
          ],
        },
        {
          id: 'gid://shopify/Metaobject/1',
          handle: 'schlegel-olive',
          displayName: 'Schlegel olive',
          fields: [{ key: 'shape', value: 'schlegel-750' }],
        },
      ],
    },
  },
};

const fullCoverList = (bottle: Locator) =>
  bottle.getByRole('list', { name: t('admin:fullCoverTemplates') });

test.describe('full-cover templates', () => {
  test('a bottle with a full cover lists them with a drawn preview; its label list leaves them out', async ({
    page,
  }) => {
    const bottle = await openBottle(page, 'Riesling', withFullCovers);
    const item = fullCoverList(bottle).getByRole('listitem').filter({ hasText: 'Green cover' });
    await expect(item.locator('img')).toHaveAttribute('src', /^data:image\/png/, {
      timeout: 20_000,
    });
    const labels = bottle.getByRole('list', { name: t('admin:templates') });
    await expect(labels.getByRole('listitem')).toHaveCount(1);
    await expect(labels).not.toContainText('Green cover');
    // A bottle without a full cover has no such section.
    const olive = shelf(page, 'Schlegel olive');
    await expect(olive.getByRole('heading', { name: t('admin:fullCoverTemplates') })).toHaveCount(
      0,
    );
  });

  test('the gallery shows them with a mark, and filters labels and full covers', async ({
    page,
  }) => {
    await openAdmin(page, withFullCovers);
    await expect(card(page, 'Green cover')).toContainText(t('admin:fullCoverMark'));
    await expect(card(page, 'Green cover')).toContainText('Riesling');
    await expect(card(page, 'Gold classic')).not.toContainText(t('admin:fullCoverMark'));
    // After the shop's own labels, before the library's templates.
    const names = await gallery(page)
      .getByRole('checkbox')
      .evaluateAll((boxes) => boxes.map((box) => box.closest('label')?.textContent.trim() ?? ''));
    expect(names.indexOf('Green cover')).toBe(1);
    expect(names.indexOf('Green cover')).toBeLessThan(names.indexOf('Gold classic'));
    await chip(page, 'admin:kind', t('admin:kindFullCovers')).click();
    await expect(card(page, 'Green cover')).toBeVisible();
    await expect(card(page, 'Gold classic')).toHaveCount(0);
    await chip(page, 'admin:kind', t('admin:kindLabels')).click();
    await expect(card(page, 'Gold classic')).toBeVisible();
    await expect(card(page, 'Green cover')).toHaveCount(0);
    await chip(page, 'admin:kind', t('admin:filterAll')).click();
    await expect(card(page, 'Green cover')).toBeVisible();
  });

  test('offers one on a bottle of the same front size, takes it off, and adjusts it for another size', async ({
    page,
  }) => {
    await openAdmin(page, withFullCovers);
    const { panel, row } = await openCard(page, 'Green cover');
    const size = '120 × 110 mm';
    await expect(row('Riesling')).toContainText(t('admin:stateOffered', { size }));
    await expect(row('Spätlese')).toContainText(t('admin:stateReady', { size }));
    await expect(row('Auslese')).toContainText(t('admin:stateMissing', { size: '130 × 110 mm' }));
    // Only bottles with a full cover that fits.
    for (const other of ['Sekt', 'Schlegel olive', 'Champagne gold'])
      await expect(row(other)).toHaveCount(0);

    await row('Spätlese')
      .getByRole('button', { name: `${t('admin:offer')}: Spätlese` })
      .click();
    await expect(page.getByRole('status')).toHaveText(
      t('admin:offeredOne', { name: 'Green cover', bottle: 'Spätlese' }),
    );
    let calls = await shopCalls(page);
    expect(calls.at(-1)?.update?.id).toBe('gid://shopify/Metaobject/6');
    expect(fieldOf(calls.at(-1), 'full_cover_templates')).toBe(
      JSON.stringify(['gid://shopify/Metaobject/80']),
    );
    await expect(card(page, 'Green cover')).toContainText('Riesling, Spätlese');

    await row('Riesling')
      .getByRole('button', { name: `${t('admin:takeOff')}: Riesling` })
      .click();
    await expect(page.getByRole('status')).toHaveText(
      t('admin:takenOff', { name: 'Green cover', bottle: 'Riesling' }),
    );
    calls = await shopCalls(page);
    expect(calls.at(-1)?.update?.id).toBe('gid://shopify/Metaobject/3');
    expect(fieldOf(calls.at(-1), 'full_cover_templates')).toBe('[]');
    // The label list of the bottle is not touched.
    expect(calls.some((call) => fieldOf(call, 'templates') !== undefined)).toBe(false);

    // Another front size: the full-cover editor, with the design as its start.
    await row('Auslese')
      .getByRole('button', { name: `${t('admin:adjust')}: Auslese` })
      .click();
    await expect(page.getByTestId('full-cover-panel')).toHaveAttribute(
      'data-panel-color',
      '#1f4d2b',
      { timeout: 20_000 },
    );
    await expect(page.getByLabel(t('admin:templateName'), { exact: true })).toHaveValue(
      'Green cover',
    );
    await expect(panel).toHaveCount(0);
  });

  test('a bottle whose full cover does not fit says why, and offers no new one', async ({
    page,
  }) => {
    const bottle = await openBottle(page, 'Sekt', withFullCovers);
    await expect(bottle.getByText(/overlap/)).toBeVisible();
    await expect(bottle.getByRole('button', { name: t('admin:newFullCoverTemplate') })).toHaveCount(
      0,
    );
  });

  test('creates one beside the fixed panel with the sample wine, and links it to the bottle', async ({
    page,
  }) => {
    const bottle = await openBottle(page, 'Riesling', withFullCovers);
    await bottle.getByRole('button', { name: t('admin:newFullCoverTemplate') }).click();
    const panel = page.getByTestId('full-cover-panel');
    await expect(panel).toBeVisible({ timeout: 20_000 });
    await expect(panel).toHaveAttribute('data-panel-color', '#ffffff');
    // The panel is as tall as the design area, left of it.
    const area = page.getByRole('application');
    const [panelBox, areaBox] = [await panel.boundingBox(), await area.boundingBox()];
    expect((panelBox?.x ?? 0) + (panelBox?.width ?? 0)).toBeLessThanOrEqual((areaBox?.x ?? 0) + 1);
    expect(Math.abs((panelBox?.height ?? 0) - (areaBox?.height ?? 0))).toBeLessThan(3);

    await page.getByLabel(t('admin:templateName'), { exact: true }).fill('Night cover');
    await page.getByLabel(t('export:fullCover.anyColor')).fill('#1d1a2b');
    await expect(panel).toHaveAttribute('data-panel-color', '#1d1a2b');
    await page.getByRole('button', { name: t('editor:addText') }).click();
    await typeOnLabel(page, 'WEINGUT SONNENHANG');
    await page.getByRole('button', { name: t('admin:save') }).click();
    await expect(page.getByRole('status')).toHaveText(t('admin:saved'));

    const calls = await shopCalls(page);
    const created = calls.find((call) => call.create)?.create as {
      metaobject: { type: string; fields: { key: string; value: string }[] };
    };
    expect(created.metaobject.type).toBe('label_template');
    const stored = JSON.parse(
      fieldOf(
        calls.find((call) => call.create),
        'design',
      ) ?? '{}',
    ) as {
      labelKind: string;
      fullCover: { panelColor: string };
      labelSize: { widthMm: number; heightMm: number };
      elements: { text?: string }[];
    };
    expect(stored.labelKind).toBe('fullCover');
    expect(stored.fullCover).toEqual({ panelColor: '#1d1a2b' });
    // The design area: the whole label without the panel, as tall as the full cover.
    expect(stored.labelSize).toEqual({ widthMm: 120, heightMm: 110 });
    expect(stored.elements.map((element) => element.text)).toContain('WEINGUT SONNENHANG');
    // The panel's sample wine is not part of the template.
    expect(JSON.stringify(stored)).not.toContain('Weingut Muster');
    const linked = calls.filter((call) => call.update).at(-1)?.update as {
      metaobject: { fields: { key: string; value: string }[] };
    };
    expect(linked.metaobject.fields[0]).toEqual({
      key: 'full_cover_templates',
      value: JSON.stringify(['gid://shopify/Metaobject/80', 'gid://shopify/Metaobject/new']),
    });
  });

  test('edits one with its own panel colour, and removes one from the bottle', async ({ page }) => {
    const bottle = await openBottle(page, 'Riesling', withFullCovers);
    await fullCoverList(bottle)
      .getByRole('button', { name: `${t('admin:edit')}: Green cover` })
      .click();
    await expect(page.getByTestId('full-cover-panel')).toHaveAttribute(
      'data-panel-color',
      '#1f4d2b',
      { timeout: 20_000 },
    );
    await page.getByRole('button', { name: `← ${t('admin:back')}` }).click();
    const list = fullCoverList(shelf(page, 'Riesling'));
    await list.getByRole('button', { name: `${t('admin:unlink')}: Green cover` }).click();
    await list.getByRole('button', { name: t('admin:confirmUnlink') }).click();
    await expect(shelf(page, 'Riesling').getByText(t('admin:noFullCoverTemplates'))).toBeVisible();
    const update = (await shopCalls(page)).filter((call) => call.update).at(-1);
    expect(fieldOf(update, 'full_cover_templates')).toBe('[]');
  });
});
