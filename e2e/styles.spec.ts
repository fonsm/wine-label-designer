// Photo styles (docs/specs/editor.md, "Photo styles"): a selected photo's "Style" button turns it
// into a painted picture with a model that runs in the browser. The test browser has no WebGPU:
// the tests let the styles run on the CPU (src/styles/testSwitch.ts), with small photos.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './fixtures';
import { createI18n, type Language } from '../src/i18n';
import type { Design } from '../src/model/schema';
import {
  IMAGE_INPUT,
  captureDownloads,
  chooseFile,
  download,
  hideWebGpu,
  openFilter,
  openLayers,
  recordNetworkRequests,
  runStylesOnCpu,
} from './helpers';

/** Styles run on the CPU here: slower than on a graphics card, so allow for it. */
const STYLE_TIMEOUT = 30_000;

async function addPhoto(page: Page) {
  await chooseFile(page, IMAGE_INPUT, 'photo.png', 'image/png', {
    canvas: { type: 'image/png', width: 160, height: 120 },
  });
}

/**
 * Selects the photo (in the layers panel, as a click outside the label ends the selection) and
 * opens "Filter", unless it is open. Returns the choices.
 */
async function openStyles(page: Page, language: Language) {
  const { t } = createI18n(language);
  await openLayers(page);
  await page
    .getByRole('list', { name: t('editor:layers') })
    .getByRole('button')
    .first()
    .click();
  await openFilter(page.getByRole('button', { name: t('editor:style.button'), exact: true }));
  return page.getByRole('radiogroup', { name: t('editor:style.choices') });
}

async function savedDesign(page: Page, language: Language): Promise<Design> {
  const { bytes } = await download(page, createI18n(language).t('design:save'));
  return JSON.parse(new TextDecoder().decode(bytes)) as Design;
}

function photoPicture(design: Design): string {
  const photo = design.elements.find((element) => element.type === 'image');
  if (photo?.type !== 'image' || photo.assetId === null) throw new Error('no photo on the label');
  const asset = design.assets[photo.assetId];
  if (!asset) throw new Error('the photo has no picture');
  return asset.dataUrl;
}

for (const language of ['en', 'de'] as const) {
  test(`${language}: a style, Original, the style again and undo`, async ({ page }) => {
    const { t } = createI18n(language);
    await runStylesOnCpu(page);
    await captureDownloads(page);
    await page.goto(language === 'de' ? '/?lang=de' : '/');
    if (language === 'de') await page.getByRole('button', { name: 'Deutsch (DE)' }).click();
    await addPhoto(page);
    const before = await savedDesign(page, language);

    let choices = await openStyles(page, language);
    const choice = (name: string) => choices.getByRole('radio', { name, exact: true });
    await expect(choice(t('editor:style.original'))).toBeChecked();
    await expect(page.getByText(t('editor:style.tip'))).toBeVisible();

    await choice(t('editor:style.udnie')).click();
    await expect(choice(t('editor:style.udnie'))).toBeChecked({ timeout: STYLE_TIMEOUT });
    await expect(page.locator('.style-spinner')).toHaveCount(0);
    const udnie = await savedDesign(page, language);
    choices = await openStyles(page, language);
    // The styled picture replaces the photo: one picture, in its place, at its size.
    expect(Object.keys(udnie.assets)).toHaveLength(1);
    expect(photoPicture(udnie)).not.toBe(photoPicture(before));
    expect(photoPicture(udnie)).toMatch(/^data:image\/jpeg;base64,/);
    const [beforePhoto, udniePhoto] = [before, udnie].map((design) =>
      design.elements.find((element) => element.type === 'image'),
    );
    expect({ ...udniePhoto, assetId: '' }).toEqual({ ...beforePhoto, assetId: '' });

    // Original brings the photo back; Udnie again is made from the original (the same picture).
    await choice(t('editor:style.original')).click();
    await expect(choice(t('editor:style.original'))).toBeChecked();
    expect(photoPicture(await savedDesign(page, language))).toBe(photoPicture(before));
    choices = await openStyles(page, language);
    await choice(t('editor:style.udnie')).click();
    await expect(choice(t('editor:style.udnie'))).toBeChecked({ timeout: STYLE_TIMEOUT });
    expect(photoPicture(await savedDesign(page, language))).toBe(photoPicture(udnie));

    // Each choice is one undo step.
    await page.getByRole('button', { name: t('editor:undo'), exact: true }).click();
    choices = await openStyles(page, language);
    await expect(choice(t('editor:style.original'))).toBeChecked();
    expect(photoPicture(await savedDesign(page, language))).toBe(photoPicture(before));
  });
}

