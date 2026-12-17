// The graphics library in the editor: the gallery, drag and drop, colour, background, PDF.
import { expect, test, type Page } from './fixtures';
import { LABEL_PDF_FILE_NAME } from '../src/export/ExportPanel';
import { inspectPdf } from '../src/export/testing/inspectPdf';
import { createI18n } from '../src/i18n';
import { BLEED_MM } from '../src/print/geometry';
import {
  IMAGE_INPUT,
  captureDownloads,
  chooseFile,
  download,
  openLayers,
  recordNetworkRequests,
  sameBytes,
  screenshotBytes,
  openGraphics,
  openProperties,
} from './helpers';

const { t } = createI18n('en');

const gallery = (page: Page) => page.getByRole('region', { name: t('editor:graphics.title') });
const category = (page: Page) =>
  gallery(page).getByLabel(t('editor:graphics.category'), { exact: true });
const graphic = (page: Page, id: string) =>
  gallery(page).getByRole('button', { name: t(`graphics:names.${id}`), exact: true });
const layers = (page: Page) => page.getByRole('list', { name: t('editor:layers') });
const field = (page: Page, key: string) =>
  page.getByLabel(t(`editor:fields.${key}`), { exact: true });
const canvas = (page: Page) => page.getByTestId('label-canvas');

test.beforeEach(async ({ page }) => {
  await captureDownloads(page);
  await page.goto('/');
  await openLayers(page);
  await openGraphics(page);
});

test('choose a graphic: it lands in the middle, takes a colour, can become the background', async ({
  page,
}) => {
  const requests = recordNetworkRequests(page);
  const empty = await screenshotBytes(canvas(page));
  await category(page).selectOption('nature');
  await graphic(page, 'grapes').click();
  const layer = layers(page).getByRole('button', { name: t('graphics:names.grapes') });
  await expect(layer).toHaveAttribute('aria-pressed', 'true');
  await openProperties(page);
  // 40 % of the 90 mm label, in the middle.
  await expect(field(page, 'width')).toHaveValue('36');
  await expect(field(page, 'x')).toHaveValue('27');
  await expect.poll(async () => sameBytes(await screenshotBytes(canvas(page)), empty)).toBe(false);

  const before = await screenshotBytes(canvas(page));
  await field(page, 'color').fill('#2f5d3a');
  await expect.poll(async () => sameBytes(await screenshotBytes(canvas(page)), before)).toBe(false);

  await page.getByRole('button', { name: t('editor:useAsBackground') }).click();
  await expect(field(page, 'x')).toHaveValue(String(-BLEED_MM));
  await expect(field(page, 'width')).toHaveValue(String(90 + 2 * BLEED_MM));
  await page.getByRole('button', { name: t('editor:undo') }).click();
  await expect(field(page, 'x')).toHaveValue('27');

  // Only the app's own files: the graphic is one of them.
  const origin = new URL(page.url()).origin;
  expect(requests.filter((url) => new URL(url).origin !== origin)).toEqual([]);
});

test("the icon pack: each occasion has its icons, in the occasion's colour", async ({ page }) => {
  for (const occasion of ['wine', 'love', 'birthday', 'christmas', 'newyear', 'easter']) {
    await category(page).selectOption(occasion);
    await expect(
      gallery(page).getByRole('list', { name: t(`graphics:categories.${occasion}`) }),
    ).toBeVisible();
  }
  await category(page).selectOption('christmas');
  await graphic(page, 'game-icons-santa-hat').click();
  const layer = layers(page).getByRole('button', {
    name: t('graphics:names.game-icons-santa-hat'),
  });
  await expect(layer).toHaveAttribute('aria-pressed', 'true');
  await openProperties(page);
  await expect(field(page, 'color')).toHaveValue('#2f5d3a');
});

test('a small graphic fills its box in the gallery, like a large one', async ({ page }) => {
  await category(page).selectOption('love');
  // A 24-pixel line icon and a 512-pixel silhouette.
  for (const id of ['tabler-heart', 'game-icons-hearts']) {
    const button = graphic(page, id);
    await expect(button.locator('img')).toBeVisible();
    const box = await button.boundingBox();
    const picture = await button.locator('img').boundingBox();
    expect(picture?.width ?? 0, id).toBeGreaterThan((box?.width ?? 0) * 0.7);
  }
});

