// The app embedded in a shop page, as in Shopify (see docs/specs/shop.md): the page comes from
// the shop's domain, the app's files from a CDN. Both are simulated here; Playwright answers
// every request itself, so nothing reaches the internet.
import AxeBuilder from '@axe-core/playwright';
import { PDFDocument } from 'pdf-lib';
import { exampleWineInfo } from '../src/fullCover/testing/exampleWine';
import { expect, test, type Locator, type Page } from './fixtures';
import { createI18n } from '../src/i18n';
import classicTemplate from '../src/templates/data/templates/classic.json' with { type: 'json' };
import { COLLAR_TEMPLATE_VERSION } from '../src/collar/templateFile';
import { serializeDesign } from '../src/model/serialize';
import { sampleDesign } from '../src/model/testing/fixtures';
import {
  DESIGN_INPUT,
  IMAGE_INPUT,
  captureDownloads,
  chooseFile,
  openFilter,
  runStylesOnCpu,
  openGraphics,
  openLayers,
  openProperties,
  typeOnLabel,
} from './helpers';
import { privacyProblems, recordRequests, type AllowedSource } from './privacy';

const SHOP = 'https://wine-shop.example';
const PRODUCT_PATH = '/products/custom-label';
const CDN = 'https://cdn.shop.example';
/** The shop's AJAX cart endpoint, where the theme's own product forms send to. */
const CART_ADD = `${SHOP}/cart/add.js`;
const ASSETS = '/extensions/test-extension/assets/';

const de = createI18n('de').t;
const USER_TEXT = 'Weingut Geheim W4R';
const PHOTO_NAME = 'hof-foto-P2M.jpg';

const CONTENT_TYPES: Record<string, string> = {
  js: 'text/javascript',
  css: 'text/css',
  ttf: 'font/ttf',
  png: 'image/png',
};

