import { expect, test, type Page, type TestInfo } from './fixtures';
import { createI18n } from '../src/i18n';
import { createEmptyDesign } from '../src/model/schema';
import { BLEED_MM, LABEL_HEIGHT_MM, LABEL_WIDTH_MM } from '../src/print/geometry';
import {
  DESIGN_INPUT,
  IMAGE_INPUT,
  captureDownloads,
  chooseFile,
  download,
  openLayers,
  openProperties,
  openTemplates,
  sameBytes,
  typeOnLabel,
  screenshotBytes,
} from './helpers';

const { t } = createI18n('en');

/** Puts a canvas-generated photo into the image upload input, like a file chosen by the user. */
async function uploadPhoto(page: Page, width: number, height: number): Promise<void> {
  await chooseFile(page, IMAGE_INPUT, 'vineyard.jpg', 'image/jpeg', {
    canvas: { type: 'image/jpeg', width, height },
  });
}

const field = (page: Page, key: string) =>
  page.getByLabel(t(`editor:fields.${key}`), { exact: true });
const readMm = async (page: Page, key: string) => Number(await field(page, key).inputValue());
const layers = (page: Page) => page.getByRole('list', { name: t('editor:layers') });
/** The selected element's name in the layer list: a text's text, spaces and line breaks as one. */
const selectedLayer = (page: Page) => layers(page).locator('[aria-pressed="true"] .layer-name');

/** Opens a pop-up of the text toolbar: letter spacing or curve. */
async function openToolbarPopup(page: Page, key: 'spacing' | 'curve') {
  await page
    .getByRole('toolbar', { name: t('editor:textToolbar.label') })
    .getByRole('button', { name: t(`editor:textToolbar.${key}`), exact: true })
    .click();
}

/** Sets the alignment with the toolbar's button, which goes left, centre, right. */
async function setAlign(page: Page, align: 'left' | 'center' | 'right') {
  const toolbar = page.getByRole('toolbar', { name: t('editor:textToolbar.label') });
  const label = `${t('editor:fields.align')}: ${t(`editor:align.${align}`)}`;
  for (let click = 0; click < 3; click++) {
    if (await toolbar.getByRole('button', { name: label, exact: true }).isVisible()) return;
    await toolbar
      .getByRole('button', { name: new RegExp(`^${t('editor:fields.align')}: `) })
      .click();
  }
  await expect(toolbar.getByRole('button', { name: label, exact: true })).toBeVisible();
}

/** Screen position of a point given in label millimetres (origin = trim corner). */
async function screenPoint(page: Page, xMm: number, yMm: number) {
  const canvas = page.getByTestId('label-canvas').locator('canvas').first();
  // Editing fields can scroll the canvas out of view on a phone; touches need it on screen.
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  if (!box) throw new Error('canvas not visible');
  const pxPerMm = box.width / (LABEL_WIDTH_MM + 2 * BLEED_MM);
  return {
    x: box.x + (BLEED_MM + xMm) * pxPerMm,
    y: box.y + (BLEED_MM + yMm) * pxPerMm,
    pxPerMm,
  };
}

async function dragWithMouse(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 12 });
  await page.mouse.up();
}