for (const style of ['sketch', 'ink'] as const) {
  test(`${style}: black lines on a transparent background, at the photo's size`, async ({
    page,
  }) => {
    const { t } = createI18n('en');
    await runStylesOnCpu(page);
    await captureDownloads(page);
    await page.goto('/');
    await chooseFile(page, IMAGE_INPUT, 'photo.png', 'image/png', {
      canvas: { type: 'image/png', width: 161, height: 121, pattern: 'halves' },
    });
    const choices = await openStyles(page, 'en');
    const choice = choices.getByRole('radio', { name: t(`editor:style.${style}`), exact: true });
    await choice.click();
    await expect(choice).toBeChecked({ timeout: STYLE_TIMEOUT });
    const picture = photoPicture(await savedDesign(page, 'en'));
    expect(picture).toMatch(/^data:image\/png;base64,/);
    const measured = await page.evaluate(async (dataUrl) => {
      const bitmap = await createImageBitmap(await (await fetch(dataUrl)).blob());
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no 2d context');
      ctx.drawImage(bitmap, 0, 0);
      const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
      let coloured = 0;
      let clear = 0;
      // Ink per column, the edges left out.
      const columns = new Array<number>(bitmap.width).fill(0);
      for (let i = 0; i < data.length; i += 4) {
        const alpha = data[i + 3] ?? 0;
        if (alpha === 0) clear++;
        else if ((data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0) > 0) coloured++;
        const x = (i / 4) % bitmap.width;
        if (x >= 12 && x < bitmap.width - 12) columns[x] = (columns[x] ?? 0) + alpha;
      }
      return {
        width: bitmap.width,
        height: bitmap.height,
        coloured,
        clear: clear / (data.length / 4),
        strongest: columns.indexOf(Math.max(...columns)),
      };
    }, picture);
    expect([measured.width, measured.height]).toEqual([161, 121]);
    expect(measured.coloured).toBe(0);
    expect(measured.clear).toBeGreaterThan(0.5);
    // The line runs along the edge between the photo's dark and light halves (column 81).
    expect(Math.abs(measured.strongest - 81)).toBeLessThanOrEqual(6);
  });
}