/** Serves the fake shop page and the built embed files (dist-embed) as the CDN. */
async function openShop(
  page: Page,
  {
    withoutBottle = false,
    collar = false,
    collarTemplates = null,
    graphics = null,
    styleFiles = null,
    myDesigns = null,
    search = '',
    beforeOpening,
    labelSize = null,
    fullCover = null,
    fullCoverVariant = false,
    // Like a real shop, the bottle has a template: the Classic one, by its German name.
    templates = [
      { id: 'classic', name: de('templates:templateNames.classic'), design: classicTemplate },
    ],
  }: {
    withoutBottle?: boolean;
    collar?: boolean;
    labelSize?: [number, number] | null;
    /** The bottle's full-cover sizes (attributes) and the product's wine_info (a JSON script). */
    fullCover?: { attributes: Record<string, string>; wineInfo: unknown } | null;
    /**
     * The product has a third label value, "Full cover label" (variant 103, 29,00 €), and the
     * block names it (data-full-cover-value).
     */
    fullCoverVariant?: boolean;
    /** The bottle's label templates, as the block writes them (a JSON list); null for none. */
    templates?: unknown[] | null;
    /** The shop's own graphics, as the block writes them (a JSON list); null for none. */
    graphics?: unknown[] | null;
    /** The photo styles' files, as the block writes them when the shop offers them. */
    styleFiles?: Record<string, string> | null;
    /** The signed-in buyer's own designs, as the block writes them; null when signed out. */
    myDesigns?: unknown[] | null;
    /** The page address's query, for example "?design=<ID>" ("Use this design"). */
    search?: string;
    /** The bottle's collar templates, as the block writes them (a JSON list); null for none. */
    collarTemplates?: unknown[] | null;
    /** Runs after the stand-in routes are set, before the page is opened. */
    beforeOpening?: (page: Page) => Promise<unknown>;
  } = {},
): Promise<ReturnType<typeof recordRequests>> {
  const recorder = recordRequests(page);
  await page.route(`${SHOP}/**`, (route) => {
    const request = route.request();
    if (request.url() === CART_ADD && request.method() === 'POST') {
      // Like Shopify: the added line item, with the stored file's URL as the property.
      return route.fulfill({
        json: {
          id: 1,
          variant_id: 102,
          quantity: 1,
          properties: { 'Label PDF': 'https://cdn.shopify.example/s/files/1/uploads/abc.pdf' },
        },
      });
    }
    return new URL(request.url()).pathname === PRODUCT_PATH
      ? route.fulfill({ path: 'e2e/shop/product.html', contentType: 'text/html' })
      : route.fulfill({ status: 404 });
  });
  // The shop's own files (Shopify serves them from the shop's domain, too).
  await page.route(`${SHOP}/cdn/shop/files/**`, (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop() ?? '';
    // The photo styles' files, as "Install" put them into the shop's Files: the built files,
    // the runtime gzipped and sent as it is (no Content-Encoding).
    if (/^wine-label-style-[\w.-]+$/.test(name)) {
      return route.fulfill({
        path: `dist/assets/${name}`,
        contentType: 'application/octet-stream',
        headers: { 'access-control-allow-origin': '*' },
      });
    }
    const body = SHOP_FILES[name] ?? designFiles[name];
    if (!body) return route.fulfill({ status: 404 });
    return route.fulfill({
      body,
      contentType: name.endsWith('.json') ? 'application/json' : 'image/svg+xml',
      headers: { 'access-control-allow-origin': '*' },
    });
  });
  await page.route(`${CDN}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    const name = pathname.slice(ASSETS.length);
    if (!pathname.startsWith(ASSETS) || !/^[\w.-]+$/.test(name)) {
      return route.fulfill({ status: 404 });
    }
    return route.fulfill({
      path: `dist-embed/${name}`,
      contentType: CONTENT_TYPES[name.split('.').pop() ?? ''] ?? 'application/octet-stream',
      // Like Shopify's CDN: module scripts and fonts from another origin need CORS.
      headers: { 'access-control-allow-origin': '*' },
    });
  });
  // The theme's own fonts (see product.html). Answered here so a request is recorded, not sent.
  await page.route('https://theme-fonts.example/**', (route) =>
    route.fulfill({ status: 200, body: '', headers: { 'access-control-allow-origin': '*' } }),
  );
  if (withoutBottle) {
    // A product without its bottle metafield: the block writes an empty data-bottle. The page
    // is parsed by then ("interactive"), and the app's module script has not run yet.
    await page.addInitScript(() => {
      document.addEventListener('readystatechange', () => {
        const host = document.querySelector('[data-wine-label-designer]');
        if (document.readyState === 'interactive' && host) host.setAttribute('data-bottle', '');
      });
    });
  }
  if (labelSize) {
    // The bottle's label size from its Bottle entry.
    await page.addInitScript((size) => {
      document.addEventListener('readystatechange', () => {
        const host = document.querySelector('[data-wine-label-designer]');
        if (document.readyState !== 'interactive' || !host) return;
        host.setAttribute('data-label-width', String(size[0]));
        host.setAttribute('data-label-height', String(size[1]));
      });
    }, labelSize);
  }
  if (fullCover) {
    await page.addInitScript(
      ({ attributes, json }) => {
        document.addEventListener('readystatechange', () => {
          const host = document.querySelector('[data-wine-label-designer]');
          if (document.readyState !== 'interactive' || !host) return;
          for (const [name, value] of Object.entries(attributes)) host.setAttribute(name, value);
          const script = document.createElement('script');
          script.type = 'application/json';
          script.dataset.wineInfo = '';
          script.textContent = json;
          host.append(script);
        });
      },
      { attributes: fullCover.attributes, json: JSON.stringify(fullCover.wineInfo) },
    );
  }
  if (fullCoverVariant) {
    await page.addInitScript(() => {
      document.addEventListener('readystatechange', () => {
        const host = document.querySelector('[data-wine-label-designer]');
        if (document.readyState !== 'interactive' || !host) return;
        host.setAttribute('data-full-cover-value', 'Full cover label');
        const product = host.querySelector('script[data-product]');
        if (product) {
          const data = JSON.parse(product.textContent) as { variants: unknown[] };
          data.variants.push({ id: 103, options: ['Full cover label'] });
          product.textContent = JSON.stringify(data);
        }
        // The theme's picker gets the third value, with its own variant and price.
        const label = document.createElement('label');
        const input = document.createElement('input');
        Object.assign(input, { type: 'radio', name: 'Label', value: 'Full cover label' });
        label.append(input, ' Full cover label');
        document.querySelector('[data-theme-picker]')?.append(label);
        input.addEventListener('change', () => {
          setTimeout(() => {
            for (const form of document.querySelectorAll<HTMLFormElement>(
              '#product-form-main, #product-form-sticky',
            )) {
              const id = form.elements.namedItem('id');
              if (id instanceof HTMLInputElement) id.value = '103';
            }
            const price = document.querySelector('[data-theme-price]');
            if (price) price.textContent = '29,00 €';
          }, 50);
        });
      });
    });
  }
  if (templates) {
    await page.addInitScript((json) => {
      document.addEventListener('readystatechange', () => {
        const host = document.querySelector('[data-wine-label-designer]');
        if (document.readyState !== 'interactive' || !host) return;
        const script = document.createElement('script');
        script.type = 'application/json';
        script.dataset.templates = '';
        script.textContent = json;
        host.append(script);
      });
    }, JSON.stringify(templates));
  }
  if (graphics) {
    await page.addInitScript((json) => {
      document.addEventListener('readystatechange', () => {
        const host = document.querySelector('[data-wine-label-designer]');
        if (document.readyState !== 'interactive' || !host) return;
        const script = document.createElement('script');
        script.type = 'application/json';
        script.dataset.graphics = '';
        script.textContent = json;
        host.append(script);
      });
    }, JSON.stringify(graphics));
  }
  if (styleFiles) {
    await page.addInitScript((json) => {
      document.addEventListener('readystatechange', () => {
        const host = document.querySelector('[data-wine-label-designer]');
        if (document.readyState !== 'interactive' || !host) return;
        const script = document.createElement('script');
        script.type = 'application/json';
        script.dataset.styleFiles = '';
        script.textContent = json;
        host.append(script);
      });
    }, JSON.stringify(styleFiles));
  }
  if (myDesigns) {
    await page.addInitScript((json) => {
      document.addEventListener('readystatechange', () => {
        const host = document.querySelector('[data-wine-label-designer]');
        if (document.readyState !== 'interactive' || !host) return;
        const script = document.createElement('script');
        script.type = 'application/json';
        script.dataset.myDesigns = '';
        script.textContent = json;
        host.append(script);
      });
    }, JSON.stringify(myDesigns));
  }
  if (collarTemplates) {
    await page.addInitScript((json) => {
      document.addEventListener('readystatechange', () => {
        const host = document.querySelector('[data-wine-label-designer]');
        if (document.readyState !== 'interactive' || !host) return;
        const script = document.createElement('script');
        script.type = 'application/json';
        script.dataset.collarTemplates = '';
        script.textContent = json;
        host.append(script);
      });
    }, JSON.stringify(collarTemplates));
  }
  if (collar) {
    // The product's Bottle entry offers the collar label (its yes/no field).
    await page.addInitScript(() => {
      document.addEventListener('readystatechange', () => {
        const host = document.querySelector('[data-wine-label-designer]');
        if (document.readyState === 'interactive' && host) host.setAttribute('data-collar', 'true');
      });
    });
  }
  await beforeOpening?.(page);
  await page.goto(`${SHOP}${PRODUCT_PATH}${search}`);
  return recorder;
}

/** The shop's own graphic files (AGENTS.md, "Shop graphics"): one plain, one with a script. */
const SHOP_FILES: Record<string, string> = {
  'logo.svg':
    '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 10"><path fill="#123456" d="M0 0H20V10z"/></svg>',
  'broken.svg':
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>alert(1)</script></svg>',
};

/** The shop's copies of ordered designs ("My label designs"), by their file names. */
const designFiles: Record<string, string> = {};

const SOURCES: AllowedSource[] = [
  { origin: SHOP, paths: new RegExp(`^${PRODUCT_PATH}$`), query: /^(\?design=[0-9a-f-]{36})?$/ },
  {
    origin: SHOP,
    paths: /^\/cdn\/shop\/files\/order-\d+-design-[0-9a-f-]{36}\.json$/,
    query: /^(\?v=\d+)?$/,
  },
  { origin: SHOP, paths: /^\/cdn\/shop\/files\/[\w.-]+\.svg$/, query: /^\?v=\d+$/ },
  // The photo styles' files in the shop's Files (AGENTS.md, "Photo styles").
  {
    origin: SHOP,
    paths: /^\/cdn\/shop\/files\/wine-label-style-[\w.-]+$/,
    query: /^\?v=\d+$/,
  },
  { origin: CDN, paths: new RegExp(`^${ASSETS}[\\w.-]+$`) },
];

const bottles = (page: Page) => page.getByRole('group', { name: de('templates:bottles') });
const popup = (page: Page) => page.getByRole('dialog', { name: de('export:label.dialogTitle') });
/** The block's button that opens the popup (before a label is saved). */
const designButton = (page: Page) => page.getByRole('button', { name: de('export:label.design') });
/** The block's short privacy notice, a paragraph as wide as the block. */
const blockNotice = (page: Page) => page.getByText(de('export:label.notice'));
/** A value in the theme's own variant picker (e2e/shop/product.html). */
const radio = (page: Page, value: string) =>
  page.locator(`[data-theme-picker] input[value="${value}"]`);

/** The popup's steps (the owner's plan, 2026-12-04): their navigation and buttons. */
type StepKey = 'template' | 'design' | 'finish';
const steps = (page: Page) =>
  popup(page).getByRole('navigation', { name: de('export:steps.label') });
const stepButton = (page: Page, key: StepKey) =>
  steps(page).getByRole('button', { name: new RegExp(de(`export:steps.${key}`)) });
const next = (page: Page) => popup(page).getByRole('button', { name: de('export:steps.next') });
const back = (page: Page) => popup(page).getByRole('button', { name: de('export:steps.back') });

/** Goes to a step of the popup: by its button once reached, otherwise with "Weiter". */
async function toStep(page: Page, key: StepKey) {
  await expect(steps(page)).toBeVisible({ timeout: 20_000 });
  for (let tries = 0; tries < 3; tries++) {
    const target = stepButton(page, key);
    if ((await target.getAttribute('aria-current')) === 'step') return;
    if (await target.isEnabled()) await target.click();
    else await next(page).click();
  }
  await expect(stepButton(page, key)).toHaveAttribute('aria-current', 'step');
}

/**
 * Saves the label and gives the design file that goes with the order (the theme's product form).
 * The popup closes; `reopen` opens it again at step 3 ("Edit label").
 */
async function orderedDesign(page: Page, { reopen = false } = {}): Promise<string> {
  await popup(page)
    .getByRole('button', { name: de('export:label.save') })
    .click();
  await expect(popup(page)).toBeHidden({ timeout: 20_000 });
  const field = page.locator('#product-form-main input[name="properties[_Label design]"]');
  await expect(field).toHaveCount(1);
  const text = await field.evaluate(async (input) => {
    const file = input instanceof HTMLInputElement ? input.files?.[0] : undefined;
    if (!file) throw new Error('no design file in the form');
    return file.text();
  });
  if (reopen) {
    await page.getByRole('button', { name: de('export:label.edit') }).click();
    await expect(popup(page)).toBeVisible();
    await toStep(page, 'finish');
  }
  return text;
}

/** The designer opens in a popup when the shopper picks "Personalised label" in the theme. */
async function openPopup(page: Page) {
  await radio(page, 'Personalised label').check();
  await expect(popup(page)).toBeVisible();
}

test("runs in the shop page in the shop's language, with the product's bottle", async ({
  page,
}) => {
  await openShop(page);
  await openPopup(page);

  await expect(page.getByRole('region', { name: de('app:title') })).toBeVisible();
  // Step 1: the templates (the popup's steps).
  await expect(page.getByRole('heading', { name: de('export:steps.pickTitle') })).toBeVisible();
  await expect(page.getByRole('group', { name: de('templates:templates') })).toBeVisible();
  await toStep(page, 'design');
  // The bottle is the product's, chosen in the shop admin: the shopper gets no bottle choice.
  const preview = page.getByTestId('bottle-preview');
  await expect(preview).toHaveAttribute('data-bottle', 'schlegel-750');
  await expect(preview).toHaveAttribute('data-mode', /3d|flat/, { timeout: 20_000 });
  await expect(bottles(page)).toHaveCount(0);

  // The page stays the shop's: its title, language, single <main> and <h1>; nothing stored.
  expect(await page.title()).toBe('Eigenes Etikett – Testshop');
  expect(await page.locator('html').getAttribute('lang')).toBe('de');
  await expect(page.locator('main')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Eigenes Etikett');
  // Opened from the theme's picker: the personalised label is selected there.
  await expect(radio(page, 'Personalised label')).toBeChecked();
  await expect(page.getByRole('button', { name: 'Deutsch (DE)' })).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});

test('the popup neither opens nor saves design files (the project owner, 2026-12-18)', async ({
  page,
}) => {
  await openShop(page);
  await openPopup(page);
  await toStep(page, 'finish');
  await expect(popup(page).getByRole('button', { name: de('export:label.save') })).toBeVisible({
    timeout: 20_000,
  });
  await expect(popup(page).getByRole('button', { name: de('design:save') })).toHaveCount(0);
});

test('step 1 offers the templates only, no design files (the project owner, 2026-12-18)', async ({
  page,
}) => {
  await openShop(page);
  await openPopup(page);
  await expect(popup(page).locator('.steps-templates')).toBeVisible();
  await expect(popup(page).getByRole('button', { name: de('design:open') })).toHaveCount(0);
  await expect(popup(page).locator(DESIGN_INPUT)).toHaveCount(0);
});

test("uses the bottle's label size from the shop, which the shopper does not change", async ({
  page,
}) => {
  await openShop(page, { labelSize: [100, 70] });
  await openPopup(page);
  await toStep(page, 'design');
  await expect(page.getByTestId('bottle-preview')).toHaveAttribute('data-mode', /3d|flat/, {
    timeout: 20_000,
  });
  const canvas = popup(page).getByTestId('label-canvas').locator('canvas').first();
  const aspect = async () => {
    const box = await canvas.boundingBox();
    return (box?.width ?? 0) / (box?.height ?? 1);
  };
  // Width over height with 3 mm bleed on every side.
  const expected = (100 + 6) / (70 + 6);
  await expect.poll(aspect).toBeCloseTo(expected, 2);
  await expect(popup(page).getByLabel(de('editor:labelSize.title'), { exact: true })).toHaveCount(
    0,
  );

  // A template keeps the bottle's size.
  await toStep(page, 'template');
  await popup(page)
    .getByRole('group', { name: de('templates:templates') })
    .getByRole('button', { name: de('templates:templateNames.classic') })
    .click();
  await expect.poll(aspect).toBeCloseTo(expected, 2);
});

test('the popup has no print download: "Save label" makes the PDF for the order', async ({
  page,
}) => {
  await openShop(page);
  await openPopup(page);
  await toStep(page, 'finish');
  await expect(popup(page).getByRole('button', { name: de('export:label.save') })).toBeVisible({
    timeout: 20_000,
  });
  await expect(popup(page).getByRole('button', { name: de('export:download') })).toHaveCount(0);
  await expect(
    popup(page).getByRole('button', { name: de('export:downloadCalibration') }),
  ).toHaveCount(0);
  await expect(popup(page).getByRole('radio', { name: de('export:layout.printer') })).toHaveCount(
    0,
  );
});

test("offers the bottle's own label templates from the shop, and the empty label", async ({
  page,
}) => {
  const classic = structuredClone(classicTemplate);
  await openShop(page, {
    labelSize: [90, 120],
    templates: [
      { id: 'gold-classic', name: 'Gold classic', design: classic },
      { id: 'broken', name: 'Broken', design: { ...classic, elements: 'nope' } },
    ],
  });
  await openPopup(page);
  const gallery = popup(page).getByRole('group', { name: de('templates:templates') });
  await expect(gallery.getByRole('button')).toHaveText([
    de('templates:templateNames.blank'),
    'Gold classic',
  ]);
  // Its preview is drawn by the designer (the shop sends no picture).
  const preview = gallery.getByRole('button', { name: 'Gold classic' }).locator('img');
  await expect(preview).toHaveAttribute('src', /^data:image\/png/, { timeout: 20_000 });

  await gallery.getByRole('button', { name: 'Gold classic' }).click();
  await openLayers(page);
  await expect(
    popup(page)
      .getByRole('list', { name: de('editor:layers') })
      .getByRole('button', { name: 'Spätburgunder' }),
  ).toBeVisible();
});

// The categories in step 1 (the project owner, 2026-12-20).
const occasionChips = (page: Page) =>
  popup(page).getByRole('group', { name: de('templates:occasion') });

test('step 1 shows the templates by occasion: only those the bottle has', async ({ page }) => {
  const design = (templateId: string) => ({ ...classicTemplate, templateId });
  await openShop(page, {
    labelSize: [90, 120],
    templates: [
      { id: 'our-wine', name: 'Unser Wein', design: design('our-wine'), occasion: null },
      // From the app's library: its occasion is known.
      { id: 'guard', name: 'Nussknacker', design: design('nussknacker'), occasion: null },
      // The shop owner's own choice.
      { id: 'big-day', name: 'Großer Tag', design: design('big-day'), occasion: 'wedding' },
    ],
  });
  await openPopup(page);
  const gallery = popup(page).getByRole('group', { name: de('templates:templates') });
  const chips = occasionChips(page);
  const chip = (name: string) => chips.getByRole('button', { name, exact: true });
  const blank = de('templates:templateNames.blank');
  await expect(chips.getByRole('button')).toHaveText([
    de('templates:occasionAll'),
    de('templates:occasions.christmas'),
    de('templates:occasions.wedding'),
    de('templates:occasions.more'),
  ]);
  await expect(chip(de('templates:occasionAll'))).toHaveAttribute('aria-pressed', 'true');
  // "All": in the shop owner's order.
  await expect(gallery.getByRole('button')).toHaveText([
    blank,
    'Unser Wein',
    'Nussknacker',
    'Großer Tag',
  ]);

  // The empty label is always offered.
  await chip(de('templates:occasions.christmas')).click();
  await expect(chip(de('templates:occasions.christmas'))).toHaveAttribute('aria-pressed', 'true');
  await expect(gallery.getByRole('button')).toHaveText([blank, 'Nussknacker']);
  await expect(gallery.getByRole('button', { name: 'Nussknacker' }).locator('img')).toHaveAttribute(
    'src',
    /^data:image\/png/,
    { timeout: 20_000 },
  );

  // Back from step 2, the choice is still there.
  await gallery.getByRole('button', { name: 'Nussknacker' }).click();
  await stepButton(page, 'template').click();
  await expect(gallery.getByRole('button')).toHaveText([blank, 'Nussknacker']);
  await chip(de('templates:occasionAll')).click();
  await expect(gallery.getByRole('button')).toHaveCount(4);
});

test('step 1 has no occasions to choose from when all templates have the same', async ({
  page,
}) => {
  await openShop(page, {
    templates: ['a', 'b'].map((id) => ({ id, name: id, design: classicTemplate })),
  });
  await openPopup(page);
  await expect(
    popup(page)
      .getByRole('group', { name: de('templates:templates') })
      .getByRole('button'),
  ).toHaveCount(3);
  await expect(occasionChips(page)).toHaveCount(0);
});

test('step 1 draws a template only once it comes into view: a bottle may have 250', async ({
  page,
}) => {
  await openShop(page, {
    labelSize: [90, 120],
    templates: Array.from({ length: 250 }, (_, index) => ({
      id: `t-${String(index)}`,
      name: `Nr. ${String(index)}`,
      design: classicTemplate,
    })),
  });
  await openPopup(page);
  const gallery = popup(page).getByRole('group', { name: de('templates:templates') });
  await expect(gallery.getByRole('button')).toHaveCount(251);
  await expect(gallery.getByRole('button', { name: 'Nr. 0' }).locator('img')).toHaveCount(1, {
    timeout: 20_000,
  });
  const last = gallery.getByRole('button', { name: 'Nr. 249' });
  await expect(last.locator('img')).toHaveCount(0);
  await last.scrollIntoViewIfNeeded();
  await expect(last.locator('img')).toHaveCount(1, { timeout: 20_000 });
});

test("a shop template's empty photo spot: the shopper fills it with a photo, saved for the order as before", async ({
  page,
}) => {
  await captureDownloads(page);
  // The Classic template with a photo spot for the buyer's photo, in an arch.
  const withSpot = structuredClone(classicTemplate) as typeof classicTemplate & {
    elements: unknown[];
  };
  withSpot.elements.push({
    id: 'spot',
    type: 'image',
    x: 25,
    y: 30,
    width: 40,
    height: 50,
    rotation: 0,
    opacity: 1,
    assetId: null,
    style: { fit: 'cover', clip: 'arch' },
  });
  const { requests } = await openShop(page, {
    templates: [{ id: 'with-photo', name: 'Mit Foto', design: withSpot }],
  });
  await openPopup(page);
  await popup(page)
    .getByRole('group', { name: de('templates:templates') })
    .getByRole('button', { name: 'Mit Foto' })
    .click();
  // Still empty: the last step says so.
  const missing = popup(page).getByText(de('export:emptyPhotoSpot'));
  await toStep(page, 'finish');
  await expect(missing).toBeVisible();
  await toStep(page, 'design');
  await openLayers(page);
  const layers = popup(page).getByRole('list', { name: de('editor:layers') });
  const count = await layers.getByRole('button').count();
  await layers.getByRole('button', { name: de('editor:photoSpotLayer'), exact: true }).click();
  await popup(page)
    .getByRole('toolbar', { name: de('editor:objectToolbar.photo') })
    .getByRole('button', { name: de('editor:photoSpot.add'), exact: true })
    .click();
  const block = popup(page).getByRole('region', { name: de('editor:photoSpot.title') });
  await expect(block.locator(IMAGE_INPUT)).toBeAttached();
  await chooseFile(page, IMAGE_INPUT, PHOTO_NAME, 'image/jpeg', {
    canvas: { type: 'image/jpeg', width: 1200, height: 900 },
  });
  // The part of the photo to use, in a window over the popup; Escape closes only that window.
  const crop = popup(page).getByRole('dialog', { name: de('editor:photoCrop.title') });
  await expect(crop).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(crop).toHaveCount(0);
  await expect(popup(page)).toBeVisible();
  await chooseFile(page, IMAGE_INPUT, PHOTO_NAME, 'image/jpeg', {
    canvas: { type: 'image/jpeg', width: 1200, height: 900 },
  });
  await crop.getByRole('button', { name: de('editor:collar.cropApply') }).click();
  await expect(crop).toHaveCount(0);
  // The spot shows the photo: no new element.
  await expect(
    layers.getByRole('button', { name: de('editor:imageLayer'), exact: true }),
  ).toBeVisible();
  await expect(layers.getByRole('button')).toHaveCount(count);

  await toStep(page, 'finish');
  await expect(missing).toHaveCount(0);
  await popup(page)
    .getByRole('button', { name: de('export:label.save') })
    .click();
  await expect(popup(page)).toBeHidden({ timeout: 20_000 });
  expect(
    await page
      .locator('#product-form-main input[name="properties[Label PDF]"]')
      .evaluate((field: HTMLInputElement) => field.files?.[0]?.type ?? ''),
  ).toBe('application/pdf');
  expect(privacyProblems(await requests(), { sources: SOURCES, userData: [PHOTO_NAME] })).toEqual(
    [],
  );
});

test("a shop template's empty photo spot shows its figure in the gallery picture", async ({
  page,
}) => {
  // The same template twice, once with an empty spot.
  const plain = structuredClone(classicTemplate) as typeof classicTemplate & {
    elements: unknown[];
  };
  plain.elements = [];
  const withSpot = structuredClone(plain);
  withSpot.elements.push({
    id: 'spot',
    type: 'image',
    x: 10,
    y: 10,
    width: 40,
    height: 50,
    rotation: 0,
    opacity: 1,
    assetId: null,
    style: { fit: 'cover', clip: 'arch' },
  });
  await openShop(page, {
    templates: [
      { id: 'plain', name: 'Ohne Foto', design: plain },
      { id: 'with-photo', name: 'Mit Foto', design: withSpot },
    ],
  });
  await openPopup(page);
  const gallery = popup(page).getByRole('group', { name: de('templates:templates') });
  const picture = async (name: string) => {
    const image = gallery.getByRole('button', { name }).locator('img');
    await expect(image).toHaveAttribute('src', /^data:image\/png/);
    return image.getAttribute('src');
  };
  expect(await picture('Mit Foto')).not.toBe(await picture('Ohne Foto'));
});

test('offers the collar label only when the shop switches it on for the bottle', async ({
  page,
}) => {
  const collar = () => popup(page).getByRole('region', { name: de('editor:collar.title') });
  await openShop(page);
  await openPopup(page);
  await toStep(page, 'finish');
  await expect(page.getByTestId('bottle-preview')).toHaveAttribute('data-mode', /3d|flat/, {
    timeout: 20_000,
  });
  await expect(collar()).toHaveCount(0);

  await openShop(page, { collar: true });
  await openPopup(page);
  await toStep(page, 'finish');
  await expect(collar()).toBeVisible({ timeout: 20_000 });
  await expect(collar().getByRole('checkbox')).not.toBeChecked();
});

test("the shop theme's CSS does not change the app", async ({ page }) => {
  const look = (target: ReturnType<Page['getByRole']>) =>
    target.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        fontSize: style.fontSize,
        fontFamily: style.fontFamily,
        color: style.color,
        background: style.backgroundColor,
        letterSpacing: style.letterSpacing,
        textTransform: style.textTransform,
        lineHeight: style.lineHeight,
        borderRadius: style.borderRadius,
        boxSizing: style.boxSizing,
      };
    });
  const targets = (target: Page) => [
    // A panel heading in both (the popup's editor step has no templates panel; the properties
    // are hidden until "Position").
    target.getByRole('heading', { name: de('preview:title'), exact: true }),
    target.getByRole('button', { name: de('editor:addText') }),
    // A form field in both (the shop has neither the label size nor the print download; the
    // photo's file field is hidden behind the app's own button): the graphics block's.
    target.getByLabel(de('editor:graphics.category'), { exact: true }),
  ];

  // The same elements in the standalone app, in German.
  await page.goto('/');
  await page.getByRole('button', { name: 'Deutsch (DE)' }).click();
  // The preview's heading is drawn again when the 3D preview is ready: measure it after that.
  const previewReady = () =>
    expect(page.getByTestId('bottle-preview')).toHaveAttribute('data-mode', /3d|flat/, {
      timeout: 20_000,
    });
  await previewReady();
  await openGraphics(page);
  const standalone = await Promise.all(targets(page).map(look));

  await openShop(page);
  await openPopup(page);
  await toStep(page, 'design');
  await expect(page.getByRole('heading', { name: de('preview:title'), exact: true })).toBeVisible();
  await previewReady();
  await openGraphics(popup(page));
  expect(await Promise.all(targets(page).map(look))).toEqual(standalone);
});

test('in the popup on a wide screen, and on a right-to-left page, the layout holds', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openShop(page);
  // A right-to-left page around the app (for example an Arabic theme).
  await page.evaluate(() => {
    document.documentElement.dir = 'rtl';
  });
  await openPopup(page);
  await toStep(page, 'design');
  const stage = page.getByTestId('label-canvas');
  // No templates in the editor's toolbar: step 1 is the template choice.
  await expect(popup(page).locator('.editor-toolbar button')).toHaveCount(5);
  await expect(
    popup(page).getByRole('button', { name: new RegExp(`^${de('templates:titleTemplatesOnly')}`) }),
  ).toHaveCount(0);
  // The properties, opened for a new text: in the left column, below the layers.
  await page.getByRole('button', { name: de('editor:addText') }).click();
  await openProperties(page);
  const panel = page.getByRole('region', { name: de('editor:properties'), exact: true });
  await expect(panel).toBeVisible();

  // The popup is wide: the panel is next to the label, on its left, inside the popup.
  const box = await popup(page).boundingBox();
  const wide = { stage: await stage.boundingBox(), panel: await panel.boundingBox() };
  // The whole label fits in the window (900 px high), between the popup's title and steps and
  // its step buttons.
  const buttons = await popup(page).locator('.steps-actions').boundingBox();
  expect((wide.stage?.y ?? 0) + (wide.stage?.height ?? 0)).toBeLessThanOrEqual(buttons?.y ?? 900);
  expect((wide.panel?.x ?? 0) + (wide.panel?.width ?? 0)).toBeLessThan((wide.stage?.x ?? 0) + 1);
  for (const target of [stage, panel, page.getByRole('button', { name: de('editor:addText') })]) {
    const inner = await target.boundingBox();
    expect(inner?.x ?? -1).toBeGreaterThanOrEqual((box?.x ?? 0) - 1);
    expect((inner?.x ?? 0) + (inner?.width ?? 0)).toBeLessThanOrEqual(
      (box?.x ?? 0) + (box?.width ?? 0) + 1,
    );
  }
  for (const target of [
    page.getByRole('button', { name: de('editor:addText') }),
    blockNotice(page),
  ]) {
    expect(await target.evaluate((element) => getComputedStyle(element).direction)).toBe('ltr');
  }
});

test('takes the full width also in theme layouts that size blocks to their content', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openShop(page);
  await expect(designButton(page)).toBeVisible();
  const host = page.locator('#wine-label-designer');
  const panel = blockNotice(page);

  // How themes lay out the blocks of a section (the designer's element is a child of <main>).
  // Flex and block layouts give the block a width: the designer takes all of it. Layouts that
  // size a block only by its content (inline-block, an auto grid column) give it none: then
  // the designer takes the phone width instead of collapsing.
  const layouts = [
    {
      name: 'flex column, items at the start',
      css: 'display:flex;flex-direction:column;align-items:flex-start',
      full: true,
    },
    { name: 'flex row', css: 'display:flex;flex-direction:row', full: true },
    { name: 'block', css: 'display:block', full: true },
    {
      name: 'grid with an auto column',
      css: 'display:grid;grid-template-columns:auto;justify-content:start',
      full: false,
    },
    { name: 'inline-block wrapper', css: 'display:block', wrap: true, full: false },
  ];
  for (const { name, css, wrap = false, full } of layouts) {
    await page.evaluate(
      ([style, wrapIt]) => {
        const main = document.querySelector('main');
        const element = document.querySelector<HTMLElement>('#wine-label-designer');
        if (!main || !element) return;
        main.setAttribute('style', style ?? '');
        if (wrapIt === 'true') {
          const wrapper = document.createElement('div');
          wrapper.style.display = 'inline-block';
          main.insertBefore(wrapper, element);
          wrapper.append(element);
        }
      },
      [css, String(wrap)],
    );
    // The room for the designer: the section's width, less what other items take in a row.
    const available = await page.locator('main').evaluate((main) => {
      const style = getComputedStyle(main);
      if (style.display !== 'flex' || style.flexDirection !== 'row') return main.clientWidth;
      const others = [...main.children].filter(
        (child) => !child.contains(document.querySelector('#wine-label-designer')),
      );
      const gaps = parseFloat(style.columnGap) || 0;
      return (
        main.clientWidth -
        others.reduce((sum, child) => sum + child.getBoundingClientRect().width + gaps, 0)
      );
    });
    const width = async () => (await host.boundingBox())?.width ?? 0;
    // Wait for the layout (slow with software graphics), then check with the measured value,
    // so a failure shows the width.
    const minimum = full ? available * 0.95 : 319;
    await expect
      .poll(width, { timeout: 15_000 })
      .toBeGreaterThanOrEqual(minimum)
      .catch(() => undefined);
    expect(await width(), name).toBeGreaterThanOrEqual(minimum);
    expect(await width(), name).toBeLessThanOrEqual(available + 1);
    // The block's notice and button inside are usable at that width.
    expect((await panel.boundingBox())?.width ?? 0, name).toBeGreaterThan(200);
  }
});

test('fits padded sections on a small phone in every theme layout, without sideways scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openShop(page);
  await expect(designButton(page)).toBeVisible();
  const host = page.locator('#wine-label-designer');

  // Themes pad their sections, so less than the 320 px fallback is left. The block must
  // shrink to the room it gets in every layout, also those that size a block by its content.
  const layouts = [
    {
      name: 'flex column, items at the start',
      css: 'display:flex;flex-direction:column;align-items:flex-start',
    },
    { name: 'flex row, wrapping', css: 'display:flex;flex-direction:row;flex-wrap:wrap' },
    { name: 'block', css: 'display:block' },
    {
      name: 'grid with an auto column',
      css: 'display:grid;grid-template-columns:auto;justify-content:start',
    },
    { name: 'inline-block wrapper', css: 'display:block', wrap: true },
  ];
  for (const { name, css, wrap = false } of layouts) {
    await page.evaluate(
      ([style, wrapIt]) => {
        const main = document.querySelector('main');
        const element = document.querySelector<HTMLElement>('#wine-label-designer');
        if (!main || !element) return;
        main.setAttribute('style', `${style ?? ''};padding:0 24px;box-sizing:border-box`);
        const old = document.querySelector('[data-test-wrapper]');
        if (old) old.replaceWith(element);
        if (wrapIt === 'true') {
          const wrapper = document.createElement('div');
          wrapper.dataset.testWrapper = '';
          wrapper.style.display = 'inline-block';
          main.insertBefore(wrapper, element);
          wrapper.append(element);
        }
      },
      [css, String(wrap)],
    );
    // The section's content box: its width less the padding.
    const room = await page.locator('main').evaluate((main) => {
      const box = main.getBoundingClientRect();
      const style = getComputedStyle(main);
      return {
        left: box.left + parseFloat(style.paddingLeft),
        right: box.right - parseFloat(style.paddingRight),
      };
    });
    const edges = async () => {
      const box = await host.boundingBox();
      return { left: box?.x ?? 0, right: (box?.x ?? 0) + (box?.width ?? 0) };
    };
    await expect
      .poll(async () => (await edges()).right, { timeout: 15_000 })
      .toBeLessThanOrEqual(room.right + 1)
      .catch(() => undefined);
    const { left, right } = await edges();
    expect(right, name).toBeLessThanOrEqual(room.right + 1);
    expect(right - left, name).toBeGreaterThan(200);
    expect(
      await page.evaluate(() => {
        const root = document.documentElement;
        return root.scrollWidth - root.clientWidth;
      }),
      `${name}: sideways scrolling`,
    ).toBeLessThanOrEqual(0);
  }
});

test('no accessibility problems in the embedded block (WCAG 2.2 A and AA, as a11y.spec.ts)', async ({
  page,
}) => {
  for (const size of [
    { width: 1280, height: 900 },
    { width: 320, height: 640 },
  ]) {
    await page.setViewportSize(size);
    await openShop(page);
    // The block below the theme's picker (the open popup: see 'personalised label' below).
    await expect(designButton(page)).toBeVisible();
    // Only the app: the shop page around it is the theme's responsibility.
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .include('#wine-label-designer')
      .analyze();
    expect(
      violations.map(
        (violation) =>
          `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(' | ')}`,
      ),
      `${String(size.width)} px`,
    ).toEqual([]);
    // No horizontal scrolling on a small phone.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      size.width,
    );
  }
});

test("full flow: only the shop page and the app's files on the CDN, nothing about the user", async ({
  page,
  context,
}) => {
  await captureDownloads(page);
  const { requests: recordedRequests, sockets } = await openShop(page);
  await openPopup(page);

  // Template (loads its fonts from the CDN; step 1 leads to the editor), own text, photo, PDF.
  await page
    .getByRole('group', { name: de('templates:templates') })
    .getByRole('button', { name: de('templates:templateNames.classic') })
    .click();
  await expect(page.getByTestId('bottle-preview')).toHaveAttribute('data-mode', /3d|flat/, {
    timeout: 20_000,
  });
  await openLayers(page);
  const layers = page.getByRole('list', { name: de('editor:layers') });
  await layers.getByRole('button', { name: 'Spätburgunder' }).click();
  await typeOnLabel(page, USER_TEXT);
  await chooseFile(page, IMAGE_INPUT, PHOTO_NAME, 'image/jpeg', {
    canvas: { type: 'image/jpeg', width: 1200, height: 900 },
  });
  await expect(layers.getByRole('button', { name: de('editor:imageLayer') })).toBeVisible();
  // The PDF is made by "Save label" (step 3; the popup has no print download) and attached to
  // the theme's form; nothing is sent before "Add to cart".
  await toStep(page, 'finish');
  await popup(page)
    .getByRole('button', { name: de('export:label.save') })
    .click();
  await expect(popup(page)).toBeHidden({ timeout: 20_000 });
  expect(
    await page
      .locator('#product-form-main input[name="properties[Label PDF]"]')
      .evaluate((field: HTMLInputElement) => field.files?.[0]?.type ?? ''),
  ).toBe('application/pdf');

  const requests = await recordedRequests();

  // Every element of the app (the root and all inside it; the <link> next to it shows no
  // text) names only generic fonts or the app's own label fonts (WLD …),
  // never a name the theme could define and load from elsewhere.
  const named = await page.locator('#wine-label-designer').evaluate((host) => {
    const families = new Set<string>();
    for (const element of host.shadowRoot?.querySelectorAll('.wld-root, .wld-root *') ?? []) {
      for (const family of getComputedStyle(element).fontFamily.split(',')) {
        families.add(family.trim().replace(/^"|"$/g, ''));
      }
    }
    return [...families];
  });
  expect(
    named.filter(
      (family) => !/^(system-ui|sans-serif|serif|cursive|monospace|WLD .+)$/.test(family),
    ),
  ).toEqual([]);

  // The label fonts came from the CDN and are in use, under the app's own names; the theme's
  // font with the same name (product.html) was never loaded.
  // Shopify accepts no font files in an extension, so each font comes as a script.
  const fromCdn = requests.filter(({ url }) => url.startsWith(CDN)).map(({ url }) => url);
  expect(fromCdn.some((url) => /\/wld-PlayfairDisplay-[\w-]+\.js$/.test(url))).toBe(true);
  expect(fromCdn.filter((url) => !/\.(jpe?g|js|css|png|svg|json|wasm)$/.test(url))).toEqual([]);
  expect(await page.evaluate(() => document.fonts.check('16px "WLD Playfair Display"'))).toBe(true);

  expect(
    privacyProblems(requests, { sources: SOURCES, userData: [USER_TEXT, PHOTO_NAME] }),
  ).toEqual([]);
  expect(sockets).toEqual([]);

  // Nothing stored: no cookies, no web storage, no IndexedDB, no service worker.
  expect(await context.cookies()).toEqual([]);
  const stored = await page.evaluate(async () => ({
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
    cookie: document.cookie,
    workers: (await navigator.serviceWorker.getRegistrations()).length,
    databases: (await indexedDB.databases()).length,
  }));
  expect(stored).toEqual({ local: [], session: [], cookie: '', workers: 0, databases: 0 });
});

/** A label with the user's own text and photo, as in the full flow above. */
async function makeLabel(page: Page) {
  // Step 1: the template; it leads to step 2, the editor.
  await page
    .getByRole('group', { name: de('templates:templates') })
    .getByRole('button', { name: de('templates:templateNames.classic') })
    .click();
  await expect(page.getByTestId('bottle-preview')).toHaveAttribute('data-mode', /3d|flat/, {
    timeout: 20_000,
  });
  await openLayers(page);
  const layers = page.getByRole('list', { name: de('editor:layers') });
  await layers.getByRole('button', { name: 'Spätburgunder' }).click();
  await typeOnLabel(page, USER_TEXT);
  await chooseFile(page, IMAGE_INPUT, PHOTO_NAME, 'image/jpeg', {
    canvas: { type: 'image/jpeg', width: 1200, height: 900 },
  });
  await expect(layers.getByRole('button', { name: de('editor:imageLayer') })).toBeVisible();
}

test("a WOFF2 font loads in the shop under the app's own name", async ({ page }) => {
  await openShop(page);
  await openPopup(page);
  await toStep(page, 'design');
  await popup(page)
    .getByRole('button', { name: de('editor:addText') })
    .click();
  await popup(page).getByLabel(de('editor:fields.font'), { exact: true }).selectOption('Fraunces');
  // Added under the app's own name and loaded; never under the plain name, which a theme may
  // use for a font of its own. (Chrome reports family names in quotes.)
  const faces = () =>
    page.evaluate(() =>
      [...document.fonts].map((face) => [face.family.replace(/^"|"$/g, ''), face.status]),
    );
  await expect.poll(faces).toContainEqual(['WLD Fraunces', 'loaded']);
  expect((await faces()).map(([family]) => family)).not.toContain('Fraunces');
});

test("the graphics gallery works in the popup, with only the app's own files", async ({ page }) => {
  const recorder = await openShop(page);
  await openPopup(page);
  await toStep(page, 'design');
  await openGraphics(popup(page));
  const gallery = popup(page).getByRole('region', { name: de('editor:graphics.title') });
  await gallery.getByLabel(de('editor:graphics.category'), { exact: true }).selectOption('nature');
  await gallery.getByRole('button', { name: de('graphics:names.grapes'), exact: true }).click();
  await openLayers(page);
  await expect(
    popup(page)
      .getByRole('list', { name: de('editor:layers') })
      .getByRole('button', {
        name: de('graphics:names.grapes'),
      }),
  ).toBeVisible();
  expect(privacyProblems(await recorder.requests(), { sources: SOURCES, userData: [] })).toEqual(
    [],
  );
  expect(recorder.sockets).toEqual([]);
});

test('"Licences" in the popup shows the notices, and closing them keeps the popup open', async ({
  page,
}) => {
  await openShop(page);
  await openPopup(page);
  await toStep(page, 'design');
  await popup(page)
    .getByRole('button', { name: de('editor:licences') })
    .click();
  const notices = page.getByRole('dialog', { name: de('editor:licencesTitle') });
  await expect(notices.getByTestId('licence-notices')).toHaveText(/^react \d+\.\d+\.\d+ \(MIT\)$/m);
  await expect(notices.getByTestId('licence-notices')).toHaveText(/^Playfair Display \(font\)$/m);
  await page.keyboard.press('Escape');
  await expect(notices).toBeHidden();
  await expect(popup(page)).toBeVisible();
});

test("the shop's own graphics: offered first, drawn, recoloured; a broken file is not used", async ({
  page,
}) => {
  const recorder = await openShop(page, {
    graphics: [
      { handle: 'logo', name: 'Unser Logo', url: '/cdn/shop/files/logo.svg?v=1', one_colour: true },
      {
        handle: 'broken',
        name: 'Kaputt',
        url: '/cdn/shop/files/broken.svg?v=1',
        one_colour: false,
      },
    ],
  });
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'warning') warnings.push(message.text());
  });
  await openPopup(page);
  await toStep(page, 'design');
  await openGraphics(popup(page));
  const gallery = popup(page).getByRole('region', { name: de('editor:graphics.title') });
  await expect(gallery.getByLabel(de('editor:graphics.category'), { exact: true })).toHaveValue(
    'shop',
  );
  await gallery.getByRole('button', { name: 'Unser Logo', exact: true }).click();
  await openLayers(page);
  const layers = popup(page).getByRole('list', { name: de('editor:layers') });
  await expect(layers.getByRole('button', { name: 'Unser Logo' })).toBeVisible();
  // One colour: the shopper can choose it.
  await expect(popup(page).getByLabel(de('editor:fields.color'), { exact: true })).toBeVisible();

  // The broken file is refused when it is loaded: nothing is added.
  await gallery.getByRole('button', { name: 'Kaputt', exact: true }).click();
  await expect.poll(() => warnings.join(' ')).toContain('<script>');
  await expect(layers.getByRole('button', { name: 'Kaputt' })).toHaveCount(0);

  expect(privacyProblems(await recorder.requests(), { sources: SOURCES, userData: [] })).toEqual(
    [],
  );
});

test("the full cover: the console names the product's missing wine details", async ({ page }) => {
  const attributes = {
    'data-bottle': 'schlegel-750',
    'data-full-cover-width': '247',
    'data-full-cover-height': '110',
    'data-full-cover-panel-width': '127',
    'data-label-language': 'de',
  };
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'warning' && message.text().includes('full cover'))
      warnings.push(message.text());
  });
  await openShop(page, {
    fullCover: { attributes, wineInfo: { ...exampleWineInfo, allergens: null } },
  });
  await openPopup(page);
  await expect
    .poll(() => warnings)
    .toEqual([
      'Wine Label Designer: No full cover for this product: wine_info.allergens is not set.',
    ]);
});

// Photo styles in the shop (AGENTS.md, "Photo styles", point 2): the block names the files in the
// shop's Files; the popup loads a style's files only when the shopper first uses it.
const STYLE_FILES = {
  runtime: '/cdn/shop/files/wine-label-style-runtime-1.31.1.wasm.gz?v=1',
  udnie: '/cdn/shop/files/wine-label-style-udnie-1.onnx?v=1',
};

test("photo styles in the shop: from the shop's Files, only when used, without credentials", async ({
  page,
}) => {
  await runStylesOnCpu(page);
  const recorder = await openShop(page, { styleFiles: STYLE_FILES });
  await openPopup(page);
  await toStep(page, 'design');
  await chooseFile(page, IMAGE_INPUT, PHOTO_NAME, 'image/jpeg', {
    canvas: { type: 'image/jpeg', width: 160, height: 120 },
  });
  const styleRequests = async () =>
    (await recorder.requests()).filter((request) => request.url.includes('wine-label-style-'));
  // Nothing loaded before a style is chosen.
  await openFilter(
    popup(page).getByRole('button', { name: de('editor:style.button'), exact: true }),
  );
  expect(await styleRequests()).toEqual([]);

  const udnie = popup(page).getByRole('radio', { name: de('editor:style.udnie'), exact: true });
  await udnie.click();
  await expect(udnie).toBeChecked({ timeout: 30_000 });
  const loaded = await styleRequests();
  expect(loaded.map((request) => new URL(request.url).pathname).sort()).toEqual([
    '/cdn/shop/files/wine-label-style-runtime-1.31.1.wasm.gz',
    '/cdn/shop/files/wine-label-style-udnie-1.onnx',
  ]);
  for (const request of loaded) {
    expect(request.method).toBe('GET');
    expect(request.headers.cookie).toBeUndefined();
  }
  expect(
    privacyProblems(await recorder.requests(), { sources: SOURCES, userData: [PHOTO_NAME] }),
  ).toEqual([]);
});

test('Sketch in the shop loads the runtime and its own model only', async ({ page }) => {
  await runStylesOnCpu(page);
  const recorder = await openShop(page, {
    styleFiles: {
      ...STYLE_FILES,
      sketch: '/cdn/shop/files/wine-label-style-sketch-1.onnx?v=1',
      ink: '/cdn/shop/files/wine-label-style-ink-1.onnx?v=1',
    },
  });
  await openPopup(page);
  await toStep(page, 'design');
  await chooseFile(page, IMAGE_INPUT, PHOTO_NAME, 'image/jpeg', {
    canvas: { type: 'image/jpeg', width: 160, height: 120 },
  });
  await openFilter(
    popup(page).getByRole('button', { name: de('editor:style.button'), exact: true }),
  );
  await expect(popup(page).getByRole('radio', { name: de('editor:style.ink') })).toBeVisible();
  const sketch = popup(page).getByRole('radio', { name: de('editor:style.sketch'), exact: true });
  await sketch.click();
  await expect(sketch).toBeChecked({ timeout: 30_000 });
  const loaded = (await recorder.requests()).filter((request) =>
    request.url.includes('wine-label-style-'),
  );
  expect(loaded.map((request) => new URL(request.url).pathname).sort()).toEqual([
    '/cdn/shop/files/wine-label-style-runtime-1.31.1.wasm.gz',
    '/cdn/shop/files/wine-label-style-sketch-1.onnx',
  ]);
  expect(
    privacyProblems(await recorder.requests(), { sources: SOURCES, userData: [PHOTO_NAME] }),
  ).toEqual([]);
});

test('a shop whose block names only some styles offers only those', async ({ page }) => {
  await runStylesOnCpu(page);
  await openShop(page, { styleFiles: STYLE_FILES });
  await openPopup(page);
  await toStep(page, 'design');
  await chooseFile(page, IMAGE_INPUT, PHOTO_NAME, 'image/jpeg', {
    canvas: { type: 'image/jpeg', width: 160, height: 120 },
  });
  await openFilter(
    popup(page).getByRole('button', { name: de('editor:style.button'), exact: true }),
  );
  await expect(
    popup(page).getByRole('radio', { name: de('editor:style.udnie'), exact: true }),
  ).toBeVisible();
  await expect(
    popup(page).getByRole('radio', { name: de('editor:style.sketch'), exact: true }),
  ).toHaveCount(0);
});

for (const width of [320, 412]) {
  test(`on a phone (${String(width)} px), no tool of a photo's row lies on another`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width, height: 780 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    await runStylesOnCpu(page);
    await openShop(page, { styleFiles: STYLE_FILES });
    await openPopup(page);
    await toStep(page, 'design');
    await chooseFile(page, IMAGE_INPUT, PHOTO_NAME, 'image/jpeg', {
      canvas: { type: 'image/jpeg', width: 160, height: 120 },
    });
    const row = popup(page).locator('.floating-toolbar-docked');
    await expect(
      row.getByRole('button', { name: de('editor:style.button'), exact: true }),
    ).toBeVisible();
    const boxes = await row.getByRole('button').evaluateAll((buttons) =>
      buttons.map((button) => {
        const { left, right } = button.getBoundingClientRect();
        return { left, right };
      }),
    );
    expect(boxes.length).toBeGreaterThanOrEqual(9);
    const overlaps = boxes.flatMap((box, index) => {
      const before = boxes[index - 1];
      return before && box.left < before.right - 0.5 ? [index] : [];
    });
    expect(overlaps).toEqual([]);
    await context.close();
  });
}