/** A real touch drag through the Chrome DevTools protocol (Playwright has no touch-drag API). */
async function dragWithTouch(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  const point = (x: number, y: number) => [{ x: Math.round(x), y: Math.round(y), id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: point(from.x, from.y),
  });
  for (let step = 1; step <= 12; step++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: point(from.x + (dx * step) / 12, from.y + (dy * step) / 12),
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

async function attachScreenshot(page: Page, testInfo: TestInfo, name: string) {
  const path = testInfo.outputPath(`${name}.png`);
  await page.screenshot({ path, fullPage: true });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

const viewports = [
  { name: 'desktop', use: { viewport: { width: 1280, height: 900 } }, touch: false },
  {
    name: 'phone',
    use: {
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 3,
    },
    touch: true,
  },
] as const;

for (const { name, use, touch } of viewports) {
  test.describe(`on a ${name}`, () => {
    test.use(use);

    test('build a label: add text, add an image, move it, undo', async ({ page }, testInfo) => {
      await page.goto('/');
      await openLayers(page);
      await expect(page.getByTestId('label-canvas').locator('canvas').first()).toBeVisible();

      // Add and edit text.
      await page.getByRole('button', { name: t('editor:addText') }).click();
      await expect(layers(page).getByRole('button')).toHaveCount(1);
      await openProperties(page);
      await typeOnLabel(page, 'Riesling 2024');
      await field(page, 'font').selectOption('Great Vibes');
      await field(page, 'fontSize').fill('28');
      await field(page, 'color').fill('#7b1e3a');
      await setAlign(page, 'left');
      await expect(layers(page).getByRole('button', { name: /Riesling 2024/ })).toBeVisible();

      // Add an image through the upload module.
      await uploadPhoto(page, 800, 600);
      await expect(layers(page).getByRole('button')).toHaveCount(2);
      await expect(
        layers(page).getByRole('button', { name: t('editor:imageLayer') }),
      ).toHaveAttribute('aria-pressed', 'true');
      // The "Photo" block took the place of "Position": open it again.
      await openProperties(page);

      // Move the image on the canvas.
      const x0 = await readMm(page, 'x');
      const y0 = await readMm(page, 'y');
      const width = await readMm(page, 'width');
      const height = await readMm(page, 'height');
      const centre = await screenPoint(page, x0 + width / 2, y0 + height / 2);
      const dx = 15 * centre.pxPerMm;
      const dy = 10 * centre.pxPerMm;
      if (touch) await dragWithTouch(page, centre, dx, dy);
      else await dragWithMouse(page, centre, dx, dy);

      await expect.poll(() => readMm(page, 'x')).toBeGreaterThan(x0 + 14);
      expect(await readMm(page, 'x')).toBeLessThan(x0 + 16);
      expect(await readMm(page, 'y')).toBeGreaterThan(y0 + 9);
      await attachScreenshot(page, testInfo, `${name}-moved`);

      // Undo the move: the image is back, both elements are still there.
      await page.getByRole('button', { name: t('editor:undo') }).click();
      await expect(field(page, 'x')).toHaveValue(String(x0));
      await expect(field(page, 'y')).toHaveValue(String(y0));
      await expect(layers(page).getByRole('button')).toHaveCount(2);

      // Redo and undo again work too.
      await page.getByRole('button', { name: t('editor:redo') }).click();
      await expect.poll(() => readMm(page, 'x')).toBeGreaterThan(x0 + 14);
      await page.getByRole('button', { name: t('editor:undo') }).click();
      await expect(field(page, 'x')).toHaveValue(String(x0));

      await attachScreenshot(page, testInfo, `${name}-label`);
      // The page must not scroll sideways on any viewport.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}

test('works with the keyboard only', async ({ page }) => {
  await page.goto('/');
  await openLayers(page);
  await page.getByRole('button', { name: t('editor:addText') }).focus();
  await page.keyboard.press('Enter');
  await expect(layers(page).getByRole('button')).toHaveCount(1);
  // "Position" in the toolbar opens the properties, and they take the focus.
  await page.getByRole('button', { name: t('editor:position'), exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: t('editor:properties') })).toBeFocused();
  const x0 = await readMm(page, 'x');

  // Arrow keys move the selected element while the canvas has focus.
  await page.getByTestId('label-canvas').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  await expect(field(page, 'x')).toHaveValue(String(x0 + 11));

  // Ctrl+Z undoes, Ctrl+Shift+Z redoes.
  await page.keyboard.press('ControlOrMeta+z');
  await expect(field(page, 'x')).toHaveValue(String(x0));
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(field(page, 'x')).toHaveValue(String(x0 + 11));

  // Typed values work as well.
  await field(page, 'rotation').fill('90');
  await field(page, 'rotation').press('Tab');
  await expect(field(page, 'rotation')).toHaveValue('90');

  // Delete removes the element; undo brings it back.
  await page.getByTestId('label-canvas').focus();
  await page.keyboard.press('Delete');
  await expect(layers(page).getByRole('button')).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(layers(page).getByRole('button')).toHaveCount(1);
});

test('layer order buttons move the selected element', async ({ page }) => {
  await page.goto('/');
  await openLayers(page);
  await page.getByRole('button', { name: t('editor:addText') }).click();
  await openProperties(page);
  await typeOnLabel(page, 'First');
  await page.getByRole('button', { name: t('editor:addText') }).click();
  await typeOnLabel(page, 'Second');

  // The list shows the front-most element first.
  await expect(layers(page).getByRole('button')).toHaveText([/Second/, /First/]);
  await page.getByRole('button', { name: t('editor:order.back') }).click();
  await expect(layers(page).getByRole('button')).toHaveText([/First/, /Second/]);
  await page.getByRole('button', { name: t('editor:undo') }).click();
  await expect(layers(page).getByRole('button')).toHaveText([/Second/, /First/]);
});

const DEFAULT_PRESET = `${String(LABEL_WIDTH_MM)}x${String(LABEL_HEIGHT_MM)}`;

test('label size: switch to a custom size and back, elements stay centred', async ({ page }) => {
  await page.goto('/');
  await openLayers(page);
  const canvas = page.getByTestId('label-canvas').locator('canvas').first();
  const aspect = async () => {
    const box = await canvas.boundingBox();
    if (!box) throw new Error('canvas not visible');
    return box.height / box.width;
  };

  await page.getByRole('button', { name: t('editor:addText') }).click();
  await openProperties(page);
  const x0 = await readMm(page, 'x');
  expect(await aspect()).toBeCloseTo(
    (LABEL_HEIGHT_MM + 2 * BLEED_MM) / (LABEL_WIDTH_MM + 2 * BLEED_MM),
    2,
  );

  const sizeSelect = page.getByLabel(t('editor:labelSize.title'), { exact: true });
  await expect(sizeSelect).toHaveValue(DEFAULT_PRESET);
  await sizeSelect.selectOption('custom');
  await page.getByLabel(t('editor:labelSize.width'), { exact: true }).fill('100');
  await page.getByLabel(t('editor:labelSize.height'), { exact: true }).fill('140');

  await expect.poll(aspect).toBeCloseTo((140 + 2 * BLEED_MM) / (100 + 2 * BLEED_MM), 2);
  // The text keeps its place relative to the centre: half the extra width further right.
  await page
    .getByRole('list', { name: t('editor:layers') })
    .getByRole('button')
    .click();
  await expect(field(page, 'x')).toHaveValue(String(x0 + (100 - LABEL_WIDTH_MM) / 2));

  // Out-of-range input is not applied.
  await page.getByLabel(t('editor:labelSize.width'), { exact: true }).fill('500');
  await expect(field(page, 'x')).toHaveValue(String(x0 + (100 - LABEL_WIDTH_MM) / 2));

  // Typing the size was one undo step.
  await page.getByRole('button', { name: t('editor:undo') }).click();
  await expect
    .poll(aspect)
    .toBeCloseTo((LABEL_HEIGHT_MM + 2 * BLEED_MM) / (LABEL_WIDTH_MM + 2 * BLEED_MM), 2);
  await expect(field(page, 'x')).toHaveValue(String(x0));
  await expect(sizeSelect).toHaveValue(DEFAULT_PRESET);

  // Back to the preset from a custom size.
  await page.getByRole('button', { name: t('editor:redo') }).click();
  await expect(sizeSelect).toHaveValue('custom');
  await sizeSelect.selectOption(DEFAULT_PRESET);
  await expect(field(page, 'x')).toHaveValue(String(x0));
});

test('letter spacing widens a text on the label, and undo takes it back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: t('editor:addText') }).click();
  await openProperties(page);
  await typeOnLabel(page, 'RIESLING');
  const canvas = page.getByTestId('label-canvas');
  const before = await screenshotBytes(canvas);
  await openToolbarPopup(page, 'spacing');
  await field(page, 'letterSpacing').fill('40');
  await field(page, 'letterSpacing').press('Tab');
  await expect.poll(async () => sameBytes(await screenshotBytes(canvas), before)).toBe(false);
  await page.getByRole('button', { name: t('editor:undo') }).click();
  // The click on Undo closed the pop-up; open it again to read the value.
  await openToolbarPopup(page, 'spacing');
  await expect(field(page, 'letterSpacing')).toHaveValue('0');
});

test('every font in the font list loads and draws (no fallback font)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: t('editor:addText') }).click();
  const families = await field(page, 'font')
    .locator('option')
    .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
  expect(families.length).toBeGreaterThanOrEqual(14);
  for (const family of families) {
    await field(page, 'font').selectOption(family);
    await expect
      .poll(() =>
        page.evaluate(
          async (name) => (await document.fonts.load(`32px "${name}"`, 'Aä€')).length,
          family,
        ),
      )
      .toBeGreaterThan(0);
  }
  // Grouped, so the list stays easy to scan.
  await expect(field(page, 'font').locator('optgroup')).toHaveCount(3);
});

test('a curve bends a text on the label, on one line, and undo takes it back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: t('editor:addText') }).click();
  await openProperties(page);
  await typeOnLabel(page, 'WEINGUT SONNENHANG');
  const canvas = page.getByTestId('label-canvas');
  const before = await screenshotBytes(canvas);
  await openToolbarPopup(page, 'curve');
  await expect(page.getByText(t('editor:curveHint'))).toBeHidden();
  await field(page, 'curve').fill('120');
  await field(page, 'curve').press('Tab');
  await expect.poll(async () => sameBytes(await screenshotBytes(canvas), before)).toBe(false);
  await expect(page.getByText(t('editor:curveHint'))).toBeVisible();
  await page.getByRole('button', { name: t('editor:undo') }).click();
  await openToolbarPopup(page, 'curve');
  await expect(field(page, 'curve')).toHaveValue('0');
});

test.describe('typing a text directly on the label', () => {
  const onLabel = (page: Page) => page.getByRole('textbox', { name: t('editor:textOnLabel') });

  /** Adds a text with this content; it is then selected. */
  async function addText(page: Page, value: string) {
    await page.goto('/');
    await page.getByRole('button', { name: t('editor:addText') }).click();
    await typeOnLabel(page, value);
    await openLayers(page);
    await openProperties(page);
  }

  /** The selected element's centre on screen. */
  async function selectedCentre(page: Page) {
    const x = await readMm(page, 'x');
    const y = await readMm(page, 'y');
    return screenPoint(
      page,
      x + (await readMm(page, 'width')) / 2,
      y + (await readMm(page, 'height')) / 2,
    );
  }

  /** A point on the label's bleed, outside every element: clicking it clears the selection. */
  const background = (page: Page) => screenPoint(page, -1.5, -1.5);

  test('a click on the selected text types on the label; one undo takes it all back', async ({
    page,
  }) => {
    await addText(page, 'Riesling');
    const centre = await selectedCentre(page);
    await page.mouse.click(centre.x, centre.y);
    await expect(onLabel(page)).toBeFocused();
    await expect(onLabel(page)).toHaveValue('Riesling');

    // The caret is at the end; the label and its layer follow while typing.
    await page.keyboard.type(' 2024');
    await expect(onLabel(page)).toHaveValue('Riesling 2024');
    await expect(layers(page).getByRole('button', { name: /Riesling 2024/ })).toBeVisible();
    // Enter starts a new line, as label texts often have several.
    await page.keyboard.press('Enter');
    await page.keyboard.type('Pfalz');
    await expect(onLabel(page)).toHaveValue('Riesling 2024\nPfalz');

    await page.keyboard.press('Escape');
    await expect(onLabel(page)).toBeHidden();
    await expect(selectedLayer(page)).toHaveText('Riesling 2024 Pfalz');
    // The text stays selected, so it can be moved or typed into again.
    await expect(page.getByTestId('label-canvas')).toBeFocused();

    await page.getByRole('button', { name: t('editor:undo') }).click();
    await expect(selectedLayer(page)).toHaveText('Riesling');
  });

  test('the first click only selects; dragging moves the text and does not start typing', async ({
    page,
  }) => {
    await addText(page, 'Riesling');
    const centre = await selectedCentre(page);
    const outside = await background(page);
    await page.mouse.click(outside.x, outside.y);
    await expect(selectedLayer(page)).toHaveCount(0);

    await page.mouse.click(centre.x, centre.y);
    await expect(selectedLayer(page)).toHaveText('Riesling');
    // (The properties start hidden again after the selection ended.)
    await openProperties(page);
    await expect(onLabel(page)).toBeHidden();

    // Down, away from the label's edges and centre, where the text would snap.
    const y0 = await readMm(page, 'y');
    await dragWithMouse(page, centre, 0, 20 * centre.pxPerMm);
    await expect.poll(() => readMm(page, 'y')).toBeGreaterThan(y0 + 15);
    await expect(onLabel(page)).toBeHidden();
  });

  test('a double-click types on a text that was not selected; a click elsewhere ends it', async ({
    page,
  }) => {
    await addText(page, 'Riesling');
    const centre = await selectedCentre(page);
    const outside = await background(page);
    await page.mouse.click(outside.x, outside.y);

    await page.mouse.dblclick(centre.x, centre.y);
    await expect(onLabel(page)).toBeFocused();
    await page.keyboard.type('!');
    await page.mouse.click(outside.x, outside.y);
    await expect(onLabel(page)).toBeHidden();
    await page.mouse.click(centre.x, centre.y);
    await expect(selectedLayer(page)).toHaveText('Riesling!');
  });

  test('a text that wraps grows its box, so no line is cut off', async ({ page }) => {
    await addText(page, 'Riesling');
    const height = await readMm(page, 'height');
    const centre = await selectedCentre(page);
    await page.mouse.click(centre.x, centre.y);
    await expect(onLabel(page)).toBeFocused();
    await page.keyboard.type(' Spätlese trocken aus dem Weingut Sonnenhang');
    await page.keyboard.press('Escape');
    expect(await readMm(page, 'height')).toBeGreaterThan(height + 5);
    // Text and height are one undo step.
    await page.getByRole('button', { name: t('editor:undo') }).click();
    await expect(selectedLayer(page)).toHaveText('Riesling');
    await expect(field(page, 'height')).toHaveValue(String(height));
  });

  test('a text at the bottom of a tall box is typed at the bottom, where it is drawn', async ({
    page,
  }) => {
    await addText(page, 'Riesling');
    await field(page, 'height').fill('40');
    const vertical = new RegExp(`^${t('editor:fields.verticalAlign')}: `);
    const toolbar = page.getByRole('toolbar', { name: t('editor:textToolbar.label') });
    await toolbar.getByRole('button', { name: vertical }).click(); // top -> middle
    await toolbar.getByRole('button', { name: vertical }).click(); // middle -> bottom
    await page.getByTestId('label-canvas').focus();
    await page.keyboard.press('Enter');
    await expect(onLabel(page)).toBeFocused();
    // The space above the one line is padding: most of the 40 mm box.
    const share = await onLabel(page).evaluate(
      (box) => parseFloat(getComputedStyle(box).paddingTop) / box.clientHeight,
    );
    expect(share).toBeGreaterThan(0.6);
    await page.keyboard.press('Escape');
  });

  test('Enter on the selected text starts typing (keyboard only)', async ({ page }) => {
    await addText(page, 'Riesling');
    await page.getByTestId('label-canvas').focus();
    await page.keyboard.press('Enter');
    await expect(onLabel(page)).toBeFocused();
    await page.keyboard.type(' trocken');
    await page.keyboard.press('Escape');
    await expect(selectedLayer(page)).toHaveText('Riesling trocken');
  });

  test('a curved text is typed straight, on one line; Enter ends typing', async ({ page }) => {
    await addText(page, 'WEINGUT');
    await openToolbarPopup(page, 'curve');
    await field(page, 'curve').fill('120');
    // Closes the pop-up, which can lie over the text.
    await field(page, 'curve').press('Escape');
    const centre = await selectedCentre(page);
    await page.mouse.click(centre.x, centre.y);
    await expect(onLabel(page)).toBeFocused();
    await page.keyboard.type(' SONNENHANG');
    await page.keyboard.press('Enter');
    await expect(onLabel(page)).toBeHidden();
    await expect(selectedLayer(page)).toHaveText('WEINGUT SONNENHANG');
    await openToolbarPopup(page, 'curve');
    await expect(field(page, 'curve')).toHaveValue('120');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('tap to select, tap again to type, without the page zooming in', async ({ page }) => {
      await addText(page, 'Riesling');
      const centre = await selectedCentre(page);
      const outside = await background(page);
      await page.touchscreen.tap(outside.x, outside.y);
      await expect(selectedLayer(page)).toHaveCount(0);
      await page.touchscreen.tap(centre.x, centre.y);
      await expect(selectedLayer(page)).toHaveText('Riesling');
      await openProperties(page);
      await expect(onLabel(page)).toBeHidden();

      const selected = await selectedCentre(page);
      await page.touchscreen.tap(selected.x, selected.y);
      await expect(onLabel(page)).toBeFocused();
      // Phones zoom into fields with text smaller than 16 px; the box types at 16 px at least.
      const fontSize = await onLabel(page).evaluate((box) =>
        Number.parseFloat(getComputedStyle(box).fontSize),
      );
      expect(fontSize).toBeGreaterThanOrEqual(16);
    });
  });
});

test.describe('the text toolbar over the label', () => {
  const toolbar = (page: Page) =>
    page.getByRole('toolbar', { name: t('editor:textToolbar.label') });
  const properties = (page: Page) => page.getByRole('region', { name: t('editor:properties') });
  const button = (page: Page, key: string) =>
    toolbar(page).getByRole('button', { name: t(`editor:textToolbar.${key}`), exact: true });
  const canvasBox = async (page: Page) => {
    const box = await page.getByTestId('label-canvas').boundingBox();
    if (!box) throw new Error('canvas not visible');
    return box;
  };

  test('floats over the label for a selected text, and goes on a click outside', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(toolbar(page)).toBeHidden();
    const before = await canvasBox(page);
    await page.getByRole('button', { name: t('editor:addText') }).click();
    await expect(toolbar(page)).toBeVisible();

    // Over the top of the label: the label does not move.
    const box = await canvasBox(page);
    expect(box).toEqual(before);
    const bar = await toolbar(page).boundingBox();
    if (!bar) throw new Error('toolbar not visible');
    expect(bar.y).toBeGreaterThanOrEqual(box.y);
    expect(bar.y).toBeLessThan(box.y + 20);
    expect(bar.x).toBeGreaterThanOrEqual(box.x);
    expect(bar.x + bar.width).toBeLessThanOrEqual(box.x + box.width);

    // The styles moved to the toolbar; the text and its place are in the properties, behind
    // "Position".
    await expect(toolbar(page).getByLabel(t('editor:fields.font'), { exact: true })).toBeVisible();
    await openProperties(page);
    await expect(properties(page).getByLabel(t('editor:fields.font'), { exact: true })).toHaveCount(
      0,
    );
    // The text itself is typed on the label: no Text field.
    await expect(properties(page).getByLabel(t('editor:fields.text'), { exact: true })).toHaveCount(
      0,
    );
    await expect(properties(page).getByLabel(t('editor:fields.x'), { exact: true })).toBeVisible();

    // A click elsewhere on the page ends the selection, and the toolbar goes.
    await page.getByTestId('bottle-preview').click();
    await expect(toolbar(page)).toBeHidden();
    await expect(properties(page)).toHaveCount(0);

    // So does a click on the empty label.
    await layersOpenAndSelectText(page);
    await expect(toolbar(page)).toBeVisible();
    const corner = await screenPoint(page, 2, LABEL_HEIGHT_MM - 2);
    await page.mouse.click(corner.x, corner.y);
    await expect(toolbar(page)).toBeHidden();
  });

  /** Selects the first text through the layer list. */
  async function layersOpenAndSelectText(page: Page) {
    await openLayers(page);
    await layers(page).getByRole('button').first().click();
  }

  test('its buttons change the text; each change is one undo step', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: t('editor:addText') }).click();
    const canvas = page.getByTestId('label-canvas');

    // Size: − and + change it by 1 pt.
    const size = toolbar(page).getByLabel(t('editor:fields.fontSize'), { exact: true });
    const pt = Number(await size.inputValue());
    await button(page, 'larger').click();
    await expect(size).toHaveValue(String(pt + 1));
    await button(page, 'smaller').click();
    await expect(size).toHaveValue(String(pt));

    // Bold and italic are toggles, and show on the label.
    for (const key of ['bold', 'italic']) {
      const toggle = toolbar(page).getByRole('button', {
        name: t(`editor:fields.${key}`),
        exact: true,
      });
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
      const unchanged = await screenshotBytes(canvas);
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await expect
        .poll(async () => sameBytes(await screenshotBytes(canvas), unchanged))
        .toBe(false);
    }
    await page.getByRole('button', { name: t('editor:undo') }).click();
    await expect(
      toolbar(page).getByRole('button', { name: t('editor:fields.italic'), exact: true }),
    ).toHaveAttribute('aria-pressed', 'false');

    // Alignment: one button that goes left, centre, right, as in most tools.
    const align = (key: string) =>
      toolbar(page).getByRole('button', {
        name: `${t('editor:fields.align')}: ${t(`editor:align.${key}`)}`,
        exact: true,
      });
    await expect(align('center')).toBeVisible();
    await align('center').click();
    await expect(align('right')).toBeVisible();
    await align('right').click();
    await expect(align('left')).toBeVisible();

    // Colour.
    await toolbar(page).getByLabel(t('editor:fields.color'), { exact: true }).fill('#7b1e3a');
    await expect(toolbar(page).getByLabel(t('editor:fields.color'), { exact: true })).toHaveValue(
      '#7b1e3a',
    );
  });

  test('vertical alignment: one button that goes top, middle, bottom and moves the lines in a tall box', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: t('editor:addText') }).click();
    await openProperties(page);
    // A box much taller than its one line, so the alignment shows.
    await field(page, 'height').fill('40');
    const canvas = page.getByTestId('label-canvas');
    const vertical = (key: string) =>
      toolbar(page).getByRole('button', {
        name: `${t('editor:fields.verticalAlign')}: ${t(`editor:verticalAlign.${key}`)}`,
        exact: true,
      });
    await expect(vertical('top')).toBeVisible();
    const atTop = await screenshotBytes(canvas);
    await vertical('top').click();
    await expect(vertical('middle')).toBeVisible();
    await expect.poll(async () => sameBytes(await screenshotBytes(canvas), atTop)).toBe(false);
    await vertical('middle').click();
    await expect(vertical('bottom')).toBeVisible();
    await vertical('bottom').click();
    await expect(vertical('top')).toBeVisible();
    await expect.poll(async () => sameBytes(await screenshotBytes(canvas), atTop)).toBe(true);
    // One undo step per click.
    await page.getByRole('button', { name: t('editor:undo') }).click();
    await expect(vertical('bottom')).toBeVisible();

    // A curved text is centred on its arc: the button is not offered.
    await openToolbarPopup(page, 'curve');
    await field(page, 'curve').fill('90');
    await expect(
      toolbar(page).getByRole('button', {
        name: new RegExp(`^${t('editor:fields.verticalAlign')}: `),
      }),
    ).toHaveCount(0);
  });

  test('letter spacing and curve open as small pop-ups', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: t('editor:addText') }).click();
    await openProperties(page);
    const spacing = button(page, 'spacing');
    const curve = button(page, 'curve');
    await expect(field(page, 'letterSpacing')).toBeHidden();
    await expect(spacing).toHaveAttribute('aria-expanded', 'false');
    await spacing.click();
    await expect(spacing).toHaveAttribute('aria-expanded', 'true');
    await expect(field(page, 'letterSpacing')).toBeVisible();
    // One pop-up at a time.
    await curve.click();
    await expect(field(page, 'letterSpacing')).toBeHidden();
    await expect(field(page, 'curve')).toBeVisible();
    // A click outside the toolbar closes it.
    await page.getByRole('heading', { name: t('editor:properties') }).click();
    await expect(field(page, 'curve')).toBeHidden();
    await curve.click();
    // Escape closes it, and the text stays selected.
    await field(page, 'curve').press('Escape');
    await expect(field(page, 'curve')).toBeHidden();
    await expect(curve).toBeFocused();
    await expect(toolbar(page)).toBeVisible();
  });

  /** The "Effects" block under the layers (2026-12-18, like "Position"). */
  const effectsBlock = (page: Page) =>
    page.getByRole('region', { name: t('editor:effects.title'), exact: true });
  const effectSwitch = (page: Page, key: string) =>
    effectsBlock(page).getByRole('checkbox', { name: t(`editor:effects.${key}`), exact: true });
  const effectSlider = (page: Page, key: string) =>
    effectsBlock(page).getByRole('slider', { name: t(`editor:effects.${key}`), exact: true });

  test('effects: an outline, a shadow and a 3D block, each switched on and sized with a slider', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: t('editor:addText') }).click();
    await openProperties(page);
    await typeOnLabel(page, 'RIESLING');
    const canvas = page.getByTestId('label-canvas');
    const changed = (before: Awaited<ReturnType<typeof screenshotBytes>>) =>
      expect.poll(async () => sameBytes(await screenshotBytes(canvas), before)).toBe(false);
    await button(page, 'effects').click();
    for (const key of ['outline', 'shadow', 'extrude']) {
      await expect(effectSwitch(page, key)).not.toBeChecked();
    }
    // Sizes and colours only once an effect is on.
    await expect(effectsBlock(page).getByRole('slider')).toHaveCount(0);

    let before = await screenshotBytes(canvas);
    await effectSwitch(page, 'outline').check();
    await changed(before);
    await expect(effectSlider(page, 'outlineWidth')).toHaveAttribute('aria-valuetext', '0.4 mm');
    before = await screenshotBytes(canvas);
    await effectSlider(page, 'outlineWidth').fill('1');
    await expect(effectSlider(page, 'outlineWidth')).toHaveAttribute('aria-valuetext', '1 mm');
    await changed(before);

    before = await screenshotBytes(canvas);
    await effectSwitch(page, 'shadow').check();
    await changed(before);
    for (const key of ['shadowOffset', 'shadowBlur']) {
      before = await screenshotBytes(canvas);
      await effectSlider(page, key).fill('3');
      await changed(before);
    }

    before = await screenshotBytes(canvas);
    await effectSwitch(page, 'extrude').check();
    await changed(before);
    before = await screenshotBytes(canvas);
    await effectSlider(page, 'extrudeDepth').fill('3');
    await changed(before);

    // Switching one off is one undo step; undo switches it on again, in the open block.
    await effectSwitch(page, 'extrude').uncheck();
    await expect(effectSlider(page, 'extrudeDepth')).toHaveCount(0);
    await page.getByRole('button', { name: t('editor:undo') }).click();
    await expect(effectSwitch(page, 'extrude')).toBeChecked();
    await expect(effectSlider(page, 'extrudeDepth')).toHaveValue('3');
  });

  test('effects: a ready-made style in one click, one undo step, and "None" takes it off', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: t('editor:addText') }).click();
    const canvas = page.getByTestId('label-canvas');
    await button(page, 'effects').click();
    const styles = effectsBlock(page).getByRole('group', { name: t('editor:effects.styles') });
    const style = (key: string) =>
      styles.getByRole('button', { name: t(`editor:effects.style.${key}`), exact: true });
    await expect(styles.getByRole('button')).toHaveCount(6);
    await expect(style('none')).toHaveAttribute('aria-pressed', 'true');
    // Each has its picture.
    await expect(styles.locator('img[src^="data:image/png"]')).toHaveCount(6);

    const plain = await screenshotBytes(canvas);
    await style('sticker').click();
    await expect(style('sticker')).toHaveAttribute('aria-pressed', 'true');
    await expect(style('none')).toHaveAttribute('aria-pressed', 'false');
    await expect(effectSwitch(page, 'outline')).toBeChecked();
    await expect(effectSwitch(page, 'shadow')).toBeChecked();
    await expect(effectSwitch(page, 'extrude')).not.toBeChecked();
    await expect.poll(async () => sameBytes(await screenshotBytes(canvas), plain)).toBe(false);

    // Another style takes its place, as one undo step.
    await style('retro').click();
    await expect(effectSwitch(page, 'extrude')).toBeChecked();
    await expect(effectSwitch(page, 'outline')).not.toBeChecked();
    await page.getByRole('button', { name: t('editor:undo') }).click();
    await expect(style('sticker')).toHaveAttribute('aria-pressed', 'true');

    // Changed with a slider, it is no ready-made style any more.
    await effectSlider(page, 'outlineWidth').fill('1.7');
    await expect(style('sticker')).toHaveAttribute('aria-pressed', 'false');
    await style('none').click();
    await expect(effectsBlock(page).getByRole('slider')).toHaveCount(0);
  });

  test('the effects open as a block under the layers, in place of "Position", and close with the selection', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: t('editor:addText') }).click();
    await openProperties(page);
    await button(page, 'effects').click();
    await expect(effectsBlock(page)).toBeVisible();
    await expect(page.getByRole('region', { name: t('editor:properties') })).toHaveCount(0);
    const layersBox = await page
      .getByRole('region', { name: t('editor:layers') })
      .first()
      .boundingBox();
    const block = await effectsBlock(page).boundingBox();
    if (!layersBox || !block) throw new Error('not visible');
    expect(block.x).toBeCloseTo(layersBox.x, 0);
    expect(block.y).toBeGreaterThanOrEqual(layersBox.y + layersBox.height);
    // Escape on the label ends the selection; the block goes with it.
    await page.getByTestId('label-canvas').focus();
    await page.keyboard.press('Escape');
    await expect(effectsBlock(page)).toHaveCount(0);
  });

  test('effects work with the keyboard: Space switches one on, arrows move a slider, Escape closes them', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: t('editor:addText') }).click();
    const effects = button(page, 'effects');
    await effects.focus();
    await page.keyboard.press('Enter');
    await expect(effects).toHaveAttribute('aria-expanded', 'true');
    await effectSwitch(page, 'outline').focus();
    await page.keyboard.press('Space');
    await expect(effectSwitch(page, 'outline')).toBeChecked();
    await effectSlider(page, 'outlineWidth').focus();
    await page.keyboard.press('ArrowRight');
    await expect(effectSlider(page, 'outlineWidth')).toHaveValue('0.5');
    await page.keyboard.press('Escape');
    await expect(effectsBlock(page)).toHaveCount(0);
    await expect(effects).toBeFocused();
  });

  test('moves to the bottom edge when the text is at the top, so it never hides it', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: t('editor:addText') }).click();
    await openProperties(page);
    await field(page, 'y').fill('0');
    const box = await canvasBox(page);
    await expect
      .poll(async () => {
        const bar = await toolbar(page).boundingBox();
        return bar ? bar.y + bar.height : 0;
      })
      .toBeGreaterThan(box.y + box.height - 20);
  });

  test('is not there for an image', async ({ page }) => {
    await page.goto('/');
    await openLayers(page);
    await uploadPhoto(page, 800, 600);
    await expect(
      layers(page).getByRole('button', { name: t('editor:imageLayer') }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(toolbar(page)).toBeHidden();
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('shows all its buttons in two rows over the label', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('button', { name: t('editor:addText') }).click();
      await expect(toolbar(page)).toBeVisible();
      const box = await canvasBox(page);
      const bar = await toolbar(page).boundingBox();
      if (!bar) throw new Error('toolbar not visible');
      expect(bar.x).toBeGreaterThanOrEqual(box.x);
      expect(bar.x + bar.width).toBeLessThanOrEqual(box.x + box.width);
      const larger = await button(page, 'larger').boundingBox();
      const curve = await button(page, 'curve').boundingBox();
      if (!larger || !curve) throw new Error('buttons not visible');
      // Two rows: the curve button is below the size buttons, all inside the toolbar.
      expect(curve.y).toBeGreaterThan(larger.y + larger.height / 2);
      // Every control, the font list and the size field too, lies inside the toolbar.
      for (const control of await toolbar(page)
        .locator('button, select, input:not([type="color"])')
        .all()) {
        const place = await control.boundingBox();
        if (!place) throw new Error('button not visible');
        expect(place.x).toBeGreaterThanOrEqual(bar.x);
        expect(place.x + place.width).toBeLessThanOrEqual(bar.x + bar.width + 0.5);
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
});

test.describe('the toolbar over the label for shapes', () => {
  const toolbar = (page: Page) =>
    page.getByRole('toolbar', { name: t('editor:shapeToolbar.label') });
  const tool = (page: Page, key: string) =>
    toolbar(page).getByRole('button', { name: t(`editor:shapeToolbar.${key}`), exact: true });
  const canvas = (page: Page) => page.getByTestId('label-canvas');

  /** The Classic template: frames, a rule and a small circle, all shapes. */
  async function classic(page: Page) {
    await page.goto('/');
    await openTemplates(page);
    await page
      .getByRole('button', { name: t('templates:templateNames.classic'), exact: true })
      .click();
  }

  /** Clicks this point of the label (mm). */
  async function clickAt(page: Page, xMm: number, yMm: number) {
    const point = await screenPoint(page, xMm, yMm);
    await page.mouse.click(point.x, point.y);
  }

  test('a circle: its line, a fill and transparency', async ({ page }) => {
    await classic(page);
    // The small circle (ornament) below the wine's style.
    await clickAt(page, 45, 73);
    await expect(toolbar(page)).toBeVisible();
    // Corners and background are for boxes only.
    await expect(tool(page, 'corners')).toHaveCount(0);
    await expect(
      toolbar(page).getByRole('button', { name: t('editor:useAsBackground') }),
    ).toHaveCount(0);

    // The line: colour and width.
    const before = await screenshotBytes(canvas(page));
    await tool(page, 'stroke').click();
    await field(page, 'strokeColor').fill('#c9a43c');
    await field(page, 'strokeWidth').fill('1.5');
    await expect
      .poll(async () => sameBytes(await screenshotBytes(canvas(page)), before))
      .toBe(false);

    // A fill, which the circle has not had.
    await tool(page, 'fill').click();
    const fillOn = page.getByRole('checkbox', { name: t('editor:shapeToolbar.fillOn') });
    await expect(fillOn).not.toBeChecked();
    await expect(field(page, 'fillColor')).toBeDisabled();
    const outlined = await screenshotBytes(canvas(page));
    await fillOn.check();
    await expect(field(page, 'fillColor')).toBeEnabled();
    await expect
      .poll(async () => sameBytes(await screenshotBytes(canvas(page)), outlined))
      .toBe(false);
    await page.getByRole('button', { name: t('editor:undo') }).click();
    await tool(page, 'fill').click();
    await expect(fillOn).not.toBeChecked();

    // Transparency, as for graphics and photos.
    await tool(page, 'opacity').click();
    await expect(field(page, 'opacity')).toHaveValue('100');
  });

  test('a box: rounded corners, no line, and it can become the background', async ({ page }) => {
    await classic(page);
    // Inside the frames, where nothing else is: the inner frame.
    await clickAt(page, 8, 70);
    await expect(toolbar(page)).toBeVisible();
    const before = await screenshotBytes(canvas(page));
    await tool(page, 'corners').click();
    await expect(field(page, 'cornerRadius')).toHaveValue('1');
    await field(page, 'cornerRadius').fill('8');
    await expect
      .poll(async () => sameBytes(await screenshotBytes(canvas(page)), before))
      .toBe(false);

    // Without its line the frame is gone from the label.
    await tool(page, 'stroke').click();
    const strokeOn = page.getByRole('checkbox', { name: t('editor:shapeToolbar.strokeOn') });
    await expect(strokeOn).toBeChecked();
    await strokeOn.uncheck();
    await expect(field(page, 'strokeColor')).toBeDisabled();

    await toolbar(page)
      .getByRole('button', { name: t('editor:useAsBackground') })
      .click();
    await openProperties(page);
    await expect(field(page, 'x')).toHaveValue('-3');
  });

  test('a line has no fill, and its line can not be switched off', async ({ page }) => {
    await classic(page);
    // The short rule under the estate's name.
    await clickAt(page, 45, 23.5);
    await expect(toolbar(page)).toBeVisible();
    await expect(tool(page, 'fill')).toHaveCount(0);
    await tool(page, 'stroke').click();
    await expect(field(page, 'strokeWidth')).toHaveValue('0.4');
    await expect(
      page.getByRole('checkbox', { name: t('editor:shapeToolbar.strokeOn') }),
    ).toHaveCount(0);
  });
});

test.describe('the properties behind the "Position" button', () => {
  const properties = (page: Page) => page.getByRole('region', { name: t('editor:properties') });
  const positionButton = (page: Page) =>
    page.getByRole('button', { name: t('editor:position'), exact: true });
  const closeButton = (page: Page) =>
    properties(page).getByRole('button', { name: t('editor:closeProperties'), exact: true });

  test('hidden at first; "Position" opens them below the layers, the cross closes them', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: t('editor:addText') }).click();
    await expect(page.getByRole('toolbar', { name: t('editor:textToolbar.label') })).toBeVisible();
    await expect(properties(page)).toHaveCount(0);

    await expect(positionButton(page)).toHaveAttribute('aria-expanded', 'false');
    await positionButton(page).click();
    await expect(positionButton(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(properties(page)).toBeVisible();
    // Named "Position", like its button; the text itself is typed on the label.
    await expect(
      properties(page).getByRole('heading', { name: t('editor:properties'), exact: true }),
    ).toHaveText('Position');
    await expect(properties(page).getByLabel(t('editor:fields.text'), { exact: true })).toHaveCount(
      0,
    );
    await expect(properties(page).getByLabel(t('editor:fields.x'), { exact: true })).toBeVisible();

    // In the left column, just below the layers, and never wider than it.
    const layersBox = await page.locator('.editor-layers-area .layers-panel').boundingBox();
    const panelBox = await properties(page).boundingBox();
    const canvasBox = await page.getByTestId('label-canvas').boundingBox();
    if (!layersBox || !panelBox || !canvasBox) throw new Error('not visible');
    expect(panelBox.y).toBeGreaterThanOrEqual(layersBox.y + layersBox.height);
    expect(panelBox.y).toBeLessThan(layersBox.y + layersBox.height + 40);
    expect(panelBox.x + panelBox.width).toBeLessThan(canvasBox.x);

    // The fields work there.
    await field(page, 'x').fill('12');
    await field(page, 'x').press('Enter');
    await expect(field(page, 'x')).toHaveValue('12');

    // The cross closes them, and the focus goes back to "Position".
    await closeButton(page).click();
    await expect(properties(page)).toHaveCount(0);
    await expect(positionButton(page)).toBeFocused();
    await expect(positionButton(page)).toHaveAttribute('aria-expanded', 'false');
  });

  test('they stay open for another element, and close when the selection ends', async ({
    page,
  }) => {
    await page.goto('/');
    await openTemplates(page);
    await page
      .getByRole('button', { name: t('templates:templateNames.classic'), exact: true })
      .click();
    await openLayers(page);
    await layers(page).getByRole('button').first().click();
    await positionButton(page).click();
    await expect(properties(page)).toBeVisible();
    const firstX = await readMm(page, 'x');

    // Another element (a shape, with its own toolbar): the properties follow it.
    await layers(page).getByRole('button').last().click();
    await expect(properties(page)).toBeVisible();
    await expect.poll(() => readMm(page, 'x')).not.toBe(firstX);
    await expect(positionButton(page)).toHaveAttribute('aria-expanded', 'true');

    // A click elsewhere ends the selection; the next one starts with them hidden.
    await page.getByTestId('bottle-preview').click();
    await expect(properties(page)).toHaveCount(0);
    await layers(page).getByRole('button').first().click();
    await expect(positionButton(page)).toBeVisible();
    await expect(properties(page)).toHaveCount(0);
  });

  test('every toolbar has "Position": texts, shapes, graphics and photos', async ({ page }) => {
    await page.goto('/');
    await openTemplates(page);
    await page
      .getByRole('button', { name: t('templates:templateNames.classic'), exact: true })
      .click();
    await openLayers(page);
    for (const toolbarName of ['editor:textToolbar.label', 'editor:shapeToolbar.label']) {
      const index = toolbarName.startsWith('editor:text') ? 0 : -1;
      await layers(page).getByRole('button').nth(index).click();
      const toolbar = page.getByRole('toolbar', { name: t(toolbarName) });
      await expect(
        toolbar.getByRole('button', { name: t('editor:position'), exact: true }),
      ).toBeVisible();
    }
    await uploadPhoto(page, 400, 300);
    await expect(
      page
        .getByRole('toolbar', { name: t('editor:objectToolbar.photo') })
        .getByRole('button', { name: t('editor:position'), exact: true }),
    ).toBeVisible();
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('they open below the label', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('button', { name: t('editor:addText') }).click();
      await positionButton(page).click();
      await expect(properties(page)).toBeVisible();
      const panelBox = await properties(page).boundingBox();
      const canvasBox = await page.getByTestId('label-canvas').boundingBox();
      if (!panelBox || !canvasBox) throw new Error('not visible');
      expect(panelBox.y).toBeGreaterThanOrEqual(canvasBox.y + canvasBox.height);
    });
  });
});

test.describe("the editor's toolbar: adding on the left, undo and redo, as icons", () => {
  const photoBlock = (page: Page) => page.getByRole('region', { name: t('editor:photo.title') });

  test('Templates, Text, Graphics, Photo, Undo, Redo: pictures, their names as tooltips', async ({
    page,
  }) => {
    await page.goto('/');
    const buttons = page.locator('.editor-toolbar button');
    const names = [
      t('templates:title'),
      t('editor:addText'),
      t('editor:graphics.title'),
      t('editor:photo.title'),
      t('editor:undo'),
      t('editor:redo'),
    ];
    await expect(buttons).toHaveCount(names.length);
    for (const [index, name] of names.entries()) {
      const button = buttons.nth(index);
      await expect(button).toHaveAccessibleName(name);
      await expect(button).toHaveAttribute('data-tooltip', name);
      // A picture, no text.
      await expect(button.locator('svg')).toHaveCount(1);
      expect((await button.innerText()).trim()).toBe('');
    }
    // "Delete" is in the selected element's toolbar now.
    await expect(
      page.locator('.editor-toolbar').getByRole('button', { name: t('editor:delete') }),
    ).toHaveCount(0);
  });

  test('"Delete" in the toolbar over the label removes the element; undo brings it back', async ({
    page,
  }) => {
    await page.goto('/');
    await openLayers(page);
    await page.getByRole('button', { name: t('editor:addText') }).click();
    const toolbar = page.getByRole('toolbar', { name: t('editor:textToolbar.label') });
    const remove = toolbar.getByRole('button', { name: t('editor:delete'), exact: true });
    await expect(remove).toHaveAttribute('data-tooltip', t('editor:delete'));
    await remove.click();
    await expect(layers(page).getByRole('button')).toHaveCount(0);
    await expect(toolbar).toBeHidden();
    await page.getByRole('button', { name: t('editor:undo') }).click();
    await expect(layers(page).getByRole('button')).toHaveCount(1);

    // Shapes, graphics and photos have it too.
    await openTemplates(page);
    await page
      .getByRole('button', { name: t('templates:templateNames.classic'), exact: true })
      .click();
    await layers(page).getByRole('button').last().click();
    await expect(
      page
        .getByRole('toolbar', { name: t('editor:shapeToolbar.label') })
        .getByRole('button', { name: t('editor:delete'), exact: true }),
    ).toBeVisible();
  });

  test('"Photo" opens the photo block below the layers, with a button of its own', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(photoBlock(page)).toHaveCount(0);
    const photoButton = page.getByRole('button', { name: t('editor:photo.title'), exact: true });
    await photoButton.click();
    await expect(photoButton).toHaveAttribute('aria-expanded', 'true');
    await expect(photoBlock(page)).toBeVisible();
    await expect(photoBlock(page)).toBeFocused();
    const layersBox = await page.locator('.editor-layers-area .layers-panel').boundingBox();
    const blockBox = await photoBlock(page).boundingBox();
    if (!layersBox || !blockBox) throw new Error('not visible');
    expect(blockBox.y).toBeGreaterThanOrEqual(layersBox.y + layersBox.height);

    // The app's own button, in the page's language, instead of the browser's file field.
    await expect(
      photoBlock(page).getByRole('button', { name: t('upload:choose'), exact: true }),
    ).toBeVisible();
    await expect(page.locator(IMAGE_INPUT)).toBeHidden();

    // A photo chosen there lands on the label; the block stays open with its status.
    await uploadPhoto(page, 800, 600);
    await expect(
      page.getByRole('toolbar', { name: t('editor:objectToolbar.photo') }),
    ).toBeVisible();
    await expect(photoBlock(page).getByTestId('upload-preview')).toBeVisible();

    // One block at a time: "Graphics" takes its place; the cross closes the block.
    await page.getByRole('button', { name: t('editor:graphics.title'), exact: true }).click();
    await expect(photoBlock(page)).toHaveCount(0);
    await photoButton.click();
    await photoBlock(page)
      .getByRole('button', { name: t('editor:photo.close'), exact: true })
      .click();
    await expect(photoBlock(page)).toHaveCount(0);
    await expect(photoButton).toBeFocused();
  });
});

test.describe('tooltips of our own for the picture buttons', () => {
  const tooltip = (page: Page) => page.locator('.editor-tooltip');

  test('a mouse over a button shows its name below it, soon; moving away hides it', async ({
    page,
  }) => {
    await page.goto('/');
    // "Soon" is measured on a page that is ready: while the 3D preview still loads, a slow test
    // machine can be too busy to run any timer on time (it was on GitHub, for seconds).
    await expect(page.getByTestId('bottle-preview')).toHaveAttribute('data-mode', /3d|flat/, {
      timeout: 20_000,
    });
    const graphics = page.getByRole('button', { name: t('editor:graphics.title'), exact: true });
    await graphics.hover();
    await expect(tooltip(page)).toHaveText(t('editor:graphics.title'), { timeout: 1000 });
    const buttonBox = await graphics.boundingBox();
    const tipBox = await tooltip(page).boundingBox();
    if (!buttonBox || !tipBox) throw new Error('not visible');
    expect(tipBox.y).toBeGreaterThanOrEqual(buttonBox.y + buttonBox.height);
    expect(
      Math.abs(tipBox.x + tipBox.width / 2 - (buttonBox.x + buttonBox.width / 2)),
    ).toBeLessThan(2);
    // No second, browser tooltip on top of it.
    await expect(graphics).not.toHaveAttribute('title');

    await page.mouse.move(5, 5);
    await expect(tooltip(page)).toBeHidden();

    // The text toolbar's buttons too: "Bold" for its "B".
    await page.getByRole('button', { name: t('editor:addText') }).click();
    await page
      .getByRole('toolbar', { name: t('editor:textToolbar.label') })
      .getByRole('button', { name: t('editor:fields.bold') })
      .hover();
    await expect(tooltip(page)).toHaveText(t('editor:fields.bold'), { timeout: 1000 });
  });

  test('with the keyboard it shows on focus; Escape hides it', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: t('editor:addText') }).focus();
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('button', { name: t('editor:graphics.title'), exact: true }),
    ).toBeFocused();
    await expect(tooltip(page)).toHaveText(t('editor:graphics.title'));
    await page.keyboard.press('Escape');
    await expect(tooltip(page)).toBeHidden();
    await page.keyboard.press('Tab');
    await expect(tooltip(page)).toHaveText(t('editor:photo.title'));
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('a tap does not leave a tooltip behind', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('button', { name: t('editor:graphics.title'), exact: true }).tap();
      await expect(page.getByRole('region', { name: t('editor:graphics.title') })).toBeVisible();
      await expect(tooltip(page)).toBeHidden();
    });
  });
});