test('a photo whose sides are not a multiple of 4 keeps its picture (not sheared)', async ({
  page,
}) => {
  // The model halves the picture twice and doubles it again, so it returns sides rounded up to a
  // multiple of 4 (161 × 121 → 164 × 124). Read at the photo's own width, every row started a few
  // pixels later: the picture came out in diagonal streaks (the development store, 2026-12-17).
  const { t } = createI18n('en');
  await runStylesOnCpu(page);
  await captureDownloads(page);
  await page.goto('/');
  await chooseFile(page, IMAGE_INPUT, 'photo.png', 'image/png', {
    canvas: { type: 'image/png', width: 161, height: 121, pattern: 'halves' },
  });
  const choices = await openStyles(page, 'en');
  await choices.getByRole('radio', { name: t('editor:style.udnie'), exact: true }).click();
  await expect(choices.getByRole('radio', { name: t('editor:style.udnie') })).toBeChecked({
    timeout: STYLE_TIMEOUT,
  });
  const picture = photoPicture(await savedDesign(page, 'en'));
  const measured = await page.evaluate(async (dataUrl) => {
    const bitmap = await createImageBitmap(await (await fetch(dataUrl)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no 2d context');
    ctx.drawImage(bitmap, 0, 0);
    const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    // The photo does not change from top to bottom, so neither should its styled picture: the
    // mean change between a pixel and the one below it (0..255), the edge rows left out.
    let sum = 0;
    let count = 0;
    for (let y = 4; y < bitmap.height - 5; y++) {
      for (let x = 0; x < bitmap.width; x++) {
        for (let c = 0; c < 3; c++) {
          const i = (y * bitmap.width + x) * 4 + c;
          sum += Math.abs((data[i] ?? 0) - (data[i + bitmap.width * 4] ?? 0));
          count++;
        }
      }
    }
    return { width: bitmap.width, height: bitmap.height, downwards: sum / count };
  }, picture);
  expect({ width: measured.width, height: measured.height }).toEqual({ width: 161, height: 121 });
  // Straight down, as in the photo; sheared rows give diagonal streaks.
  expect(measured.downwards).toBeLessThan(3);
});

test('"Filter" shows by itself for a photo, without loading a filter, and stays closed once closed', async ({
  page,
}) => {
  const { t } = createI18n('en');
  await runStylesOnCpu(page);
  const requests = recordNetworkRequests(page);
  await page.goto('/');
  await addPhoto(page);
  // Above the "Photo" block, which says how the upload went.
  const filter = page.getByRole('region', { name: t('editor:style.title'), exact: true });
  await expect(filter).toBeVisible();
  const photoBlock = page.getByRole('region', { name: t('editor:photo.title'), exact: true });
  await expect(photoBlock).toBeVisible();
  const [above, below] = [await filter.boundingBox(), await photoBlock.boundingBox()];
  expect((above?.y ?? 0) + (above?.height ?? 0)).toBeLessThanOrEqual(below?.y ?? 0);
  await photoBlock.getByRole('button', { name: t('editor:photo.close') }).click();
  await expect(photoBlock).toHaveCount(0);
  await expect(filter).toBeVisible();
  expect(requests.filter((url) => url.includes('wine-label-style-'))).toEqual([]);

  // Each tile shows its filter's own picture, without a request for it.
  const pictures = filter.locator('.style-choice img');
  await expect(pictures).toHaveCount(4);
  const sources = await pictures.evaluateAll((images) =>
    images.map((image) =>
      image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0
        ? image.src
        : '',
    ),
  );
  expect(new Set(sources).size).toBe(4);
  expect(sources.every((source) => source.startsWith('data:image/webp'))).toBe(true);

  // Not selected: closed. Selected again: there again, and the focus stays where it was.
  const photo = page
    .getByRole('list', { name: t('editor:layers') })
    .getByRole('button')
    .first();
  await openLayers(page);
  await page.getByTestId('bottle-preview').click();
  await expect(filter).toHaveCount(0);
  await photo.click();
  await expect(filter).toBeVisible();
  await expect(photo).toBeFocused();

  // Closed by the user: it stays closed for this photo, until its button opens it.
  await filter.getByRole('button', { name: t('editor:style.close') }).click();
  await page.getByTestId('bottle-preview').click();
  await photo.click();
  const button = page.getByRole('button', { name: t('editor:style.button'), exact: true });
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(filter).toHaveCount(0);
  await button.click();
  await expect(filter).toBeVisible();

  // Another photo has it again.
  await page.getByRole('button', { name: t('editor:photo.title'), exact: true }).click();
  await addPhoto(page);
  await expect(filter).toBeVisible();
});

test('on a phone, "Filter" is above the "Photo" block, not over it', async ({ page }) => {
  const { t } = createI18n('en');
  await page.setViewportSize({ width: 390, height: 844 });
  await runStylesOnCpu(page);
  await page.goto('/');
  await addPhoto(page);
  const filter = page.getByRole('region', { name: t('editor:style.title'), exact: true });
  const photoBlock = page.getByRole('region', { name: t('editor:photo.title'), exact: true });
  await expect(filter.locator('.style-choice')).toHaveCount(4);
  await expect(photoBlock).toBeVisible();
  const [above, below] = [await filter.boundingBox(), await photoBlock.boundingBox()];
  expect((above?.y ?? 0) + (above?.height ?? 0)).toBeLessThanOrEqual(below?.y ?? 0);
});

test('"Filter" does not take the place of another block that is open', async ({ page }) => {
  const { t } = createI18n('en');
  await runStylesOnCpu(page);
  await page.goto('/');
  await addPhoto(page);
  await page.getByRole('button', { name: t('editor:graphics.title'), exact: true }).click();
  await page.getByTestId('bottle-preview').click();
  await openLayers(page);
  await page
    .getByRole('list', { name: t('editor:layers') })
    .getByRole('button')
    .first()
    .click();
  await expect(
    page.getByRole('button', { name: t('editor:style.button'), exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: t('editor:graphics.title') })).toBeVisible();
  await expect(page.getByRole('region', { name: t('editor:style.title') })).toHaveCount(0);
});

test('"Filter" shows for a photo selected while a text\'s "Effects" are open', async ({ page }) => {
  const { t } = createI18n('en');
  await runStylesOnCpu(page);
  await page.goto('/');
  await addPhoto(page);
  await page.getByRole('button', { name: t('editor:addText') }).click();
  await page.getByRole('button', { name: t('editor:effects.title'), exact: true }).click();
  const effects = page.getByRole('region', { name: t('editor:effects.title'), exact: true });
  await expect(effects).toBeVisible();
  await openLayers(page);
  const layers = page.getByRole('list', { name: t('editor:layers') });
  // The text is on top, the photo below it.
  await layers.getByRole('listitem').nth(1).getByRole('button').first().click();
  await expect(effects).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: t('editor:style.title'), exact: true }),
  ).toBeVisible();
});