test('no photo styles unless the shop offers them', async ({ page }) => {
  await runStylesOnCpu(page);
  await openShop(page);
  await openPopup(page);
  await toStep(page, 'design');
  await chooseFile(page, IMAGE_INPUT, PHOTO_NAME, 'image/jpeg', {
    canvas: { type: 'image/jpeg', width: 160, height: 120 },
  });
  await expect(
    popup(page).getByRole('button', { name: de('editor:useAsBackground') }),
  ).toBeVisible();
  await expect(
    popup(page).getByRole('button', { name: de('editor:style.button'), exact: true }),
  ).toHaveCount(0);
});

test('the product page loads only the block: the designer follows, at the latest on click', async ({
  page,
}) => {
  // The designer's code is held back until the test lets it through.
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await openShop(page, {
    beforeOpening: (shop) =>
      shop.route(`${CDN}${ASSETS}wld-Designer-*.js`, async (route) => {
        await held;
        await route.fallback();
      }),
  });
  await expect(designButton(page)).toBeVisible();
  await designButton(page).click();
  await expect(popup(page).getByRole('status')).toHaveText(de('export:label.loading'));
  release();
  await expect(popup(page).getByRole('group', { name: de('templates:templates') })).toBeVisible();
  await expect(popup(page).getByText(de('export:label.loading'))).toHaveCount(0);
});