test('drag a graphic onto the label: it lands where it is dropped', async ({ page }) => {
  // Gallery and label both in view: Playwright would otherwise scroll between pressing and
  // moving, and start the drag from whatever is then under the mouse.
  await page.setViewportSize({ width: 1280, height: 1400 });
  await category(page).selectOption('emblems');
  const box = await canvas(page).boundingBox();
  if (!box) throw new Error('canvas not visible');
  const pxPerMm = box.width / (90 + 2 * BLEED_MM);
  await graphic(page, 'seal-ring').dragTo(canvas(page), {
    targetPosition: { x: (BLEED_MM + 25) * pxPerMm, y: (BLEED_MM + 30) * pxPerMm },
  });
  await expect(
    layers(page).getByRole('button', { name: t('graphics:names.seal-ring') }),
  ).toBeVisible();
  await openProperties(page);
  // 36 mm wide and high, centred on the drop point (25, 30).
  await expect.poll(async () => Number(await field(page, 'x').inputValue())).toBeCloseTo(7, 0);
  expect(Number(await field(page, 'y').inputValue())).toBeCloseTo(12, 0);
});

test('a multi-colour graphic keeps its own colours', async ({ page }) => {
  await category(page).selectOption('nature');
  await graphic(page, 'twemoji-monkey').click();
  await expect(
    layers(page).getByRole('button', { name: t('graphics:names.twemoji-monkey') }),
  ).toBeVisible();
  await expect(field(page, 'color')).toHaveCount(0);
});

test('a frame fits the label, and graphics are in the PDF as sharp pictures', async ({ page }) => {
  await graphic(page, 'frame-classic').click();
  await openProperties(page);
  await expect(field(page, 'x')).toHaveValue('3');
  await expect(field(page, 'width')).toHaveValue('84');
  await page.getByRole('radio', { name: t('export:layout.shop') }).check();
  const { name, bytes } = await download(page, t('export:download'));
  expect(name).toBe(LABEL_PDF_FILE_NAME);
  const [pdfPage] = await inspectPdf(bytes);
  expect(pdfPage?.images).toHaveLength(1);
  expect(pdfPage?.images[0]?.widthMm).toBeCloseTo(84, 1);
});