test.describe('tips, templates as a block, more room for the label', () => {
  const templatesBlock = (page: Page) =>
    page.getByRole('region', { name: t('templates:title'), exact: true });
  const templatesButton = (page: Page) =>
    page
      .locator('.editor-toolbar')
      .getByRole('button', { name: t('templates:title'), exact: true });

  test('the help under the label is behind "Tips", and still describes the label', async ({
    page,
  }) => {
    await page.goto('/');
    const canvas = page.getByTestId('label-canvas');
    const help = page.getByText(t('editor:canvasHelp'));
    const tips = page.getByRole('button', { name: t('editor:tips'), exact: true });
    await expect(help).toBeHidden();
    await expect(tips).toHaveAttribute('aria-expanded', 'false');
    // Below the label.
    const canvasBox = await canvas.boundingBox();
    const tipsBox = await tips.boundingBox();
    if (!canvasBox || !tipsBox) throw new Error('not visible');
    expect(tipsBox.y).toBeGreaterThanOrEqual(canvasBox.y + canvasBox.height);
    // At the label's left edge.
    expect(Math.abs(tipsBox.x - canvasBox.x)).toBeLessThan(2);
    // Screen readers still get it as the label's description.
    await expect(canvas).toHaveAccessibleDescription(t('editor:canvasHelp'));

    await tips.click();
    await expect(help).toBeVisible();
    await expect(tips).toHaveAttribute('aria-expanded', 'true');
    await tips.click();
    await expect(help).toBeHidden();
  });

  test('"Templates and bottle" opens a block below the layers; closed at first', async ({
    page,
  }) => {
    await page.goto('/');
    // Not in the right column any more, and closed at first.
    await expect(page.getByRole('group', { name: t('templates:templates') })).toHaveCount(0);
    const button = templatesButton(page);
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await button.click();
    const block = templatesBlock(page);
    await expect(block).toBeVisible();
    await expect(block).toBeFocused();
    await expect(
      page.locator('.editor-panel').getByRole('group', { name: t('templates:templates') }),
    ).toHaveCount(0);

    // In the left column, below the layers, left of the label.
    const layersBox = await page.locator('.editor-layers-area').boundingBox();
    const blockBox = await block.boundingBox();
    const canvasBox = await page.getByTestId('label-canvas').boundingBox();
    if (!layersBox || !blockBox || !canvasBox) throw new Error('not visible');
    expect(blockBox.y).toBeGreaterThan(layersBox.y + layersBox.height - 1);
    expect(blockBox.x + blockBox.width).toBeLessThanOrEqual(canvasBox.x);

    // A template and a bottle apply; the block stays open to try the next.
    const classic = block.getByRole('button', {
      name: t('templates:templateNames.classic'),
      exact: true,
    });
    await classic.click();
    await expect(classic).toHaveAttribute('aria-pressed', 'true');
    const schlegel = block.getByRole('button', {
      name: t('templates:bottleNames.schlegel-750'),
      exact: true,
    });
    await schlegel.click();
    await expect(schlegel).toHaveAttribute('aria-pressed', 'true');
    await expect(block).toBeVisible();

    // "Graphics" takes its place, and the other way round.
    const graphics = page.getByRole('button', { name: t('editor:graphics.title'), exact: true });
    await graphics.click();
    await expect(block).toBeHidden();
    await button.click();
    await expect(block).toBeVisible();
    await expect(page.getByRole('region', { name: t('editor:graphics.title') })).toBeHidden();

    // The cross closes it and gives the focus back to the button; Escape too.
    await block.getByRole('button', { name: t('templates:close'), exact: true }).click();
    await expect(block).toBeHidden();
    await expect(button).toBeFocused();
    await button.click();
    await page.keyboard.press('Escape');
    await expect(block).toBeHidden();
  });

  test.describe('on a laptop screen (1280 × 800)', () => {
    test.use({ viewport: { width: 1280, height: 800 } });

    test('the label is larger: the preview is above the right column; it fits the window', async ({
      page,
    }) => {
      await page.goto('/');
      const label = await page.getByTestId('label-canvas').boundingBox();
      const preview = await page.locator('.editor-preview').boundingBox();
      const panel = await page.locator('.editor-panel').boundingBox();
      if (!label || !preview || !panel) throw new Error('not visible');
      // It was about 400 px wide next to a column of its own for the preview.
      expect(label.width).toBeGreaterThan(460);
      expect(Math.abs(preview.x - panel.x)).toBeLessThan(2);
      expect(preview.y + preview.height).toBeLessThanOrEqual(panel.y);
      expect(preview.x).toBeGreaterThanOrEqual(label.x + label.width);
      // The whole label fits in the window, without scrolling.
      expect(label.y + label.height).toBeLessThanOrEqual(800);
    });
  });
});