test('the popup guides through three steps: pick a template, create the label, finish', async ({
  page,
}) => {
  await openShop(page, { collar: true });
  await openPopup(page);

  // Step 1: the templates, nothing else.
  await expect(stepButton(page, 'template')).toHaveAttribute('aria-current', 'step');
  await expect(
    popup(page).getByRole('heading', { name: de('export:steps.pickTitle') }),
  ).toBeFocused();
  const templates = popup(page).getByRole('group', { name: de('templates:templates') });
  await expect(templates.getByRole('button')).toHaveCount(2);
  await expect(popup(page).getByTestId('label-canvas')).toHaveCount(0);
  await expect(stepButton(page, 'finish')).toBeDisabled();

  // Picking a template leads to step 2: the editor, without templates, collar or saving.
  await templates.getByRole('button', { name: de('templates:templateNames.classic') }).click();
  await expect(stepButton(page, 'design')).toHaveAttribute('aria-current', 'step');
  await expect(popup(page).getByTestId('label-canvas')).toBeVisible();
  await expect(popup(page).getByRole('group', { name: de('templates:templates') })).toHaveCount(0);
  await expect(popup(page).getByRole('region', { name: de('editor:collar.title') })).toHaveCount(0);
  await expect(popup(page).getByRole('button', { name: de('export:label.save') })).toHaveCount(0);

  // Step 3: the collar label, the bottle and "Save label".
  await next(page).click();
  await expect(stepButton(page, 'finish')).toHaveAttribute('aria-current', 'step');
  await expect(popup(page).getByRole('region', { name: de('editor:collar.title') })).toBeVisible();
  await expect(popup(page).getByRole('button', { name: de('export:label.save') })).toBeVisible();
  await expect(popup(page).getByTestId('bottle-preview')).toBeVisible();
  await expect(popup(page).getByTestId('label-canvas')).toHaveCount(0);

  // Back, and any step already reached, by its button.
  await back(page).click();
  await expect(stepButton(page, 'design')).toHaveAttribute('aria-current', 'step');
  await stepButton(page, 'template').click();
  await expect(stepButton(page, 'template')).toHaveAttribute('aria-current', 'step');
  await stepButton(page, 'finish').click();
  await expect(stepButton(page, 'finish')).toHaveAttribute('aria-current', 'step');
});

test('on a phone the step bar fits on one line; every step keeps its name for screen readers', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openShop(page);
  await openPopup(page);
  const buttons = steps(page).getByRole('button');
  await expect(buttons).toHaveCount(3);
  const tops = await buttons.evaluateAll((elements) =>
    elements.map((element) => Math.round(element.getBoundingClientRect().top)),
  );
  expect(new Set(tops).size).toBe(1);
  for (const key of ['template', 'design', 'finish'] as const) {
    await expect(stepButton(page, key)).toHaveCount(1);
  }
});

test('"Next" in step 1 keeps the label as it is (an empty label, or the one being edited)', async ({
  page,
}) => {
  await openShop(page);
  await openPopup(page);
  await next(page).click();
  await expect(stepButton(page, 'design')).toHaveAttribute('aria-current', 'step');
  await openLayers(page);
  await expect(
    popup(page)
      .getByRole('list', { name: de('editor:layers') })
      .getByRole('button'),
  ).toHaveCount(0);
});