test.describe('the toolbar over the label for graphics and photos', () => {
  const toolbar = (page: Page, kind: 'graphic' | 'photo') =>
    page.getByRole('toolbar', { name: t(`editor:objectToolbar.${kind}`) });
  const properties = (page: Page) => page.getByRole('region', { name: t('editor:properties') });
  const tool = (page: Page, kind: 'graphic' | 'photo', key: string) =>
    toolbar(page, kind).getByRole('button', {
      name: t(`editor:objectToolbar.${key}`),
      exact: true,
    });

  test('a graphic: colour, transparency and background are in the toolbar', async ({ page }) => {
    await category(page).selectOption('nature');
    await graphic(page, 'grapes').click();
    await expect(toolbar(page, 'graphic')).toBeVisible();
    await expect(page.getByRole('toolbar', { name: t('editor:textToolbar.label') })).toBeHidden();
    await expect(toolbar(page, 'graphic').getByLabel(t('editor:fields.color'))).toBeVisible();
    await expect(
      toolbar(page, 'graphic').getByRole('button', { name: t('editor:useAsBackground') }),
    ).toBeVisible();
    // The properties keep the place only.
    await expect(properties(page).getByLabel(t('editor:fields.color'))).toHaveCount(0);
    await expect(
      properties(page).getByRole('button', { name: t('editor:useAsBackground') }),
    ).toHaveCount(0);
    // Its place is behind "Position", as for texts.
    await expect(properties(page)).toHaveCount(0);
    await toolbar(page, 'graphic')
      .getByRole('button', { name: t('editor:position'), exact: true })
      .click();
    await expect(properties(page).getByLabel(t('editor:fields.x'), { exact: true })).toBeVisible();

    // Transparency, in a pop-up.
    const before = await screenshotBytes(canvas(page));
    await tool(page, 'graphic', 'opacity').click();
    await field(page, 'opacity').fill('40');
    await expect
      .poll(async () => sameBytes(await screenshotBytes(canvas(page)), before))
      .toBe(false);
    await page.getByRole('button', { name: t('editor:undo') }).click();
    await tool(page, 'graphic', 'opacity').click();
    await expect(field(page, 'opacity')).toHaveValue('100');

    // A click elsewhere ends the selection: the toolbar goes.
    await page.getByTestId('bottle-preview').click();
    await expect(toolbar(page, 'graphic')).toBeHidden();
  });

  test('a graphic can keep its proportions or stretch with its box', async ({ page }) => {
    await graphic(page, 'frame-classic').click();
    const keep = tool(page, 'graphic', 'keepRatio');
    // A frame stretches with its box: here a narrower one.
    await expect(keep).toHaveAttribute('aria-pressed', 'false');
    await openProperties(page);
    await field(page, 'width').fill('40');
    await field(page, 'width').press('Tab');
    const stretched = await screenshotBytes(canvas(page));
    await keep.click();
    await expect(keep).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(async () => sameBytes(await screenshotBytes(canvas(page)), stretched))
      .toBe(false);
    await page.getByRole('button', { name: t('editor:undo') }).click();
    await expect(keep).toHaveAttribute('aria-pressed', 'false');
  });

  test('a multi-colour graphic has no colour in the toolbar', async ({ page }) => {
    await category(page).selectOption('nature');
    await graphic(page, 'twemoji-monkey').click();
    await expect(toolbar(page, 'graphic')).toBeVisible();
    await expect(toolbar(page, 'graphic').getByLabel(t('editor:fields.color'))).toHaveCount(0);
  });

  test('a photo: how it fills its box, transparency and background', async ({ page }) => {
    await chooseFile(page, IMAGE_INPUT, 'vineyard.jpg', 'image/jpeg', {
      canvas: { type: 'image/jpeg', width: 800, height: 400 },
    });
    await expect(toolbar(page, 'photo')).toBeVisible();
    await expect(tool(page, 'photo', 'keepRatio')).toHaveCount(0);
    await expect(tool(page, 'photo', 'opacity')).toBeVisible();
    // As the background, the box has the label's shape, not the photo's.
    await toolbar(page, 'photo')
      .getByRole('button', { name: t('editor:useAsBackground') })
      .click();
    await tool(page, 'photo', 'fit').click();
    const fit = (key: string) =>
      page.getByRole('radio', { name: t(`editor:objectToolbar.fits.${key}`), exact: true });
    // A background fills the label; shown whole, it leaves room above and below.
    await expect(fit('cover')).toBeChecked();
    const filled = await screenshotBytes(canvas(page));
    await fit('contain').check();
    await expect
      .poll(async () => sameBytes(await screenshotBytes(canvas(page)), filled))
      .toBe(false);
    await page.getByRole('button', { name: t('editor:undo') }).click();
    await tool(page, 'photo', 'fit').click();
    await expect(fit('cover')).toBeChecked();
  });
});