test('on a phone, a filter makes a smaller picture (768 px), so it takes less time', async ({
  browser,
}) => {
  const { t } = createI18n('en');
  const context = await browser.newContext({
    viewport: { width: 412, height: 780 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await runStylesOnCpu(page);
  await captureDownloads(page);
  await page.goto('/');
  await chooseFile(page, IMAGE_INPUT, 'photo.jpg', 'image/jpeg', {
    // Wide and low: the limit is on the long side, and the test's CPU has less to do.
    canvas: { type: 'image/jpeg', width: 1600, height: 320 },
  });
  const udnie = page.getByRole('radio', { name: t('editor:style.udnie'), exact: true });
  await udnie.click();
  await expect(udnie).toBeChecked({ timeout: STYLE_TIMEOUT });
  const picture = photoPicture(await savedDesign(page, 'en'));
  const size = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }, picture);
  expect(size).toEqual([768, 154]);
  await context.close();
});

test('with the keyboard: arrow keys move between the styles', async ({ page }) => {
  const { t } = createI18n('en');
  await runStylesOnCpu(page);
  await page.goto('/');
  await addPhoto(page);
  const styleButton = page.getByRole('button', { name: t('editor:style.button'), exact: true });
  // It opened by itself: the button closes it and opens it again.
  await expect(styleButton).toHaveAttribute('aria-expanded', 'true');
  await styleButton.focus();
  await page.keyboard.press('Enter');
  await expect(styleButton).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Enter');
  const choices = page.getByRole('radiogroup', { name: t('editor:style.choices') });
  await choices.getByRole('radio', { name: t('editor:style.original') }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(choices.getByRole('radio', { name: t('editor:style.udnie') })).toBeChecked({
    timeout: STYLE_TIMEOUT,
  });
  await page.keyboard.press('Escape');
  await expect(choices).toBeHidden();
  await expect(styleButton).toBeFocused();
});

test('says while it works, and the editor stays usable', async ({ page }) => {
  const { t } = createI18n('en');
  await runStylesOnCpu(page);
  // The model arrives late: the status shows (after 300 ms) until the picture is there.
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/wine-label-style-udnie-1*', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/');
  await addPhoto(page);
  await openFilter(page.getByRole('button', { name: t('editor:style.button'), exact: true }));
  await page.getByRole('radio', { name: t('editor:style.udnie'), exact: true }).click();
  const status = page.getByRole('status').filter({ hasText: t('editor:style.loading') });
  await expect(status).toBeVisible();
  // The loading symbol is on the chosen tile only, which is marked already.
  const tile = (name: string) => page.locator('.style-choice').filter({ hasText: name });
  await expect(page.locator('.style-spinner')).toHaveCount(1);
  await expect(tile(t('editor:style.udnie')).locator('.style-spinner')).toBeVisible();
  await expect(tile(t('editor:style.udnie'))).toHaveAttribute('data-chosen', '');
  await expect(tile(t('editor:style.original'))).not.toHaveAttribute('data-chosen');
  // "Original" stops it, though the photo still shows the original.
  await page.getByRole('radio', { name: t('editor:style.original'), exact: true }).click();
  await expect(page.locator('.style-spinner')).toHaveCount(0);
  await expect(tile(t('editor:style.original'))).toHaveAttribute('data-chosen', '');
  await page.getByRole('radio', { name: t('editor:style.udnie'), exact: true }).click();
  await expect(page.locator('.style-spinner')).toHaveCount(1);
  // Usable meanwhile: another block opens.
  await page.getByRole('button', { name: t('editor:graphics.title'), exact: true }).click();
  await expect(page.getByRole('heading', { name: t('editor:graphics.title') })).toBeVisible();
  release();
});

test('a style file that does not match: the photo stays, with a message', async ({ page }) => {
  const { t } = createI18n('en');
  await runStylesOnCpu(page);
  await captureDownloads(page);
  await page.route('**/wine-label-style-udnie-1*', (route) =>
    route.fulfill({ status: 200, body: 'not the model', contentType: 'application/octet-stream' }),
  );
  await page.goto('/');
  await addPhoto(page);
  const before = await savedDesign(page, 'en');
  const choices = await openStyles(page, 'en');
  await choices.getByRole('radio', { name: t('editor:style.udnie'), exact: true }).click();
  await expect(page.getByText(t('editor:style.unavailable'))).toBeVisible({
    timeout: STYLE_TIMEOUT,
  });
  await expect(page.getByRole('radio', { name: t('editor:style.original') })).toBeChecked();
  await expect(page.locator('.style-spinner')).toHaveCount(0);
  expect(photoPicture(await savedDesign(page, 'en'))).toBe(photoPicture(before));
});

test('without WebGPU there is no "Filter" button, and no style file is loaded', async ({
  page,
}) => {
  const { t } = createI18n('en');
  await hideWebGpu(page);
  const requests = recordNetworkRequests(page);
  await page.goto('/');
  await addPhoto(page);
  await expect(page.getByRole('button', { name: t('editor:useAsBackground') })).toBeVisible();
  await expect(
    page.getByRole('button', { name: t('editor:style.button'), exact: true }),
  ).toHaveCount(0);
  expect(requests.filter((url) => url.includes('wine-label-style-'))).toEqual([]);
});

test('on a small phone, with no accessibility problems', async ({ page }) => {
  const { t } = createI18n('en');
  await page.setViewportSize({ width: 320, height: 568 });
  await runStylesOnCpu(page);
  await page.goto('/');
  await addPhoto(page);
  await openFilter(page.getByRole('button', { name: t('editor:style.button'), exact: true }));
  const udnie = page.getByRole('radio', { name: t('editor:style.udnie'), exact: true });
  await udnie.click();
  await expect(udnie).toBeChecked({ timeout: STYLE_TIMEOUT });
  const results = await new AxeBuilder({ page })
    .include('.style-block')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
  const box = await page.locator('.style-block').boundingBox();
  expect(box?.width ?? 0).toBeLessThanOrEqual(320);
});