// The personalised label (AGENTS.md, "Order upload"): picking "Personalised label" in the
// theme's own picker (or "Design label" in the block) opens the designer in a popup; "Save
// label" attaches the PDF to the theme's product forms. The theme's own button sends it.
test.describe('personalised label in a popup', () => {
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const DESIGN_ID = /name="properties\[_Design ID\]"\r\n\r\n([^\r]*)\r\n/;
  const themeAdd = (page: Page) => page.locator('#product-form-main button');
  const price = (page: Page) => page.locator('[data-theme-price]');
  const editButton = (page: Page) => page.getByRole('button', { name: de('export:label.edit') });

  /** The theme's cart requests: the names of the form's parts, and the whole body. */
  function cartPosts(page: Page) {
    const posts: { names: string[]; body: string }[] = [];
    page.on('request', (request) => {
      if (request.url() !== CART_ADD || request.method() !== 'POST') return;
      const body = request.postData() ?? '';
      posts.push({ names: [...body.matchAll(/; name="([^"]+)"/g)].map((m) => m[1] ?? ''), body });
    });
    return posts;
  }

  async function saveLabel(page: Page) {
    await openPopup(page);
    await makeLabel(page);
    await toStep(page, 'finish');
    await popup(page)
      .getByRole('button', { name: de('export:label.save') })
      .click();
    await expect(popup(page)).toBeHidden({ timeout: 20_000 });
  }

  test('the paper, matt or glossy: shown on the bottle and sent with the order as "Papier"', async ({
    page,
  }) => {
    const posts = cartPosts(page);
    await openShop(page);
    await openPopup(page);
    await makeLabel(page);
    await toStep(page, 'finish');
    const paper = popup(page).getByRole('group', { name: de('export:paper.title') });
    await expect(paper.getByRole('radio', { name: de('export:paper.matt') })).toBeChecked();
    const preview = popup(page).getByTestId('bottle-preview');
    await expect(preview).toHaveAttribute('data-paper', 'matt');
    await paper.getByRole('radio', { name: de('export:paper.glossy') }).check();
    await expect(preview).toHaveAttribute('data-paper', 'glossy');

    await popup(page)
      .getByRole('button', { name: de('export:label.save') })
      .click();
    await expect(popup(page)).toBeHidden({ timeout: 20_000 });
    await expect(page.locator('#product-form-main input[name="properties[Papier]"]')).toHaveValue(
      'Glänzend',
    );
    await themeAdd(page).click();
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0]?.body).toMatch(/name="properties\[Papier\]"\r\n\r\nGlänzend\r\n/);

    // "Edit label" opens at step 2 and keeps the choice.
    await editButton(page).click();
    await expect(stepButton(page, 'design')).toHaveAttribute('aria-current', 'step');
    await toStep(page, 'finish');
    await expect(
      popup(page)
        .getByRole('group', { name: de('export:paper.title') })
        .getByRole('radio', { name: de('export:paper.glossy') }),
    ).toBeChecked();
  });

  test('shows "Design label" with its notice; the original label is ordered without a PDF', async ({
    page,
  }) => {
    const posts = cartPosts(page);
    await openShop(page);
    await expect(designButton(page)).toHaveAccessibleDescription(de('export:label.notice'));
    expect(de('export:label.notice')).toMatch(/Fotos/);
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await expect(popup(page)).toBeHidden();

    await themeAdd(page).click();
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0]?.names).toEqual(['id', 'quantity']);
    expect(posts[0]?.body).toMatch(/name="id"\r\n\r\n101\r\n/);
  });

  test('"Design label" selects the personalised label and opens the popup', async ({ page }) => {
    await openShop(page);
    await designButton(page).click();
    await expect(popup(page)).toBeVisible();
    await expect(radio(page, 'Personalised label')).toBeChecked();
    await expect(price(page)).toHaveText('17,00 €');
  });

  test('closing the popup without saving goes back to the original label', async ({ page }) => {
    const posts = cartPosts(page);
    await openShop(page);
    await openPopup(page);
    await expect(price(page)).toHaveText('17,00 €');
    await popup(page)
      .getByRole('button', { name: de('export:label.close') })
      .click();
    await expect(popup(page)).toBeHidden();
    await expect(radio(page, 'Original label')).toBeChecked();
    await expect(price(page)).toHaveText('12,00 €');

    // Escape closes it the same way.
    await openPopup(page);
    // First the theme's switch to this label: else the checks below see the old price and form.
    await expect(price(page)).toHaveText('17,00 €');
    await page.keyboard.press('Escape');
    await expect(popup(page)).toBeHidden();
    await expect(radio(page, 'Original label')).toBeChecked();
    // The theme switches its form a moment later (like loading the variant); then add.
    await expect(price(page)).toHaveText('12,00 €');
    await expect(page.locator('#product-form-main input[name="id"]')).toHaveValue('101');

    await themeAdd(page).click();
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0]?.names).toEqual(['id', 'quantity']);
  });

  test('refuses "Add to cart" for the personalised variant without a label, and says why', async ({
    page,
  }) => {
    const posts = cartPosts(page);
    await openShop(page);
    await expect(designButton(page)).toBeVisible();
    // Selected without a click by the shopper, as when the page opens with that variant: the
    // popup does not open by itself.
    await radio(page, 'Personalised label').evaluate((input: HTMLInputElement) => {
      input.checked = true;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await expect(price(page)).toHaveText('17,00 €');
    await expect(popup(page)).toBeHidden();

    await themeAdd(page).click();
    await expect(page.getByRole('alert')).toHaveText(de('export:label.required'));
    const message = await page
      .locator('#product-form-main input[name="properties[Label PDF]"]')
      .evaluate((field: HTMLInputElement) => field.validationMessage);
    expect(message).toBe(de('export:label.required'));
    await page.waitForTimeout(300);
    expect(posts).toEqual([]);
  });

  test('Save label attaches the PDF, the theme sends it; the app itself sends nothing', async ({
    page,
  }) => {
    const posts = cartPosts(page);
    const { requests: recordedRequests } = await openShop(page);
    await saveLabel(page);

    await expect(page.getByText(de('export:label.saved'))).toBeVisible();
    await expect(editButton(page)).toBeVisible();

    // A small preview of the saved label on the product's bottle, next to "Edit label".
    const small = page.getByTestId('bottle-preview-small');
    await expect(small).toHaveAttribute('data-bottle', 'schlegel-750');
    await expect(small).toHaveAttribute('data-mode', /3d|flat/, { timeout: 20_000 });
    const smallBox = await small.boundingBox();
    const editBox = await editButton(page).boundingBox();
    expect(smallBox?.width ?? 0).toBeLessThanOrEqual(180);
    expect(smallBox?.width ?? 0).toBeGreaterThan(60);
    expect(Math.abs((smallBox?.y ?? 0) - (editBox?.y ?? 999))).toBeLessThan(smallBox?.height ?? 0);
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .include('#wine-label-designer')
      .analyze();
    expect(violations.map((violation) => violation.id)).toEqual([]);
    await expect(designButton(page)).toHaveCount(0);
    await expect(radio(page, 'Personalised label')).toBeChecked();
    await expect(price(page)).toHaveText('17,00 €');
    for (const form of ['#product-form-main', '#product-form-sticky']) {
      await expect(page.locator(`${form} input[name="id"]`)).toHaveValue('102');
      await expect(page.locator(`${form} input[name="properties[Label PDF]"]`)).toHaveCount(1);
      // The paper goes with the order (matt unless chosen otherwise; the owner's German names).
      await expect(page.locator(`${form} input[name="properties[Papier]"]`)).toHaveValue('Matt');
    }
    // Another product's form on the page gets nothing, nor a form that sends to another site.
    await expect(page.locator('#quick-add-other input[type="file"]')).toHaveCount(0);
    await expect(page.locator('#foreign-form input[type="file"]')).toHaveCount(0);
    // Nothing has left the browser yet.
    expect((await recordedRequests()).filter((request) => request.method !== 'GET')).toEqual([]);

    await themeAdd(page).click();
    await expect.poll(() => posts.length).toBe(1);
    const { names, body } = posts[0] ?? { names: [], body: '' };
    expect(names).toEqual([
      'id',
      'quantity',
      'properties[Label PDF]',
      'properties[Papier]',
      'properties[_Label design]',
      'properties[_Design ID]',
      'properties[_Label template]',
      'properties[_Label kind]',
    ]);
    expect(body).toMatch(/name="properties\[Papier\]"\r\n\r\nMatt\r\n/);
    // The design file goes with it (AGENTS.md, "Order upload"), with its ID and its template:
    // names starting with "_" are hidden from the shopper by Shopify (SHOPIFY-DESIGN-TEST.md).
    expect(body).toContain('filename="wine-label-design.json"');
    expect(body).toContain('Content-Type: application/json');
    expect(body).toContain('"format": "fonsultancy-wine-label"');
    const designId = DESIGN_ID.exec(body)?.[1];
    expect(designId).toMatch(UUID);
    expect(body).toContain(`"designId": "${String(designId)}"`);
    expect(body).toMatch(/name="properties\[_Label template\]"\r\n\r\nclassic\r\n/);
    // What was saved: a label (a full cover says "fullCover"; docs/specs/full-cover-label.md).
    expect(body).toMatch(/name="properties\[_Label kind\]"\r\n\r\nlabel\r\n/);
    expect(body).toContain('"templateId": "classic"');
    expect(body).toMatch(/name="id"\r\n\r\n102\r\n/);
    expect(body).toContain('filename="wine-label.pdf"');
    expect(body).toContain('Content-Type: application/pdf');
    expect(body).toContain('%PDF-');
    expect(body).not.toContain(PHOTO_NAME);

    // Every other request follows the usual rules.
    const requests = await recordedRequests();
    const others = requests.filter((request) => request.method !== 'POST');
    expect(requests.length - others.length).toBe(1);
    expect(
      privacyProblems(others, { sources: SOURCES, userData: [USER_TEXT, PHOTO_NAME] }),
    ).toEqual([]);

    // "Edit label" opens the popup again, with the design kept; closing it keeps the label.
    await editButton(page).click();
    await expect(popup(page)).toBeVisible();
    await openLayers(page);
    await expect(
      popup(page)
        .getByRole('list', { name: de('editor:layers') })
        .getByRole('button', { name: USER_TEXT }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popup(page)).toBeHidden();
    await expect(radio(page, 'Personalised label')).toBeChecked();
    await expect(editButton(page)).toBeVisible();
  });

  test('one design ID per design: kept when the label is saved again, new with another template', async ({
    page,
  }) => {
    await openShop(page);
    await saveLabel(page);
    const form = page.locator('#product-form-main');
    const idField = form.locator('input[name="properties[_Design ID]"]');
    const templateField = form.locator('input[name="properties[_Label template]"]');
    const first = await idField.inputValue();
    expect(first).toMatch(UUID);
    // Both product forms carry the same design.
    await expect(
      page.locator('#product-form-sticky input[name="properties[_Design ID]"]'),
    ).toHaveValue(first);

    // Edited and saved again: the same design, the same ID.
    await editButton(page).click();
    await toStep(page, 'finish');
    await popup(page)
      .getByRole('button', { name: de('export:label.save') })
      .click();
    await expect(popup(page)).toBeHidden({ timeout: 20_000 });
    await expect(idField).toHaveValue(first);
    await expect(templateField).toHaveValue('classic');

    // Starting over with another template: a new design with a new ID.
    await editButton(page).click();
    await toStep(page, 'template');
    await popup(page)
      .getByRole('group', { name: de('templates:templates') })
      .getByRole('button', { name: de('templates:templateNames.blank') })
      .click();
    await toStep(page, 'finish');
    await popup(page)
      .getByRole('button', { name: de('export:label.save') })
      .click();
    await expect(popup(page)).toBeHidden({ timeout: 20_000 });
    await expect(templateField).toHaveValue('blank');
    const second = await idField.inputValue();
    expect(second).toMatch(UUID);
    expect(second).not.toBe(first);
  });

  test('a label PDF over 20 MB is not attached, and the shopper is told what helps', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openShop(page);
    await openPopup(page);
    await toStep(page, 'design');
    await popup(page)
      .getByRole('button', { name: de('editor:photo.title'), exact: true })
      .click();
    // Nine very detailed photos (noise does not compress): about 2.6 MB each in the PDF.
    const input = popup(page).locator(IMAGE_INPUT);
    for (let i = 0; i < 9; i++) {
      await input.evaluate(async (element: HTMLInputElement, seed) => {
        const [w, h] = [1500, 1950];
        const canvas = new OffscreenCanvas(w, h);
        const context = canvas.getContext('2d');
        if (!context) throw new Error('no 2d context');
        const pixels = context.createImageData(w, h);
        let s = 12_345 + seed;
        for (let p = 0; p < pixels.data.length; p++) {
          s = (s * 16_807) % 2_147_483_647;
          pixels.data[p] = p % 4 === 3 ? 255 : s & 255;
        }
        context.putImageData(pixels, 0, 0);
        const blob = await canvas.convertToBlob({ type: 'image/png' });
        const files = new DataTransfer();
        files.items.add(new File([blob], `detail-${String(seed)}.png`, { type: 'image/png' }));
        element.files = files.files;
        element.dispatchEvent(new Event('change', { bubbles: true }));
      }, i);
      await openLayers(page);
      await expect(
        popup(page)
          .getByRole('list', { name: de('editor:layers') })
          .getByRole('button'),
      ).toHaveCount(i + 1, { timeout: 30_000 });
    }

    await toStep(page, 'finish');
    await popup(page)
      .getByRole('button', { name: de('export:label.save') })
      .click();
    const status = popup(page).getByTestId('save-label-status');
    await expect(status).toContainText('MB', { timeout: 120_000 });
    // Announced to screen readers as an alert.
    await expect(status).toHaveAttribute('role', 'alert');
    await expect(status).toContainText(/höchstens 20 MB/);
    await expect(status).toContainText(/Fotos/);
    // Nothing attached: the popup stays open, the label is not saved.
    await expect(popup(page)).toBeVisible();
    await expect(editButton(page)).toHaveCount(0);
    expect(
      await page
        .locator('#product-form-main input[name="properties[Label PDF]"]')
        .evaluate((field: HTMLInputElement) => field.files?.length ?? 0),
    ).toBe(0);
  });

  test('closing the popup while the PDF is still being made cancels the save', async ({ page }) => {
    await openShop(page);
    // The PDF code loads slowly, so the shopper can close the popup before it is ready.
    await page.route(`${CDN}${ASSETS}wld-exportPdf-*.js`, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.fallback();
    });
    await openPopup(page);
    await makeLabel(page);
    await toStep(page, 'finish');
    await popup(page)
      .getByRole('button', { name: de('export:label.save') })
      .click();
    await popup(page)
      .getByRole('button', { name: de('export:label.close') })
      .click();
    await expect(popup(page)).toBeHidden();
    await expect(radio(page, 'Original label')).toBeChecked();

    // Well after the PDF would have been ready: still the original label, nothing attached.
    await page.waitForTimeout(3000);
    await expect(radio(page, 'Original label')).toBeChecked();
    await expect(page.locator('#product-form-main input[name="id"]')).toHaveValue('101');
    await expect(designButton(page)).toBeVisible();
    await expect(editButton(page)).toHaveCount(0);
    expect(
      await page
        .locator('#product-form-main input[name="properties[Label PDF]"]')
        .evaluate((field: HTMLInputElement) => field.files?.length ?? 0),
    ).toBe(0);
  });

  test('while the PDF is being made, the focus stays on "Save label", which says it is busy', async ({
    page,
  }) => {
    await openShop(page);
    let pdfRequests = 0;
    await page.route(`${CDN}${ASSETS}wld-exportPdf-*.js`, async (route) => {
      pdfRequests += 1;
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.fallback();
    });
    await openPopup(page);
    await makeLabel(page);
    await toStep(page, 'finish');
    const save = popup(page).getByRole('button', { name: de('export:label.save') });
    await save.focus();
    await page.keyboard.press('Enter');
    await expect(popup(page).getByTestId('save-label-status')).toHaveText(
      de('export:label.saving'),
    );
    await expect(save).toBeFocused();
    await expect(save).toHaveAttribute('aria-disabled', 'true');
    // Pressing it again does not start a second save.
    await page.keyboard.press('Enter');
    await expect(popup(page)).toBeHidden({ timeout: 20_000 });
    expect(pdfRequests).toBe(1);
    await expect(editButton(page)).toBeVisible();
  });

  test('Escape on the label canvas deselects; elsewhere it closes the popup', async ({ page }) => {
    await openShop(page);
    await openPopup(page);
    await makeLabel(page);
    const canvas = popup(page).getByRole('application', { name: de('editor:canvasLabel') });
    // "Delete" is in the selected element's toolbar: there only while something is selected.
    const deleteButton = popup(page).getByRole('button', { name: de('editor:delete') });
    await canvas.focus();
    await expect(deleteButton).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popup(page)).toBeVisible();
    await expect(deleteButton).toBeHidden();

    // With an element selected and the focus on a button: Escape closes the popup.
    await openLayers(page);
    await popup(page)
      .getByRole('list', { name: de('editor:layers') })
      .getByRole('button', { name: USER_TEXT })
      .click();
    await expect(deleteButton).toBeVisible();
    // A button of the editor step ("Save label" is in step 3).
    await next(page).focus();
    await page.keyboard.press('Escape');
    await expect(popup(page)).toBeHidden();
  });

  test('Escape closes the popup while the PDF is still being made, and cancels the save', async ({
    page,
  }) => {
    await openShop(page);
    await page.route(`${CDN}${ASSETS}wld-exportPdf-*.js`, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.fallback();
    });
    await openPopup(page);
    await makeLabel(page);
    await toStep(page, 'finish');
    await popup(page)
      .getByRole('button', { name: de('export:label.save') })
      .click();
    await expect(popup(page).getByTestId('save-label-status')).toHaveText(
      de('export:label.saving'),
    );
    await page.keyboard.press('Escape');
    await expect(popup(page)).toBeHidden();
    await expect(radio(page, 'Original label')).toBeChecked();

    // Well after the PDF would have been ready: still nothing saved.
    await page.waitForTimeout(3000);
    await expect(designButton(page)).toBeVisible();
    await expect(editButton(page)).toHaveCount(0);
  });

  test('a theme that resets its form after adding still sends the PDF the next time', async ({
    page,
  }) => {
    const posts = cartPosts(page);
    await openShop(page);
    await saveLabel(page);
    await themeAdd(page).click();
    await expect.poll(() => posts.length).toBe(1);

    // Some themes reset the form after "Add to cart"; that empties file fields.
    await page.locator('#product-form-main').evaluate((form: HTMLFormElement) => {
      form.reset();
    });
    await themeAdd(page).click();
    await expect.poll(() => posts.length).toBe(2);
    expect(posts[1]?.names).toEqual([
      'id',
      'quantity',
      'properties[Label PDF]',
      'properties[Papier]',
      'properties[_Label design]',
      'properties[_Design ID]',
      'properties[_Label template]',
      'properties[_Label kind]',
    ]);
    expect(posts[1]?.body).toContain('%PDF-');
    expect(posts[1]?.body).toContain('filename="wine-label-design.json"');
  });

  test('a form that changes to another product or another site loses the PDF', async ({ page }) => {
    await openShop(page);
    await saveLabel(page);
    for (const form of ['#product-form-main', '#product-form-sticky']) {
      await expect(page.locator(`${form} input[name="properties[Label PDF]"]`)).toHaveCount(1);
    }

    // The theme reuses its forms: the sticky bar now adds another product, and the main form
    // sends to another site. Neither may keep the label.
    await page.evaluate(() => {
      const sticky = document.querySelector<HTMLFormElement>('#product-form-sticky');
      const main = document.querySelector<HTMLFormElement>('#product-form-main');
      if (!sticky || !main) throw new Error('forms missing');
      (sticky.elements.namedItem('id') as HTMLInputElement).value = '999';
      main.action = 'https://other-site.example/cart/add';
      // Any later sync (a click, a page change) must clean up.
      document.body.append(document.createElement('div'));
    });
    for (const form of ['#product-form-main', '#product-form-sticky']) {
      await expect(page.locator(`${form} input[type="file"]`)).toHaveCount(0);
      await expect(page.locator(`${form} input[name="properties[Papier]"]`)).toHaveCount(0);
    }
  });

  test('the original label is sent without the PDF; back to personalised, the label is kept', async ({
    page,
  }) => {
    const posts = cartPosts(page);
    await openShop(page);
    await saveLabel(page);

    await radio(page, 'Original label').check();
    await expect(page.locator('#product-form-main input[name="id"]')).toHaveValue('101');
    await expect(designButton(page)).toBeVisible();
    await themeAdd(page).click();
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0]?.names).toEqual(['id', 'quantity']);

    // Back to the personalised label: the saved label is attached again, without the popup.
    await radio(page, 'Personalised label').check();
    await expect(page.locator('#product-form-main input[name="id"]')).toHaveValue('102');
    await expect(editButton(page)).toBeVisible();
    await expect(popup(page)).toBeHidden();
    await themeAdd(page).click();
    await expect.poll(() => posts.length).toBe(2);
    expect(posts[1]?.names).toEqual([
      'id',
      'quantity',
      'properties[Label PDF]',
      'properties[Papier]',
      'properties[_Label design]',
      'properties[_Design ID]',
      'properties[_Label template]',
      'properties[_Label kind]',
    ]);
  });

  test('after the first save, keyboard focus is on "Edit label"', async ({ page }) => {
    await openShop(page);
    await designButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(popup(page)).toBeVisible();
    await makeLabel(page);
    await toStep(page, 'finish');
    await popup(page)
      .getByRole('button', { name: de('export:label.save') })
      .click();
    await expect(popup(page)).toBeHidden({ timeout: 20_000 });
    await expect(editButton(page)).toBeFocused();
  });

  test("the block's text follows the theme's text color, also on a dark theme", async ({
    page,
  }) => {
    await openShop(page);
    await page.evaluate(() => {
      document.body.style.background = 'rgb(20, 20, 20)';
      document.body.style.color = 'rgb(240, 240, 240)';
    });
    await expect(blockNotice(page)).toHaveCSS('color', 'rgb(240, 240, 240)');
  });

  // Adapted with the project owner's approval, 2026-12-16: since PR 2 (editing on a phone) nothing
  // lies over the popup's content any more (its title bar, the tools below the step and the step
  // buttons are parts of their own), so a field can only be hidden by not being scrolled into
  // view. Before, it checked overlaps with the sticky title bar and Save bar; that counted the
  // label as covered at 320 x 640, where it is taller than the step left above an open sheet.
  test('a focused field in the popup is always scrolled into view, in the step and in its tools', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openShop(page);
    await designButton(page).click();
    // (It ends with the "Photo" sheet open and the photo selected: tools below the step.)
    await makeLabel(page);
    const hidden: string[] = [];
    for (let step = 0; step < 60; step += 1) {
      await page.keyboard.press('Tab');
      const problem = await page.evaluate(() => {
        let active: Element | null = document.activeElement;
        while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
        const dialog = active?.closest('dialog');
        if (!active || !dialog || active === dialog) return null;
        const box = active.getBoundingClientRect();
        if (box.height === 0) return null;
        // In view in everything it scrolls in (the step, a sheet, the toolbar row): completely
        // where it fits, else filling all of the visible part.
        const inView = (start: number, end: number, viewStart: number, viewEnd: number) =>
          end - start <= viewEnd - viewStart
            ? start >= viewStart - 1 && end <= viewEnd + 1
            : start <= viewStart + 1 && end >= viewEnd - 1;
        for (let node = active.parentElement; node && node !== dialog; node = node.parentElement) {
          if (getComputedStyle(node).overflow === 'visible') continue;
          const view = node.getBoundingClientRect();
          if (
            !inView(box.top, box.bottom, view.top, view.bottom) ||
            !inView(box.left, box.right, view.left, view.right)
          ) {
            return `${active.tagName} ${active.getAttribute('aria-label') ?? active.textContent}`;
          }
        }
        return null;
      });
      if (problem) hidden.push(problem);
    }
    expect(hidden).toEqual([]);
  });

  test('the "Save label" section scrolls with the rest: with its notice, it would cover a large part of the screen', async ({
    page,
  }) => {
    for (const size of [
      { width: 320, height: 640 },
      { width: 1280, height: 900 },
    ]) {
      await page.setViewportSize(size);
      await openShop(page);
      await designButton(page).click();
      await toStep(page, 'finish');
      const section = popup(page).locator('.save-label-panel');
      await expect(section).toBeVisible({ timeout: 20_000 });
      // The notice stays next to the button: the shopper reads it before saving.
      await expect(section.getByText(de('export:label.saveNotice'))).toBeVisible();
      expect(
        await section.evaluate((element) => getComputedStyle(element).position),
        `${String(size.width)} px`,
      ).not.toBe('sticky');
    }
  });

  test('a theme form with novalidate is still refused without a label', async ({ page }) => {
    const posts = cartPosts(page);
    await openShop(page);
    await page.locator('#product-form-main').evaluate((form: HTMLFormElement) => {
      form.noValidate = true;
    });
    await radio(page, 'Personalised label').evaluate((input: HTMLInputElement) => {
      input.checked = true;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await expect(price(page)).toHaveText('17,00 €');
    await themeAdd(page).click();
    await expect(page.getByRole('alert')).toHaveText(de('export:label.required'));
    await page.waitForTimeout(300);
    expect(posts).toEqual([]);
  });

  test('a theme script clicking the picker does not open the popup', async ({ page }) => {
    await openShop(page);
    await expect(designButton(page)).toBeVisible();
    // For example a theme that restores the variant from the address.
    await radio(page, 'Personalised label').evaluate((input: HTMLInputElement) => {
      input.click();
    });
    await expect(price(page)).toHaveText('17,00 €');
    await page.waitForTimeout(500);
    await expect(popup(page)).toBeHidden();
  });

  test("another product's picker with the same values does not open this designer", async ({
    page,
  }) => {
    await openShop(page);
    await expect(designButton(page)).toBeVisible();
    // A quick-add card of another wine, with its own label picker.
    await page.evaluate(() => {
      const card = document.createElement('section');
      card.innerHTML =
        '<fieldset><legend>Other wine</legend>' +
        '<label><input type="radio" name="other-label" value="Original label" checked> Original label</label>' +
        '<label><input type="radio" name="other-label" value="Personalised label"> Personalised label</label>' +
        '</fieldset>' +
        '<form id="quick-add-picker" action="/cart/add" method="post">' +
        '<input type="hidden" name="id" value="999"><button type="submit">Add</button></form>';
      document.body.append(card);
    });
    await page.locator('input[name="other-label"][value="Personalised label"]').check();
    await page.waitForTimeout(500);
    await expect(popup(page)).toBeHidden();
    await expect(page.locator('#product-form-main input[name="id"]')).toHaveValue('101');
  });

  test('the popup fills a phone screen and has no accessibility problems', async ({ page }) => {
    for (const size of [
      { width: 1280, height: 900 },
      { width: 320, height: 640 },
    ]) {
      await page.setViewportSize(size);
      await openShop(page);
      await designButton(page).click();
      await expect(steps(page)).toBeVisible({ timeout: 20_000 });
      const box = await popup(page).boundingBox();
      if (size.width === 320) {
        expect(box?.width).toBeCloseTo(320, 0);
        expect(box?.height).toBeCloseTo(640, 0);
      } else {
        expect(box?.width).toBe(1200);
      }
      // Every step: no accessibility problems, and no sideways scrolling.
      for (const key of ['template', 'design', 'finish'] as const) {
        await toStep(page, key);
        if (key !== 'template') {
          await expect(page.getByTestId('bottle-preview')).toHaveAttribute('data-mode', /3d|flat/, {
            timeout: 20_000,
          });
        }
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .include('#wine-label-designer')
          .analyze();
        expect(
          violations.map(
            (violation) =>
              `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(' | ')}`,
          ),
          `${String(size.width)} px, ${key}`,
        ).toEqual([]);
        // The popup's content scrolls inside it, never sideways: the popup, and its step, which
        // scrolls on its own (2026-12-16).
        for (const scroller of [popup(page), popup(page).locator('.steps-body')]) {
          expect(
            await scroller.evaluate((element) => element.scrollWidth - element.clientWidth),
            `${String(size.width)} px, ${key}`,
          ).toBeLessThanOrEqual(0);
        }
      }
    }
  });

  test('"Edit label" opens the saved label at step 2, to change it', async ({ page }) => {
    await openShop(page);
    await openPopup(page);
    await makeLabel(page);
    await next(page).click();
    await popup(page)
      .getByRole('button', { name: de('export:label.save') })
      .click();
    await expect(popup(page)).toBeHidden({ timeout: 30_000 });
    await editButton(page).click();
    await expect(stepButton(page, 'design')).toHaveAttribute('aria-current', 'step');
    await expect(popup(page).getByTestId('label-canvas')).toBeVisible();
  });
});