test.describe('the graphics block behind the "Graphics" button', () => {
  const graphicsButton = (page: Page) =>
    page.getByRole('button', { name: t('editor:graphics.title'), exact: true });
  const properties = (page: Page) => page.getByRole('region', { name: t('editor:properties') });
  const closeButton = (page: Page) =>
    gallery(page).getByRole('button', { name: t('editor:graphics.close'), exact: true });

  test('closed at first; the button after "Add text" opens it below the layers', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(gallery(page)).toHaveCount(0);
    // In the editor's toolbar right after "Add text" (decided by the project owner, 2026-12-16;
    // since then "Templates" comes first, where the editor offers templates).
    const toolbarButtons = page.locator('.editor-toolbar button');
    const names = await toolbarButtons.evaluateAll((buttons) =>
      buttons.map((button) => button.getAttribute('aria-label')),
    );
    expect(names.indexOf(t('editor:graphics.title'))).toBe(names.indexOf(t('editor:addText')) + 1);

    await expect(graphicsButton(page)).toHaveAttribute('aria-expanded', 'false');
    await graphicsButton(page).click();
    await expect(graphicsButton(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(gallery(page)).toBeVisible();
    await expect(gallery(page)).toBeFocused();

    // In the left column, just below the layers, left of the label.
    const layersBox = await page.locator('.editor-layers-area .layers-panel').boundingBox();
    const blockBox = await gallery(page).boundingBox();
    const canvasBox = await canvas(page).boundingBox();
    if (!layersBox || !blockBox || !canvasBox) throw new Error('not visible');
    expect(blockBox.y).toBeGreaterThanOrEqual(layersBox.y + layersBox.height);
    expect(blockBox.y).toBeLessThan(layersBox.y + layersBox.height + 40);
    expect(blockBox.x + blockBox.width).toBeLessThan(canvasBox.x);
    // Compact like the "Position" block: the same small type.
    const fontSize = await gallery(page).evaluate((block) => getComputedStyle(block).fontSize);
    expect(fontSize).toBe('13px');

    // A graphic from it lands on the label; the block stays open.
    await category(page).selectOption('nature');
    await graphic(page, 'grapes').click();
    await expect(
      page.getByRole('toolbar', { name: t('editor:objectToolbar.graphic') }),
    ).toBeVisible();
    await expect(gallery(page)).toBeVisible();

    // The cross closes it, and the focus goes back to the button.
    await closeButton(page).click();
    await expect(gallery(page)).toHaveCount(0);
    await expect(graphicsButton(page)).toBeFocused();
    await expect(graphicsButton(page)).toHaveAttribute('aria-expanded', 'false');

    // Escape inside it closes it too; the button opens and closes it.
    await graphicsButton(page).click();
    await page.keyboard.press('Escape');
    await expect(gallery(page)).toHaveCount(0);
    await graphicsButton(page).click();
    await expect(gallery(page)).toBeVisible();
    await graphicsButton(page).click();
    await expect(gallery(page)).toHaveCount(0);
  });

  test('"Graphics" takes the place of "Position", and the other way round', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: t('editor:addText') }).click();
    await openProperties(page);
    await expect(properties(page)).toBeVisible();

    await graphicsButton(page).click();
    await expect(gallery(page)).toBeVisible();
    await expect(properties(page)).toHaveCount(0);
    // The text stays selected.
    await expect(page.getByRole('toolbar', { name: t('editor:textToolbar.label') })).toBeVisible();

    await openProperties(page);
    await expect(properties(page)).toBeVisible();
    await expect(gallery(page)).toHaveCount(0);
    await expect(graphicsButton(page)).toHaveAttribute('aria-expanded', 'false');
  });

  test('it stays open when the selection ends', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: t('editor:addText') }).click();
    await graphicsButton(page).click();
    await page.getByTestId('bottle-preview').click();
    await expect(page.getByRole('toolbar', { name: t('editor:textToolbar.label') })).toBeHidden();
    await expect(gallery(page)).toBeVisible();
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('it opens below the label', async ({ page }) => {
      await page.goto('/');
      await graphicsButton(page).click();
      await expect(gallery(page)).toBeVisible();
      const blockBox = await gallery(page).boundingBox();
      const canvasBox = await canvas(page).boundingBox();
      if (!blockBox || !canvasBox) throw new Error('not visible');
      expect(blockBox.y).toBeGreaterThanOrEqual(canvasBox.y + canvasBox.height);
    });

    test('a graphic added while the label can be seen: the page stays where it is', async ({
      page,
    }) => {
      await page.goto('/');
      await graphicsButton(page).click();
      await category(page).selectOption('nature');
      const scrolled = await page.evaluate(() => window.scrollY);
      await graphic(page, 'grapes').click();
      await expect(
        page.getByRole('toolbar', { name: t('editor:objectToolbar.graphic') }),
      ).toBeAttached();
      // Two frames: the check runs after the toolbar has taken its place.
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
      expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
    });

    test.describe('on a small phone (iPhone SE)', () => {
      test.use({ viewport: { width: 375, height: 667 } });

      test('a graphic added from it can be seen: the page scrolls to the label', async ({
        page,
      }) => {
        await page.goto('/');
        await graphicsButton(page).click();
        await category(page).selectOption('nature');
        // Is the label's middle, where an added graphic goes, on the screen?
        const middleOnScreen = async () => {
          const box = await canvas(page).boundingBox();
          if (!box) return false;
          const middle = box.y + box.height / 2;
          return middle > 0 && middle < 667;
        };
        // The page has scrolled to the block, and the label's middle is above the screen (found
        // on 2026-12-17, like the shop's popup in #103).
        expect(await middleOnScreen()).toBe(false);
        await graphic(page, 'grapes').click();
        // Added and selected: its toolbar is there.
        await expect(
          page.getByRole('toolbar', { name: t('editor:objectToolbar.graphic') }),
        ).toBeAttached();
        await expect.poll(middleOnScreen).toBe(true);
        // The block stays open, for the next graphic.
        await expect(gallery(page)).toBeAttached();
      });
    });
  });
});
