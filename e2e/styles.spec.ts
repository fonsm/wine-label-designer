// Photo styles (docs/specs/editor.md, "Photo styles"): a selected photo's "Style" button turns it
// into a painted picture with a model that runs in the browser. The test browser has no WebGPU:
// the tests let the styles run on the CPU (src/styles/testSwitch.ts), with small photos.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './fixtures';
import { createI18n, type Language } from '../src/i18n';
import type { Design } from '../src/model/schema';
import { STYLES_ON_CPU_FOR_TESTS } from '../src/styles/testSwitch';
import {
  IMAGE_INPUT,
  captureDownloads,
  chooseFile,
  download,
  openLayers,
  recordNetworkRequests,
} from './helpers';

/** Styles run on the CPU here: slower than on a graphics card, so allow for it. */
const STYLE_TIMEOUT = 30_000;

/** Runs the styles on the CPU, on every machine (CI has no WebGPU; a Mac's Chrome may have it). */
async function allowCpu(page: Page) {
  await page.addInitScript((flag) => {
    (window as unknown as Record<string, unknown>)[flag] = true;
  }, STYLES_ON_CPU_FOR_TESTS);
  await hideWebGpu(page);
}

async function hideWebGpu(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined });
  });
}

async function addPhoto(page: Page) {
  await chooseFile(page, IMAGE_INPUT, 'photo.png', 'image/png', {
    canvas: { type: 'image/png', width: 160, height: 120 },
  });
}

/**
 * Selects the photo (in the layers panel, as a click outside the label ends the selection) and
 * opens "Style". Returns the style choices.
 */
async function openStyles(page: Page, language: Language) {
  const { t } = createI18n(language);
  await openLayers(page);
  await page
    .getByRole('list', { name: t('editor:layers') })
    .getByRole('button')
    .first()
    .click();
  await page.getByRole('button', { name: t('editor:style.button'), exact: true }).click();
  return page.getByRole('radiogroup', { name: t('editor:style.choices') });
}

async function savedDesign(page: Page, language: Language): Promise<Design> {
  const { bytes } = await download(page, createI18n(language).t('design:save'));
  return JSON.parse(new TextDecoder().decode(bytes)) as Design;
}

function photoPicture(design: Design): string {
  const photo = design.elements.find((element) => element.type === 'image');
  if (photo?.type !== 'image') throw new Error('no photo on the label');
  const asset = design.assets[photo.assetId];
  if (!asset) throw new Error('the photo has no picture');
  return asset.dataUrl;
}

for (const language of ['en', 'de'] as const) {
  test(`${language}: a style, another style, Original and undo`, async ({ page }) => {
    const { t } = createI18n(language);
    await allowCpu(page);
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

    // Another style starts from the original; Original brings the photo back.
    await choice(t('editor:style.mosaic')).click();
    await expect(choice(t('editor:style.mosaic'))).toBeChecked({ timeout: STYLE_TIMEOUT });
    const mosaic = await savedDesign(page, language);
    choices = await openStyles(page, language);
    expect(photoPicture(mosaic)).not.toBe(photoPicture(udnie));
    await choice(t('editor:style.original')).click();
    await expect(choice(t('editor:style.original'))).toBeChecked();
    expect(photoPicture(await savedDesign(page, language))).toBe(photoPicture(before));

    // Each choice is one undo step.
    await page.getByRole('button', { name: t('editor:undo'), exact: true }).click();
    choices = await openStyles(page, language);
    await expect(choice(t('editor:style.mosaic'))).toBeChecked();
    expect(photoPicture(await savedDesign(page, language))).toBe(photoPicture(mosaic));
  });
}

test('with the keyboard: arrow keys move between the styles', async ({ page }) => {
  const { t } = createI18n('en');
  await allowCpu(page);
  await page.goto('/');
  await addPhoto(page);
  const styleButton = page.getByRole('button', { name: t('editor:style.button'), exact: true });
  await styleButton.focus();
  await page.keyboard.press('Enter');
  const choices = page.getByRole('radiogroup', { name: t('editor:style.choices') });
  await choices.getByRole('radio', { name: t('editor:style.original') }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(choices.getByRole('radio', { name: t('editor:style.mosaic') })).toBeChecked({
    timeout: STYLE_TIMEOUT,
  });
  await page.keyboard.press('Escape');
  await expect(choices).toBeHidden();
  await expect(styleButton).toBeFocused();
});

test('says while it works, and the editor stays usable', async ({ page }) => {
  const { t } = createI18n('en');
  await allowCpu(page);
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
  await page.getByRole('button', { name: t('editor:style.button'), exact: true }).click();
  await page.getByRole('radio', { name: t('editor:style.udnie'), exact: true }).click();
  const status = page.getByRole('status').filter({ hasText: t('editor:style.loading') });
  await expect(status).toBeVisible();
  // Usable meanwhile: another block opens.
  await page.getByRole('button', { name: t('editor:photo.title'), exact: true }).click();
  await expect(page.getByRole('heading', { name: t('editor:photo.title') })).toBeVisible();
  release();
});

test('a style file that does not match: the photo stays, with a message', async ({ page }) => {
  const { t } = createI18n('en');
  await allowCpu(page);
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
  expect(photoPicture(await savedDesign(page, 'en'))).toBe(photoPicture(before));
});

test('without WebGPU there is no "Style" button, and no style file is loaded', async ({ page }) => {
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
  await allowCpu(page);
  await page.goto('/');
  await addPhoto(page);
  await page.getByRole('button', { name: t('editor:style.button'), exact: true }).click();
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