/** A collar template as the shop stores it: a bordeaux bar with the winery's name. */
const goldBand = {
  id: 'gold-band',
  name: 'Gold band',
  design: {
    format: 'fonsultancy-wine-collar',
    schemaVersion: COLLAR_TEMPLATE_VERSION,
    background: '#f2ede4',
    seal: null,
    widthMm: 40,
    heightMm: 20,
    elements: [
      {
        id: 'bar',
        type: 'shape',
        shape: 'rect',
        x: 2,
        y: 5,
        width: 36,
        height: 10,
        rotation: 0,
        opacity: 1,
        style: { fill: '#7b1e3a', stroke: null, strokeWidthMm: 0, cornerRadiusMm: 0 },
      },
      {
        id: 'name',
        type: 'text',
        text: 'WEINGUT SONNENHANG',
        x: 2,
        y: 7,
        width: 36,
        height: 6,
        rotation: 0,
        opacity: 1,
        style: {
          fontFamily: 'Playfair Display',
          fontSizePt: 9,
          fontWeight: 'normal',
          fontStyle: 'normal',
          color: '#ffffff',
          align: 'center',
          lineHeight: 1.2,
          letterSpacingEm: 0,
          curveDeg: 0,
        },
      },
    ],
  },
};

const collarSection = (page: Page) =>
  popup(page).getByRole('region', { name: de('editor:collar.title') });

test("step 3 offers the bottle's collar templates: none by default, then its texts and colour", async ({
  page,
}) => {
  await openShop(page, { collar: true, collarTemplates: [goldBand] });
  await openPopup(page);
  await toStep(page, 'finish');
  const choices = collarSection(page).getByRole('group', { name: de('editor:collar.choices') });
  await expect(choices).toBeVisible({ timeout: 20_000 });
  await expect(choices.getByRole('radio', { name: de('editor:collar.none') })).toBeChecked();
  // The automatic collar's switch is not offered: the shop has its own templates.
  await expect(collarSection(page).getByRole('checkbox')).toHaveCount(0);
  // Each card shows the template drawn.
  await expect(choices.locator('img')).toHaveAttribute('src', /^data:image\/png/, {
    timeout: 20_000,
  });

  await choices.getByRole('radio', { name: 'Gold band' }).check();
  const text = collarSection(page).getByLabel(de('editor:collar.text'), { exact: true });
  await expect(text).toHaveValue('WEINGUT SONNENHANG');
  await expect(text).toHaveAttribute('maxlength', '120');
  const colour = collarSection(page).getByLabel(de('editor:collar.background'), { exact: true });
  await expect(colour).toHaveValue('#f2ede4');
  await text.fill('WEINGUT MUSTERHOF');
  await colour.fill('#1d1a2b');

  // Accessible, also on a small phone (no horizontal scrolling).
  for (const size of [
    { width: 1280, height: 900 },
    { width: 320, height: 640 },
  ]) {
    await page.setViewportSize(size);
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .include('#wine-label-designer')
      .analyze();
    expect(
      violations.map((violation) => violation.id),
      `${String(size.width)} px`,
    ).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      size.width,
    );
  }
  await page.setViewportSize({ width: 1280, height: 900 });

  // The design file holds the chosen template with the shopper's text and colour.
  const saved = JSON.parse(await orderedDesign(page, { reopen: true })) as {
    collar: {
      enabled: boolean;
      background: string;
      template: { id: string; elements: { text?: string }[] };
    };
  };
  expect(saved.collar.enabled).toBe(true);
  expect(saved.collar.background).toBe('#1d1a2b');
  expect(saved.collar.template.id).toBe('gold-band');
  expect(saved.collar.template.elements[1]?.text).toBe('WEINGUT MUSTERHOF');

  // "No collar label" again: the fields go.
  await choices.getByRole('radio', { name: de('editor:collar.none') }).check();
  await expect(text).toHaveCount(0);
});

test('without collar templates, step 3 keeps the automatic collar label', async ({ page }) => {
  await openShop(page, { collar: true, collarTemplates: [] });
  await openPopup(page);
  await toStep(page, 'finish');
  await expect(collarSection(page).getByRole('checkbox')).toBeVisible({ timeout: 20_000 });
  await expect(collarSection(page).getByRole('radio')).toHaveCount(0);
});

/** A collar template with a seal: a year (on the seal), and a spot for the shopper's photo. */
const sealBand = {
  id: 'seal-band',
  name: 'Seal band',
  design: {
    ...goldBand.design,
    seal: { photo: true },
    elements: [
      ...goldBand.design.elements,
      { ...goldBand.design.elements[1], id: 'year', text: '2024', width: 30, x: 3 },
    ],
  },
};

test("step 3: the template's texts (band and seal alike) and the shopper's photo in the seal", async ({
  page,
}) => {
  await openShop(page, { collar: true, collarTemplates: [sealBand] });
  await openPopup(page);
  await toStep(page, 'finish');
  const choices = collarSection(page).getByRole('group', { name: de('editor:collar.choices') });
  await choices.getByRole('radio', { name: 'Seal band' }).check();
  // One field per text, wherever it lies on the collar: the band's, then the seal's.
  await expect(
    collarSection(page).getByLabel(de('editor:collar.templateText', { number: 1 }), {
      exact: true,
    }),
  ).toHaveValue('WEINGUT SONNENHANG');
  const year = collarSection(page).getByLabel(de('editor:collar.templateText', { number: 2 }), {
    exact: true,
  });
  await expect(year).toHaveValue('2024');
  await expect(year).toHaveAttribute('maxlength', '120');
  await year.fill('2025');

  // The photo: through the same checks as every upload, then cut to the circle ("Apply").
  await chooseFile(page, IMAGE_INPUT, PHOTO_NAME, 'image/jpeg', {
    canvas: { type: 'image/jpeg', width: 400, height: 400 },
  });
  await collarSection(page)
    .getByRole('button', { name: de('editor:collar.cropApply') })
    .click();
  const remove = collarSection(page).getByRole('button', {
    name: de('editor:collar.removeSealPhoto'),
  });
  await expect(remove).toBeVisible();

  const save = async () => {
    return JSON.parse(await orderedDesign(page, { reopen: true })) as {
      assets: Record<string, { dataUrl: string }>;
      collar: {
        sealPhoto?: string;
        template: { elements: { text?: string }[] };
      };
    };
  };
  const withPhoto = await save();
  expect(withPhoto.collar.template.elements[2]?.text).toBe('2025');
  const photoId = withPhoto.collar.sealPhoto ?? '';
  expect(withPhoto.assets[photoId]?.dataUrl).toMatch(/^data:image\/(png|jpeg|webp);base64,/);

  // Removed: neither the photo nor its image stays in the design.
  await remove.click();
  await expect(remove).toHaveCount(0);
  const without = await save();
  expect(without.collar.sealPhoto).toBeUndefined();
  expect(without.assets[photoId]).toBeUndefined();
});

/** A PNG, left half red and right half blue, as the bytes of a file. */
async function halfRedHalfBlue(page: Page, width: number, height: number): Promise<number[]> {
  return page.evaluate(
    async ({ width, height }) => {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no 2d context');
      context.fillStyle = '#ff0000';
      context.fillRect(0, 0, width / 2, height);
      context.fillStyle = '#0000ff';
      context.fillRect(width / 2, 0, width / 2, height);
      const blob = await canvas.convertToBlob({ type: 'image/png' });
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    { width, height },
  );
}

/** Saves the label; the seal photo of its design: its size and colours ("red", "blue", or "other"). */
async function savedSealPhoto(page: Page, points: { x: number; y: number }[]) {
  const saved = JSON.parse(await orderedDesign(page)) as {
    assets: Record<string, { dataUrl: string }>;
    collar: { sealPhoto?: string };
  };
  const dataUrl = saved.assets[saved.collar.sealPhoto ?? '']?.dataUrl ?? '';
  return page.evaluate(
    async ({ dataUrl, points }) => {
      const image = new Image();
      image.src = dataUrl;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('no 2d context');
      context.drawImage(image, 0, 0);
      const colours = points.map(({ x, y }) => {
        const [r = 0, g = 0, b = 0] = context.getImageData(
          Math.floor(x * canvas.width),
          Math.floor(y * canvas.height),
          1,
          1,
        ).data;
        if (r > 200 && g < 60 && b < 60) return 'red';
        if (b > 200 && r < 60 && g < 60) return 'blue';
        return 'other';
      });
      return { width: canvas.width, height: canvas.height, colours };
    },
    { dataUrl, points },
  );
}

/** Step 3 with the seal's photo, half red and half blue, uploaded: its window to cut it. */
async function cropSealPhoto(page: Page) {
  await openShop(page, { collar: true, collarTemplates: [sealBand] });
  await openPopup(page);
  await toStep(page, 'finish');
  const section = collarSection(page);
  await section
    .getByRole('group', { name: de('editor:collar.choices') })
    .getByRole('radio', { name: 'Seal band' })
    .check();
  await chooseFile(page, IMAGE_INPUT, 'photo.png', 'image/png', {
    bytes: await halfRedHalfBlue(page, 1200, 600),
  });
  const crop = section.getByRole('group', { name: de('editor:collar.cropTitle') });
  await expect(crop).toBeVisible();
  return {
    crop,
    circle: crop.getByRole('application', { name: de('editor:collar.cropCanvas') }),
    apply: crop.getByRole('button', { name: de('editor:collar.cropApply') }),
    adjust: section.getByRole('button', { name: de('editor:collar.adjustSealPhoto') }),
    remove: section.getByRole('button', { name: de('editor:collar.removeSealPhoto') }),
  };
}

test('the window to cut the seal photo: accessible, and nothing is used before "Apply"', async ({
  page,
}) => {
  const { remove } = await cropSealPhoto(page);
  // Not used before "Apply".
  await expect(remove).toHaveCount(0);
  // No accessibility problems in the window, on a desktop and on a small phone; it fits.
  for (const size of [
    { width: 1280, height: 900 },
    { width: 320, height: 640 },
  ]) {
    await page.setViewportSize(size);
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .include('#wine-label-designer')
      .analyze();
    expect(
      violations.map((violation) => violation.id),
      `${String(size.width)} px`,
    ).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      size.width,
    );
  }
});