test.describe("photo spots: a template leaves a photo's place for the buyer's own", () => {
  /** A label with one empty, arch-shaped photo spot (and a text). */
  const spotDesign = (clip = 'arch') =>
    JSON.stringify({
      ...createEmptyDesign(),
      elements: [
        {
          id: 'spot',
          type: 'image',
          x: 20,
          y: 15,
          width: 50,
          height: 70,
          rotation: 0,
          opacity: 1,
          assetId: null,
          style: { fit: 'cover', clip },
        },
      ],
    });
  const openSpotDesign = async (page: Page) => {
    await chooseFile(page, DESIGN_INPUT, 'spot.json', 'application/json', { text: spotDesign() });
    await openLayers(page);
    await expect(layers(page).getByRole('button')).toHaveCount(1);
  };
  const layerButton = (page: Page, name: string) =>
    layers(page).getByRole('button', { name, exact: true });
  const photoToolbar = (page: Page) =>
    page.getByRole('toolbar', { name: t('editor:objectToolbar.photo') });
  const spotButton = (page: Page, key: 'add' | 'replace' | 'remove') =>
    photoToolbar(page).getByRole('button', { name: t(`editor:photoSpot.${key}`), exact: true });
  /** The window to choose the photo's part (it opens after every photo for a spot). */
  const cropWindow = (page: Page) =>
    page.getByRole('dialog', { name: t('editor:photoCrop.title') });
  const cropButton = (page: Page, key: 'cropApply' | 'cropCancel' | 'cropTurn90') =>
    cropWindow(page).getByRole('button', { name: t(`editor:collar.${key}`), exact: true });
  const applyCrop = async (page: Page) => {
    await cropButton(page, 'cropApply').click();
    await expect(cropWindow(page)).toHaveCount(0);
  };
  /** "Add photo": the "Your photo" block opens with its photo field, for this spot. */
  const openSpotUpload = async (page: Page) => {
    await spotButton(page, 'add').click();
    const block = page.getByRole('region', { name: t('editor:photoSpot.title') });
    await expect(block.locator(IMAGE_INPUT)).toBeAttached();
    return block;
  };

  test('empty, it shows a placeholder and "Add photo"; the photo fills it in its place and outline; undo empties it', async ({
    page,
  }) => {
    await page.goto('/');
    const canvas = page.getByTestId('label-canvas');
    const blank = await screenshotBytes(canvas);
    await openSpotDesign(page);
    // The placeholder ("Your photo") is drawn in the editor.
    await expect.poll(async () => sameBytes(await screenshotBytes(canvas), blank)).toBe(false);
    await layerButton(page, t('editor:photoSpotLayer')).click();
    await expect(spotButton(page, 'add')).toBeVisible();
    // Nothing to style or to replace yet.
    await expect(spotButton(page, 'replace')).toBeHidden();

    await expect(await openSpotUpload(page)).toBeVisible();
    const empty = await screenshotBytes(canvas);
    await uploadPhoto(page, 1200, 800);
    // First the part to use; nothing is on the label until "Apply".
    await expect(cropWindow(page)).toBeVisible();
    await expect(layerButton(page, t('editor:photoSpotLayer'))).toBeVisible();
    await applyCrop(page);
    // The spot now shows the photo: still one element, in the same place and size.
    await expect(layerButton(page, t('editor:imageLayer'))).toBeVisible();
    await expect(layers(page).getByRole('button')).toHaveCount(1);
    await expect.poll(async () => sameBytes(await screenshotBytes(canvas), empty)).toBe(false);
    await openProperties(page);
    expect(await readMm(page, 'x')).toBe(20);
    expect(await readMm(page, 'y')).toBe(15);
    expect(await readMm(page, 'width')).toBe(50);
    expect(await readMm(page, 'height')).toBe(70);
    await expect(spotButton(page, 'replace')).toBeVisible();

    await page.getByRole('button', { name: t('editor:undo') }).click();
    await expect(layerButton(page, t('editor:photoSpotLayer'))).toBeVisible();
  });

  test('"Remove photo" empties a photo and keeps its place: the spot can be filled again', async ({
    page,
  }) => {
    await page.goto('/');
    await openSpotDesign(page);
    await layerButton(page, t('editor:photoSpotLayer')).click();
    await openSpotUpload(page);
    await uploadPhoto(page, 800, 1200);
    await applyCrop(page);
    await expect(layerButton(page, t('editor:imageLayer'))).toBeVisible();
    await spotButton(page, 'remove').click();
    await expect(layerButton(page, t('editor:photoSpotLayer'))).toBeVisible();
    await expect(layers(page).getByRole('button')).toHaveCount(1);
    // Filled again, still in its place ("Apply" closed the "Your photo" block).
    await openSpotUpload(page);
    await uploadPhoto(page, 1200, 800);
    await applyCrop(page);
    await expect(layerButton(page, t('editor:imageLayer'))).toBeVisible();
    await expect(layers(page).getByRole('button')).toHaveCount(1);
  });

  test('a click on the empty spot opens the file window; dragging it does not', async ({
    page,
  }) => {
    await page.goto('/');
    await openSpotDesign(page);
    let choosers = 0;
    page.on('filechooser', () => choosers++);
    const { x, y } = await screenPoint(page, 45, 50);

    // Dragged: it only moves.
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 30, y + 30, { steps: 5 });
    await page.mouse.move(x + 15, y + 15, { steps: 5 });
    await page.mouse.up();
    await expect(spotButton(page, 'add')).toBeVisible();
    await expect(page.getByRole('region', { name: t('editor:photoSpot.title') })).toHaveCount(0);

    // A hand over the spot, as over a button; none beside it.
    const cursorAt = async (point: { x: number; y: number }) => {
      await page.mouse.move(point.x, point.y);
      return page.evaluate(({ x, y }) => {
        const target = document.elementFromPoint(x, y);
        return target ? getComputedStyle(target).cursor : '';
      }, point);
    };
    const beside = await screenPoint(page, 10, 50);
    await expect.poll(() => cursorAt({ x, y })).toBe('pointer');
    await expect.poll(() => cursorAt(beside)).toBe('auto');

    for (const opened of [1, 2]) {
      // Closed without a photo, the next click opens it again.
      const chooser = page.waitForEvent('filechooser');
      await page.mouse.click(x, y);
      expect((await chooser).isMultiple()).toBe(false);
      await expect.poll(() => choosers).toBe(opened);
    }
    // By keyboard: Enter on the selected spot.
    await page.getByTestId('label-canvas').focus();
    const chooser = page.waitForEvent('filechooser');
    await page.keyboard.press('Enter');
    const photo = await page.evaluate(async () => {
      const canvas = new OffscreenCanvas(1200, 800);
      canvas.getContext('2d')?.fillRect(0, 0, 600, 800);
      return [...new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())];
    });
    await (
      await chooser
    ).setFiles({
      name: 'photo.png',
      mimeType: 'image/png',
      buffer: Buffer.from(photo),
    });
    await applyCrop(page);
    await expect(layerButton(page, t('editor:imageLayer'))).toBeVisible();
    // The label has the focus again.
    await expect(page.getByTestId('label-canvas')).toBeFocused();
    expect(choosers).toBe(3);

    // A click on a photo does not ask for another one, and the hand is gone.
    await expect.poll(() => cursorAt({ x: x + 15, y: y + 15 })).toBe('auto');
    await page.mouse.click(x + 15, y + 15);
    await expect(spotButton(page, 'replace')).toBeVisible();
    await expect(page.getByRole('region', { name: t('editor:photoSpot.title') })).toHaveCount(0);
    expect(choosers).toBe(3);
  });

  test("the shopper chooses the photo's part; it is cut to the spot, and can be adjusted later", async ({
    page,
  }) => {
    await captureDownloads(page);
    await page.goto('/');
    await openSpotDesign(page);
    await layerButton(page, t('editor:photoSpotLayer')).click();
    const canvas = page.getByTestId('label-canvas');
    const empty = await screenshotBytes(canvas);

    // "Cancel" changes nothing.
    await openSpotUpload(page);
    await uploadPhoto(page, 2400, 1200);
    await cropButton(page, 'cropCancel').click();
    await expect(cropWindow(page)).toHaveCount(0);
    await expect(layerButton(page, t('editor:photoSpotLayer'))).toBeVisible();
    // Neither does Escape.
    await uploadPhoto(page, 2400, 1200);
    await expect(cropWindow(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(cropWindow(page)).toHaveCount(0);
    await expect(layerButton(page, t('editor:photoSpotLayer'))).toBeVisible();

    await uploadPhoto(page, 2400, 1200);
    const photo = cropWindow(page).getByRole('application', { name: t('editor:photoCrop.canvas') });
    await expect(cropButton(page, 'cropApply')).toBeEnabled();
    await expect(photo).toBeFocused();
    // "Apply" is in view, also on a low screen.
    const screen = page.viewportSize();
    await page.setViewportSize({ width: 360, height: 560 });
    await expect(cropButton(page, 'cropApply')).toBeInViewport({ ratio: 1 });
    if (screen) await page.setViewportSize(screen);
    const start = await screenshotBytes(photo);
    // Dragged all the way: the photo's left end. The arrow keys move the photo, not the spot.
    const box = await photo.boundingBox();
    if (!box) throw new Error('no crop window');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 3, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => sameBytes(await screenshotBytes(photo), start)).toBe(false);
    await page.keyboard.press('ArrowLeft');
    await applyCrop(page);
    await expect.poll(async () => sameBytes(await screenshotBytes(canvas), empty)).toBe(false);
    await openProperties(page);
    expect(await readMm(page, 'x')).toBe(20);

    // The design has only the cut picture, in the spot's shape (50 × 70 mm at 300 dpi).
    const savedPicture = async () => {
      const { bytes } = await download(page, t('design:save'));
      const saved = JSON.parse(new TextDecoder().decode(bytes)) as {
        assets: Record<string, { dataUrl: string }>;
      };
      const pictures = Object.values(saved.assets);
      expect(pictures).toHaveLength(1);
      return pictures[0]?.dataUrl ?? '';
    };
    const sizeOf = (picture: string) =>
      page.evaluate(async (url) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      }, picture);
    const first = await savedPicture();
    expect(await sizeOf(first)).toEqual([591, 827]);

    // "Adjust photo": all of the photo is still there, from where it was left. (The click on
    // "Save design" ended the selection.)
    await layerButton(page, t('editor:imageLayer')).click();
    await photoToolbar(page)
      .getByRole('button', { name: t('editor:photoSpot.adjust'), exact: true })
      .click();
    await expect(cropButton(page, 'cropApply')).toBeEnabled();
    await cropWindow(page).getByLabel(t('editor:collar.cropZoom')).fill('1.2');
    await applyCrop(page);
    const adjusted = await savedPicture();
    expect(adjusted).not.toBe(first);
    // Cut from the whole photo, not from the cut picture: it has the pixels for 300 dpi.
    expect(await sizeOf(adjusted)).toEqual([591, 827]);
    // One undo step.
    await page.getByRole('button', { name: t('editor:undo') }).click();
    expect(await savedPicture()).toBe(first);
  });

  test("a photo's outline: rectangle, rounded corners, oval or arch; each one undo step", async ({
    page,
  }) => {
    await page.goto('/');
    await uploadPhoto(page, 1200, 800);
    await openLayers(page);
    await layerButton(page, t('editor:imageLayer')).click();
    const canvas = page.getByTestId('label-canvas');
    const shapeButton = photoToolbar(page).getByRole('button', {
      name: t('editor:objectToolbar.clip'),
      exact: true,
    });
    await shapeButton.click();
    const choice = (key: string) =>
      photoToolbar(page).getByRole('radio', { name: t(`editor:objectToolbar.clips.${key}`) });
    await expect(choice('rect')).toBeChecked();
    for (const key of ['rounded', 'ellipse', 'arch']) {
      const before = await screenshotBytes(canvas);
      await choice(key).check();
      await expect.poll(async () => sameBytes(await screenshotBytes(canvas), before)).toBe(false);
    }
    await page.getByRole('button', { name: t('editor:undo') }).click();
    await shapeButton.click();
    await expect(choice('ellipse')).toBeChecked();
  });
});