type SealCrop = Awaited<ReturnType<typeof cropSealPhoto>>;
/**
 * The shopper cuts the photo step by step. Each test does the steps up to its own and then saves
 * the label (which closes the popup) to look at the photo of the order's design.
 */
const CROP_STEPS: {
  name: string;
  act: (page: Page, parts: SealCrop) => Promise<void>;
  points: { x: number; y: number }[];
  colours?: string[];
  size?: number;
}[] = [
  {
    name: 'dragged to the right: the circle shows its left, red half',
    act: async (page, { crop, circle, apply, remove }) => {
      // Ready when the photo is shown ("Apply" waits for it).
      await expect(apply).toBeEnabled();
      await circle.scrollIntoViewIfNeeded();
      const box = await circle.boundingBox();
      if (!box) throw new Error('no circle');
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 4 });
      await page.mouse.up();
      await apply.click();
      await expect(crop).toHaveCount(0);
      await expect(remove).toBeVisible();
    },
    points: [{ x: 0.5, y: 0.5 }],
    colours: ['red'],
    // The photo circle's size in print at 300 dpi (the 36 mm seal less its 2 mm frame: 32 mm,
    // 378 px); the photo has the pixels for it.
    size: 378,
  },
  {
    name: '"Cancel" keeps the photo as it was',
    act: async (_page, { crop, adjust }) => {
      await adjust.click();
      await expect(crop).toBeVisible();
      await crop.getByRole('button', { name: de('editor:collar.cropCancel') }).click();
      await expect(crop).toHaveCount(0);
    },
    points: [{ x: 0.5, y: 0.5 }],
    colours: ['red'],
  },
  {
    // "Adjust photo" starts again from the uploaded photo: its blue half is still there.
    name: 'adjusted with the arrow keys: the circle shows its blue half',
    act: async (page, { adjust, circle, apply }) => {
      await adjust.click();
      await circle.focus();
      for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowLeft');
      await apply.click();
    },
    points: [{ x: 0.5, y: 0.5 }],
    colours: ['blue'],
  },
  {
    name: 'a quarter turn clockwise: its left (red) is at the top, its right (blue) below',
    act: async (_page, { crop, adjust, apply }) => {
      await adjust.click();
      await crop.getByRole('button', { name: de('editor:collar.cropTurn90') }).click();
      // Back to the middle (the keyboard moved it): along the photo's width, now up and down.
      await expect(crop.getByLabel(de('editor:collar.cropTurn'))).toHaveValue('0');
      await crop.getByRole('button', { name: de('editor:collar.cropCentre') }).click();
      await apply.click();
    },
    points: [
      { x: 0.5, y: 0.2 },
      { x: 0.5, y: 0.8 },
    ],
    colours: ['red', 'blue'],
  },
  {
    name: 'zoomed in too far for print: the window says so, and it has only what it shows',
    act: async (_page, { crop, adjust, apply }) => {
      await adjust.click();
      await expect(crop.getByText(de('editor:collar.cropBlurry'))).toHaveCount(0);
      await crop.getByLabel(de('editor:collar.cropZoom')).fill('2');
      await expect(crop.getByText(de('editor:collar.cropBlurry'))).toBeVisible();
      await apply.click();
    },
    points: [{ x: 0.5, y: 0.5 }],
    size: 300,
  },
];

for (const [index, step] of CROP_STEPS.entries()) {
  test(`the seal photo, ${step.name}`, async ({ page }) => {
    const parts = await cropSealPhoto(page);
    for (const { act } of CROP_STEPS.slice(0, index + 1)) await act(page, parts);
    await expect(parts.crop).toHaveCount(0);
    const photo = await savedSealPhoto(page, step.points);
    if (step.colours) expect(photo.colours).toEqual(step.colours);
    if (step.size) expect([photo.width, photo.height]).toEqual([step.size, step.size]);
  });
}

test('a seal without a photo spot offers no photo upload', async ({ page }) => {
  const noPhoto = {
    ...sealBand,
    design: { ...sealBand.design, seal: { ...sealBand.design.seal, photo: false } },
  };
  await openShop(page, { collar: true, collarTemplates: [noPhoto] });
  await openPopup(page);
  await toStep(page, 'finish');
  const choices = collarSection(page).getByRole('group', { name: de('editor:collar.choices') });
  await choices.getByRole('radio', { name: 'Seal band' }).check();
  await expect(
    collarSection(page).getByLabel(de('editor:collar.templateText', { number: 2 }), {
      exact: true,
    }),
  ).toHaveValue('2024');
  await expect(page.locator(IMAGE_INPUT)).toHaveCount(0);
});

test.describe('"Use this design" from "My label designs" (?design=<ID>)', () => {
  const ID = 'fd9edc93-8b9d-441a-b08f-740fa215677b';
  const OTHER = 'aa0a2223-4174-41a2-8129-6b243b6f77ac';
  const fileOf = (order: number, id: string) => `order-${String(order)}-design-${id}.json`;
  const entry = (order: number, id: string) => ({
    designId: id,
    order: `#${String(order)}`,
    url: `//wine-shop.example/cdn/shop/files/${fileOf(order, id)}?v=1`,
  });
  const designRequests = (requests: readonly { url: string }[]) =>
    requests.map((request) => request.url).filter((url) => url.includes('-design-'));
  const useButton = (page: Page, order: string) =>
    page.getByRole('button', { name: de('export:label.useDesign', { order }) });
  const layer = (page: Page, name: string) =>
    popup(page)
      .getByRole('list', { name: de('editor:layers') })
      .getByRole('button', { name: new RegExp(name) });

  test.beforeEach(() => {
    const ordered = (id: string, text: string) => {
      const design = sampleDesign();
      const elements = design.elements.map((element) =>
        element.type === 'text' ? { ...element, text } : element,
      );
      return serializeDesign({ ...design, designId: id, elements });
    };
    designFiles[fileOf(1020, ID)] = ordered(ID, 'Erste Version V1');
    designFiles[fileOf(1024, ID)] = ordered(ID, 'Neueste Version V2');
    designFiles[fileOf(1021, OTHER)] = ordered(OTHER, 'Anderes Design');
    // A file under this design's name that holds another design: never used.
    designFiles[fileOf(1030, ID)] = ordered(OTHER, 'Untergeschoben');
  });

  test("opens the latest version from the buyer's own list at step 2, after a click", async ({
    page,
  }) => {
    const recorder = await openShop(page, {
      myDesigns: [entry(1020, ID), entry(1021, OTHER), entry(1024, ID)],
      search: `?design=${ID}`,
    });
    // The popup does not open by itself: the block offers the design instead of "Design label".
    await expect(useButton(page, '#1024')).toBeVisible();
    await expect(popup(page)).toBeHidden();
    await useButton(page, '#1024').click();
    await expect(popup(page)).toBeVisible();
    await expect(stepButton(page, 'design')).toHaveAttribute('aria-current', 'step');
    await expect(radio(page, 'Personalised label')).toBeChecked();
    await openLayers(page);
    await expect(layer(page, 'Neueste Version V2')).toBeVisible();

    const requests = await recorder.requests();
    expect(designRequests(requests)).toEqual([`${SHOP}/cdn/shop/files/${fileOf(1024, ID)}?v=1`]);
    expect(privacyProblems(requests, { sources: SOURCES, userData: [] })).toEqual([]);
  });

  test('keeps the standard bottle when the design was made for another one', async ({ page }) => {
    const design = { ...sampleDesign(), designId: ID, bottleId: 'champagne-750' };
    designFiles[fileOf(1020, ID)] = serializeDesign(design);
    // Without the product's bottle, the standard bottle is used; the shopper cannot change it.
    await openShop(page, {
      withoutBottle: true,
      myDesigns: [entry(1020, ID)],
      search: `?design=${ID}`,
    });
    await useButton(page, '#1020').click();
    await expect(stepButton(page, 'design')).toHaveAttribute('aria-current', 'step');
    await expect(page.getByTestId('bottle-preview')).toHaveAttribute('data-bottle', 'bordeaux-750');
  });

  test('loads nothing for an ID that is not in the list', async ({ page }) => {
    const recorder = await openShop(page, {
      myDesigns: [entry(1021, OTHER)],
      search: `?design=${ID}`,
    });
    await expect(designButton(page)).toBeVisible();
    await openPopup(page);
    await expect(stepButton(page, 'template')).toHaveAttribute('aria-current', 'step');
    expect(designRequests(await recorder.requests())).toEqual([]);
  });

  test('loads nothing when signed out (no list on the page)', async ({ page }) => {
    const recorder = await openShop(page, { search: `?design=${ID}` });
    await expect(designButton(page)).toBeVisible();
    expect(designRequests(await recorder.requests())).toEqual([]);
  });

  test('refuses a file that is not this design, and says so', async ({ page }) => {
    await openShop(page, { myDesigns: [entry(1030, ID)], search: `?design=${ID}` });
    await expect(page.getByRole('alert')).toHaveText(de('export:label.useDesignFailed'));
    await expect(useButton(page, '#1030')).toHaveCount(0);
    await designButton(page).click();
    await expect(popup(page)).toBeVisible();
    await expect(stepButton(page, 'template')).toHaveAttribute('aria-current', 'step');
  });
});

test.describe('on a phone, the shopper', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  /** How long a layout check is retried while the popup settles. */
  const LAYOUT_SETTLE_MS = 10_000;

  /**
   * Where these elements are on the screen, once each is visible. Reading a box straight after a
   * step opens can find an element not laid out yet (on a busy machine), so the callers also
   * retry their layout checks until the popup has settled (`toPass`).
   */
  async function boxes(...targets: Locator[]) {
    const found = [];
    for (const target of targets) {
      await expect(target).toBeVisible();
      const box = await target.boundingBox();
      if (!box) throw new Error('not visible');
      found.push(box);
    }
    return found;
  }

  /** Whether the element is completely on the screen (844 px high). */
  async function expectOnScreen(target: Locator) {
    await expect(async () => {
      const [box] = await boxes(target);
      expect(box?.y).toBeGreaterThanOrEqual(0);
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(844);
    }).toPass({ timeout: LAYOUT_SETTLE_MS });
  }
  /** Scrolls the step (it scrolls on its own; the buttons stay below it). */
  const scrollPopup = (page: Page, to: 'middle' | 'end') =>
    popup(page)
      .locator('.steps-body')
      .evaluate((body, where) => {
        body.scrollTop = where === 'end' ? body.scrollHeight : body.scrollHeight / 3;
      }, to);

  test('always reaches "Next" and "Back", without scrolling to the end of a step', async ({
    page,
  }) => {
    await openShop(page);
    await openPopup(page);
    await toStep(page, 'design');
    await expectOnScreen(next(page));
    await expectOnScreen(back(page));
    for (const to of ['middle', 'end'] as const) {
      await scrollPopup(page, to);
      await expectOnScreen(next(page));
    }
    await next(page).click();
    await expect(stepButton(page, 'finish')).toHaveAttribute('aria-current', 'step');
    await expectOnScreen(back(page));
    await scrollPopup(page, 'middle');
    await expectOnScreen(back(page));
  });

  test('sees the bottle right after the label in step 2, before "Licences"', async ({ page }) => {
    await openShop(page);
    await openPopup(page);
    await toStep(page, 'design');
    await expect(async () => {
      const [label, preview, licences] = await boxes(
        popup(page).getByTestId('label-canvas'),
        popup(page).getByTestId('bottle-preview'),
        popup(page).getByRole('button', { name: de('editor:licences'), exact: true }),
      );
      if (!label || !preview || !licences) throw new Error('not visible');
      expect(preview.y).toBeGreaterThan(label.y + label.height);
      expect(preview.y + preview.height).toBeLessThanOrEqual(licences.y);
    }).toPass({ timeout: LAYOUT_SETTLE_MS });
  });

  test('sees the bottle first in step 3, then the paper and saving', async ({ page }) => {
    await openShop(page);
    await openPopup(page);
    await toStep(page, 'finish');
    await expect(async () => {
      const [preview, paper] = await boxes(
        popup(page).getByTestId('bottle-preview'),
        popup(page).getByRole('group', { name: de('export:paper.title') }),
      );
      if (!preview || !paper) throw new Error('not visible');
      expect(preview.y + preview.height).toBeLessThanOrEqual(paper.y);
    }).toPass({ timeout: LAYOUT_SETTLE_MS });
  });

  test('in step 3 sees the bottle and the paper choice together, above the step buttons', async ({
    page,
  }) => {
    await openShop(page);
    await openPopup(page);
    await toStep(page, 'finish');
    // The paper's hint says the bottle shows the difference: both on the first screen.
    await expect(async () => {
      const [bar, bottle, glossy] = await boxes(
        popup(page).locator('.steps-actions'),
        popup(page).locator('.bottle-preview-stage'),
        popup(page).getByRole('radio', { name: de('export:paper.glossy') }),
      );
      if (!bar || !bottle || !glossy) throw new Error('not visible');
      expect(bottle.y).toBeGreaterThanOrEqual(0);
      expect(glossy.y + glossy.height).toBeLessThanOrEqual(bar.y);
    }).toPass({ timeout: LAYOUT_SETTLE_MS });
  });

  /** The part of the element that can be seen: its box, cut by what it scrolls in. */
  const visibleBox = (target: Locator) =>
    target.evaluate((element) => {
      let { left, top, right, bottom } = element.getBoundingClientRect();
      for (
        let node: Node | null = element.parentNode;
        node;
        node = node instanceof ShadowRoot ? node.host : node.parentNode
      ) {
        if (!(node instanceof Element) || getComputedStyle(node).overflow === 'visible') continue;
        const box = node.getBoundingClientRect();
        left = Math.max(left, box.left);
        top = Math.max(top, box.top);
        right = Math.min(right, box.right);
        bottom = Math.min(bottom, box.bottom);
      }
      return { x: left, y: top, width: right - left, height: bottom - top };
    });
  /** Boxes of the step (it scrolls), the tools below it and the step buttons (2026-12-16). */
  async function popupParts(page: Page, tools: Locator) {
    const step = await popup(page).locator('.steps-body').boundingBox();
    const dock = await visibleBox(tools);
    const buttons = await popup(page).locator('.steps-actions').boundingBox();
    if (!step || !buttons) throw new Error('not visible');
    return { step, dock, buttons };
  }
  /** Whether the tools lie between the step and its buttons: below the label, never over it. */
  async function expectBelowStep(page: Page, tools: Locator) {
    const { step, dock, buttons } = await popupParts(page, tools);
    expect(dock.y).toBeGreaterThanOrEqual(step.y + step.height - 1);
    expect(dock.y + dock.height).toBeLessThanOrEqual(buttons.y + 1);
  }
  /** Whether nothing lies over the element's middle (and nothing cuts it off). */
  async function expectUncovered(target: Locator) {
    expect(
      await target.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const root = element.getRootNode() as Document | ShadowRoot;
        const hit = root.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return hit !== null && element.contains(hit);
      }),
    ).toBe(true);
  }
  /** Opens the popup and picks the Classic template, which goes on to step 2 (the editor). */
  async function editClassic(page: Page) {
    await openShop(page);
    await openPopup(page);
    await popup(page)
      .getByRole('group', { name: de('templates:templates') })
      .getByRole('button', { name: de('templates:templateNames.classic') })
      .click();
    await expect(stepButton(page, 'design')).toHaveAttribute('aria-current', 'step');
  }
  /** Selects a text through the layers, as a screen reader user would. */
  async function selectText(page: Page, name: string) {
    await openLayers(page);
    await popup(page)
      .getByRole('list', { name: de('editor:layers') })
      .getByRole('button', { name })
      .click();
  }

  test('edits a text with its toolbar in one row below the step, never over the label', async ({
    page,
  }) => {
    await editClassic(page);
    await selectText(page, 'Spätburgunder');
    const toolbar = popup(page).getByRole('toolbar', { name: de('editor:textToolbar.label') });
    await expect(toolbar).toBeVisible();
    // Between the step and its buttons, also while the step scrolls.
    await expectBelowStep(page, toolbar);
    for (const to of ['middle', 'end'] as const) {
      await scrollPopup(page, to);
      await expectBelowStep(page, toolbar);
    }
    // One row, so the label keeps its room; the row scrolls sideways to its last tool.
    expect((await toolbar.boundingBox())?.height).toBeLessThanOrEqual(60);
    const size = toolbar.getByRole('spinbutton', { name: de('editor:fields.fontSize') });
    const before = Number(await size.inputValue());
    await toolbar.getByRole('button', { name: de('editor:textToolbar.larger') }).click();
    await expect(size).toHaveValue(String(before + 1));
    await toolbar.getByRole('button', { name: de('editor:delete') }).click();
    await expect(
      popup(page)
        .getByRole('list', { name: de('editor:layers') })
        .getByRole('button', { name: 'Spätburgunder' }),
    ).toHaveCount(0);
  });

  test("opens the toolbar's small pop-ups above it, whole and on the screen", async ({ page }) => {
    await editClassic(page);
    await selectText(page, 'Spätburgunder');
    const toolbar = popup(page).getByRole('toolbar', { name: de('editor:textToolbar.label') });
    await toolbar.getByRole('button', { name: de('editor:textToolbar.spacing') }).click();
    const spacing = popup(page).getByRole('group', { name: de('editor:textToolbar.spacing') });
    await expect(spacing).toBeVisible();
    const bar = await toolbar.boundingBox();
    const box = await spacing.boundingBox();
    if (!bar || !box) throw new Error('not visible');
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    await expectUncovered(spacing);
  });

  test('opens Graphics as a sheet below the step and sees the added graphic on the label', async ({
    page,
  }) => {
    await editClassic(page);
    await openGraphics(popup(page));
    const sheet = popup(page).getByRole('region', { name: de('editor:graphics.title') });
    await expect(sheet).toBeVisible();
    await expectBelowStep(page, sheet);
    // At most about half the screen: the label stays in view above it.
    expect((await visibleBox(sheet)).height).toBeLessThanOrEqual(844 * 0.45);
    await sheet.getByLabel(de('editor:graphics.category'), { exact: true }).selectOption('nature');
    await sheet.getByRole('button', { name: de('graphics:names.grapes'), exact: true }).click();
    // A graphic goes into the middle of the label: with its toolbar below the step, that middle
    // is still in view.
    const toolbar = popup(page).getByRole('toolbar', { name: de('editor:objectToolbar.graphic') });
    await expect(toolbar).toBeVisible();
    await expectBelowStep(page, toolbar);
    const { step } = await popupParts(page, toolbar);
    const label = await popup(page).getByTestId('label-canvas').boundingBox();
    if (!label) throw new Error('not visible');
    const middle = label.y + label.height / 2;
    expect(middle).toBeGreaterThan(step.y);
    expect(middle).toBeLessThan(step.y + step.height);
  });

  test.describe('on a small phone (iPhone SE)', () => {
    test.use({ viewport: { width: 375, height: 667 } });

    test('sees a graphic added from the sheet: the step scrolls to the middle of the label', async ({
      page,
    }) => {
      await editClassic(page);
      await openGraphics(popup(page));
      const sheet = popup(page).getByRole('region', { name: de('editor:graphics.title') });
      await sheet
        .getByLabel(de('editor:graphics.category'), { exact: true })
        .selectOption('nature');
      // Is the label's middle, where an added graphic goes, in the visible part of the step?
      const middleInView = async () => {
        const step = await popup(page).locator('.steps-body').boundingBox();
        const tools = await visibleBox(popup(page).locator('.editor-dock'));
        const label = await popup(page).getByTestId('label-canvas').boundingBox();
        if (!step || !label) return null;
        const middle = label.y + label.height / 2;
        return middle > step.y && middle < Math.min(step.y + step.height, tools.y);
      };
      // Here the sheet hides it (found on 2026-12-17: also on taller phones once a category
      // has two rows of graphics).
      expect(await middleInView()).toBe(false);
      await sheet.getByRole('button', { name: de('graphics:names.grapes'), exact: true }).click();
      await expect(
        popup(page).getByRole('toolbar', { name: de('editor:objectToolbar.graphic') }),
      ).toBeVisible();
      // The new graphic is in view, and the sheet stays open for the next one.
      await expect.poll(middleInView).toBe(true);
      await expect(sheet).toBeVisible();
    });
  });

  test('opens Position and Photo as a sheet below the step, Position above the toolbar', async ({
    page,
  }) => {
    await editClassic(page);
    await selectText(page, 'Spätburgunder');
    await openProperties(popup(page));
    const position = popup(page).getByRole('region', { name: de('editor:properties') });
    await expect(position).toBeVisible();
    await expectBelowStep(page, position);
    const toolbar = popup(page).getByRole('toolbar', { name: de('editor:textToolbar.label') });
    const sheet = await visibleBox(position);
    const bar = await toolbar.boundingBox();
    if (!bar) throw new Error('not visible');
    expect(sheet.y + sheet.height).toBeLessThanOrEqual(bar.y + 1);
    await expectUncovered(toolbar.getByRole('button', { name: 'Position', exact: true }));
    await popup(page)
      .locator('.editor-toolbar')
      .getByRole('button', { name: de('editor:photo.title'), exact: true })
      .click();
    const photo = popup(page).getByRole('region', { name: de('editor:photo.title') });
    await expect(photo).toBeVisible();
    await expectBelowStep(page, photo);
  });

  test('sees the label higher up: the step heading is there only for screen readers', async ({
    page,
  }) => {
    await editClassic(page);
    const heading = popup(page).getByRole('heading', { name: de('export:steps.designTitle') });
    await expect(heading).toBeAttached();
    expect((await heading.boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);
    // Before, the label began about 300 px down the screen.
    const label = await popup(page).getByTestId('label-canvas').boundingBox();
    expect(label?.y).toBeLessThanOrEqual(240);
  });

  test('has no accessibility problems while editing with the tools below the step', async ({
    page,
  }) => {
    await editClassic(page);
    await selectText(page, 'Spätburgunder');
    await openGraphics(popup(page));
    // (Its code loads when the editor opens: the block is shown once it is there.)
    await expect(
      popup(page).getByRole('region', { name: de('editor:graphics.title') }),
    ).toBeVisible();
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .include('#wine-label-designer')
      .analyze();
    expect(
      violations.map(
        (violation) =>
          `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(' | ')}`,
      ),
    ).toEqual([]);
  });

  test('is told to tap a graphic: dragging from the gallery needs a mouse', async ({ page }) => {
    await openShop(page);
    await openPopup(page);
    await toStep(page, 'design');
    await openGraphics(popup(page));
    const block = popup(page).getByRole('region', { name: de('editor:graphics.title') });
    await expect(block.getByText(de('editor:graphics.hintTouch'))).toBeVisible();
    await expect(block.getByText(de('editor:graphics.hint'))).toHaveCount(0);
  });
});

// The full cover (docs/specs/full-cover-label.md, step 6): the third value of the label option.
test.describe('the full cover in the popup', () => {
  const attributes = {
    'data-bottle': 'schlegel-750',
    'data-full-cover-width': '247',
    'data-full-cover-height': '110',
    'data-full-cover-panel-width': '127',
    'data-label-language': 'de',
  };
  const coverTemplate = {
    id: 'green-cover',
    name: 'Grünes Rundum',
    design: {
      ...classicTemplate,
      labelKind: 'fullCover',
      fullCover: { panelColor: '#1e3a2b' },
    },
  };
  const themeAdd = (page: Page) => page.locator('#product-form-main button');
  const panel = (page: Page) => popup(page).getByTestId('full-cover-panel');

  function cartBodies(page: Page) {
    const bodies: Buffer[] = [];
    page.on('request', (request) => {
      if (request.url() !== CART_ADD || request.method() !== 'POST') return;
      bodies.push(request.postDataBuffer() ?? Buffer.alloc(0));
    });
    return bodies;
  }
  const names = (body: Buffer) =>
    [...body.toString('latin1').matchAll(/; name="([^"]+)"/g)].map((match) => match[1] ?? '');

  async function openFullCover(page: Page, wineInfo: unknown = exampleWineInfo) {
    const requests = await openShop(page, {
      fullCover: { attributes, wineInfo },
      fullCoverVariant: true,
      beforeOpening: async (each) => {
        await each.addInitScript(
          (json) => {
            document.addEventListener('readystatechange', () => {
              const host = document.querySelector('[data-wine-label-designer]');
              if (document.readyState !== 'interactive' || !host) return;
              const script = document.createElement('script');
              script.type = 'application/json';
              script.dataset.fullCoverTemplates = '';
              script.textContent = json;
              host.append(script);
            });
          },
          JSON.stringify([coverTemplate]),
        );
      },
    });
    await radio(page, 'Full cover label').check();
    await expect(popup(page)).toBeVisible();
    return requests;
  }

  test('designs the front, shows the fixed panel beside it, and orders the whole label', async ({
    page,
  }) => {
    const bodies = cartBodies(page);
    const { requests } = await openFullCover(page);
    // Step 1: the empty full cover and the bottle's full-cover templates, not the labels'.
    const templates = popup(page).getByRole('group', { name: de('templates:templates') });
    await expect(templates.getByRole('button')).toHaveText([
      de('export:fullCover.emptyTemplate'),
      'Grünes Rundum',
    ]);
    await templates.getByRole('button', { name: 'Grünes Rundum' }).click();

    // Step 2: the panel, locked, at the canvas's scale; its colour is the template's.
    await expect(panel(page)).toBeVisible();
    await expect(panel(page)).toHaveAttribute('data-panel-color', '#1e3a2b');
    const canvas = popup(page).getByRole('application', { name: de('editor:canvasLabel') });
    const [panelBox, canvasBox] = [await panel(page).boundingBox(), await canvas.boundingBox()];
    // The panel (127 mm and 3 mm bleed) and the design area (120 mm and 6 mm bleed): one scale.
    expect((panelBox?.width ?? 0) / (canvasBox?.width ?? 1)).toBeCloseTo(130 / 126, 1);
    expect(Math.abs((panelBox?.height ?? 0) - (canvasBox?.height ?? 0))).toBeLessThan(2);
    expect((panelBox?.x ?? 0) + (panelBox?.width ?? 0)).toBeLessThanOrEqual(
      (canvasBox?.x ?? 0) + 1,
    );
    // A click on it opens "Back of the bottle": the panel colour, the only choice there.
    await panel(page).click();
    const backSection = popup(page).getByRole('region', { name: de('export:fullCover.back') });
    await expect(backSection).toBeFocused();
    await backSection.getByLabel(de('export:fullCover.anyColor')).fill('#7a2230');
    await expect(panel(page)).toHaveAttribute('data-panel-color', '#7a2230');
    await expect(page.getByTestId('bottle-preview')).toHaveAttribute('data-mode', /3d|flat/, {
      timeout: 20_000,
    });
    await typeOnLabelText(page);
    await page.screenshot({ path: test.info().outputPath('full-cover-editor.png') });

    await toStep(page, 'finish');
    await popup(page)
      .getByRole('button', { name: de('export:label.save') })
      .click();
    await expect(popup(page)).toBeHidden({ timeout: 30_000 });
    await expect(radio(page, 'Full cover label')).toBeChecked();
    await expect(page.locator('#product-form-main input[name="id"]')).toHaveValue('103');
    await expect(page.getByRole('button', { name: de('export:label.edit') })).toBeVisible();

    await themeAdd(page).click();
    await expect.poll(() => bodies.length).toBe(1);
    const body = bodies[0] ?? Buffer.alloc(0);
    expect(names(body)).toEqual([
      'id',
      'quantity',
      'properties[Label PDF]',
      'properties[Papier]',
      'properties[_Label design]',
      'properties[_Design ID]',
      'properties[_Label template]',
      'properties[_Label kind]',
    ]);
    const text = body.toString('latin1');
    expect(text).toMatch(/name="properties\[_Label kind\]"\r\n\r\nfullCover\r\n/);
    expect(text).toMatch(/name="properties\[_Label template\]"\r\n\r\ngreen-cover\r\n/);
    // The design file records the kind and the panel colour, never the panel's content.
    expect(text).toContain('"labelKind": "fullCover"');
    expect(text).toContain('"panelColor": "#7a2230"');
    expect(text).not.toContain('Moselweinstraße');
    // The PDF is the whole full cover with bleed: 253 x 116 mm on the Schlegel.
    const start = body.indexOf('%PDF-');
    const end = body.lastIndexOf('%%EOF') + 5;
    const pdf = await PDFDocument.load(body.subarray(start, end));
    const { width, height } = pdf.getPage(0).getSize();
    expect((width * 25.4) / 72).toBeCloseTo(253, 1);
    expect((height * 25.4) / 72).toBeCloseTo(116, 1);

    // Nothing else left the browser, and every request follows the usual rules.
    const all = await requests();
    expect(all.filter((request) => request.method !== 'GET')).toHaveLength(1);
    expect(
      privacyProblems(
        all.filter((request) => request.method === 'GET'),
        { sources: SOURCES, userData: [USER_TEXT] },
      ),
    ).toEqual([]);
  });

  test('a saved full cover never goes with the personalised label, nor a label with the full cover', async ({
    page,
  }) => {
    const bodies = cartBodies(page);
    await openFullCover(page);
    await popup(page)
      .getByRole('group', { name: de('templates:templates') })
      .getByRole('button', { name: 'Grünes Rundum' })
      .click();
    await expect(panel(page)).toBeVisible();
    await toStep(page, 'finish');
    await popup(page)
      .getByRole('button', { name: de('export:label.save') })
      .click();
    await expect(popup(page)).toBeHidden({ timeout: 30_000 });

    // The personalised label: the full cover is not its label, so the popup opens for one.
    await radio(page, 'Personalised label').check();
    await expect(popup(page)).toBeVisible();

    await expect(panel(page)).toBeHidden();
    // Closed without a label: back to the original label, which is sent without any.
    await page.keyboard.press('Escape');
    await expect(popup(page)).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(popup(page)).toBeHidden();
    await expect(radio(page, 'Original label')).toBeChecked();
    await expect(page.locator('#product-form-main input[name="id"]')).toHaveValue('101');
    await themeAdd(page).click();
    await expect.poll(() => bodies.length).toBe(1);
    expect(names(bodies[0] ?? Buffer.alloc(0))).toEqual(['id', 'quantity']);

    // The full cover again: its saved label is there, without the popup.
    await radio(page, 'Full cover label').check();
    await expect(page.locator('#product-form-main input[name="id"]')).toHaveValue('103');
    await expect(page.getByRole('button', { name: de('export:label.edit') })).toBeVisible();
    await expect(popup(page)).toBeHidden();
    await themeAdd(page).click();
    await expect.poll(() => bodies.length).toBe(2);
    expect(names(bodies[1] ?? Buffer.alloc(0))).toContain('properties[Label PDF]');
  });

  test("not offered when the wine's details do not fit the panel: the shopper is told, the console says why", async ({
    page,
  }) => {
    const warnings: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'warning') warnings.push(message.text());
    });
    const long = Array.from({ length: 60 }, (_, index) => `Zutat ${String(index)}`).join(', ');
    await openFullCover(page, { ...exampleWineInfo, ingredients: long });
    await expect(popup(page).getByRole('alert')).toHaveText(de('export:fullCover.notOffered'), {
      timeout: 20_000,
    });
    await expect(panel(page)).toHaveCount(0);
    expect(warnings.join('\n')).toContain('No full cover for this product: the text is');
    await page.keyboard.press('Escape');
    await expect(radio(page, 'Original label')).toBeChecked();
  });
});

/** Types the shopper's text into the first text of the label, as in `makeLabel`. */
async function typeOnLabelText(page: Page) {
  await openLayers(page);
  const layers = page.getByRole('list', { name: de('editor:layers') });
  await layers.getByRole('button', { name: 'Spätburgunder' }).click();
  await typeOnLabel(page, USER_TEXT);
}
