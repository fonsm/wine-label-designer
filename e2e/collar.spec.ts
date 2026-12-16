// The collar label (neck band): off by default, switched on in one click with the label's text
// and colour, its text and colour editable; the rest of the editor stays as it was.
import { expect, test, type Page } from './fixtures';
import { createI18n } from '../src/i18n';
import {
  DESIGN_INPUT,
  captureDownloads,
  chooseFile,
  download,
  openTemplates,
  sameBytes,
  screenshotBytes,
} from './helpers';
import classicTemplate from '../src/templates/data/templates/classic.json' with { type: 'json' };
import { inspectPdf } from '../src/export/testing/inspectPdf';
import { PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream } from 'pdf-lib';
import { collarSheet } from '../src/collar/sheet';
import { bottleShape } from '../src/templates/bottleCatalog';

const { t } = createI18n('en');

const templates = (page: Page) => page.getByRole('group', { name: t('templates:templates') });
const collarSection = (page: Page) => page.getByRole('region', { name: t('editor:collar.title') });
const collarSwitch = (page: Page) =>
  collarSection(page).getByRole('checkbox', { name: t('editor:collar.enable') });
const collarText = (page: Page) =>
  collarSection(page).getByRole('textbox', { name: t('editor:collar.text') });
const collarColor = (page: Page) => collarSection(page).getByLabel(t('editor:collar.background'));

test.beforeEach(async ({ page }) => {
  await captureDownloads(page);
  await page.goto('/');
  await expect(page.getByTestId('bottle-preview')).toHaveAttribute('data-mode', /3d|flat/, {
    timeout: 20_000,
  });
  // Templates and bottles: closed by default, in the left column (2026-12-16).
  await openTemplates(page);
});

test('is off by default and shows only its switch', async ({ page }) => {
  await expect(collarSection(page)).toBeVisible();
  await expect(collarSwitch(page)).not.toBeChecked();
  await expect(collarText(page)).toHaveCount(0);
  await expect(collarColor(page)).toHaveCount(0);
});

test("switched on, starts with the label's first text and background colour", async ({ page }) => {
  await templates(page)
    .getByRole('button', { name: t('templates:templateNames.elegant') })
    .click();
  await collarSwitch(page).check();
  await expect(collarText(page)).toHaveValue('Grauburgunder');
  await expect(collarColor(page)).toHaveValue('#1d1a2b');
});

test('the text and colour can be changed, undone, and the collar switched off again', async ({
  page,
}) => {
  await templates(page)
    .getByRole('button', { name: t('templates:templateNames.classic') })
    .click();
  await collarSwitch(page).check();
  await collarText(page).fill('Cuvée Anna');
  await collarColor(page).fill('#7b1e3a');
  await expect(collarText(page)).toHaveValue('Cuvée Anna');

  await page.getByRole('button', { name: t('editor:undo') }).click();
  await expect(collarColor(page)).toHaveValue('#ffffff');
  await expect(collarText(page)).toHaveValue('Cuvée Anna');

  await collarSwitch(page).uncheck();
  await expect(collarText(page)).toHaveCount(0);
  // Switched on again: what was typed is still there.
  await collarSwitch(page).check();
  await expect(collarText(page)).toHaveValue('Cuvée Anna');
});

test('shows the collar on the bottle in the preview, and hides it when switched off', async ({
  page,
}) => {
  const preview = page.getByTestId('bottle-preview');
  const canvas = preview.getByRole('img', { name: t('preview:canvasLabel') });
  const revision = async () => Number((await preview.getAttribute('data-revision')) ?? '0');
  await expect.poll(revision).toBeGreaterThan(0);
  const before = await screenshotBytes(canvas);

  const shown = await revision();
  await collarSwitch(page).check();
  await expect.poll(revision).toBeGreaterThan(shown);
  const withCollar = await screenshotBytes(canvas);
  expect(sameBytes(withCollar, before)).toBe(false);

  const shownWithCollar = await revision();
  await collarSwitch(page).uncheck();
  await expect.poll(revision).toBeGreaterThan(shownWithCollar);
  // A 3D picture is not always identical to the byte: it is enough that the collar is gone.
  expect(sameBytes(await screenshotBytes(canvas), withCollar)).toBe(false);
});

test('the label PDF has the collar on page 2, cut to its shape', async ({ page }) => {
  await page
    .getByRole('group', { name: t('templates:bottles') })
    .getByRole('button', {
      name: t('templates:bottleNames.champagne-750'),
    })
    .click();
  await templates(page)
    .getByRole('button', { name: t('templates:templateNames.classic') })
    .click();
  await collarSwitch(page).check();
  // Print-shop layout with bleed, as the shop's order uses.
  await page.getByRole('radio', { name: t('export:layout.shop') }).check();
  const pages = await inspectPdf((await download(page, t('export:download'))).bytes);
  expect(pages).toHaveLength(2);
  const collar = pages[1];
  expect(collar?.images).toHaveLength(1);
  // The curved band of the Champagne bottle: wider than tall, about the neck's circumference.
  expect(collar?.widthMm).toBeGreaterThan(120);
  expect(collar?.heightMm).toBeLessThan(collar?.widthMm ?? 0);

  // Switched off: one page, as before.
  await collarSwitch(page).uncheck();
  expect(await inspectPdf((await download(page, t('export:download'))).bytes)).toHaveLength(1);
});

/**
 * A design whose collar uses a collar template: a red bar on a cream band. Saved as version 7
 * (a front area and a separate seal), so it is converted onto the collar sheet when opened.
 */
function withCollarTemplate(bottleId: string) {
  return {
    ...classicTemplate,
    schemaVersion: 7,
    bottleId,
    collar: {
      enabled: true,
      text: '',
      background: '#f2ede4',
      template: {
        id: 'red-bar',
        seal: null,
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
            style: { fill: '#ff0000', stroke: null, strokeWidthMm: 0, cornerRadiusMm: 0 },
          },
        ],
      },
    },
  };
}

/** How many clearly red pixels the bottle preview shows (from a screenshot: WebGL keeps none). */
async function redPixels(page: Page) {
  const canvas = page
    .getByTestId('bottle-preview')
    .getByRole('img', { name: t('preview:canvasLabel') });
  const png = await screenshotBytes(canvas);
  const base64 = btoa(String.fromCharCode(...png));
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const copy = document.createElement('canvas');
    copy.width = image.width;
    copy.height = image.height;
    const context = copy.getContext('2d');
    if (!context) return 0;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, copy.width, copy.height).data;
    let red = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if ((pixels[i] ?? 0) > 150 && (pixels[i + 1] ?? 0) < 80 && (pixels[i + 2] ?? 0) < 80) red++;
    }
    return red;
  }, base64);
}

for (const bottleId of ['champagne-750', 'schlegel-750']) {
  test(`a collar template is drawn on the collar, in 3D and on page 2 of the PDF (${bottleId})`, async ({
    page,
  }) => {
    const preview = page.getByTestId('bottle-preview');
    await chooseFile(page, DESIGN_INPUT, 'collar.json', 'application/json', {
      text: JSON.stringify({ ...withCollarTemplate(bottleId), schemaVersion: 6 }),
    });
    await expect(preview).toHaveAttribute('data-bottle', bottleId);
    // The collar is drawn in 3D only (the flat fallback shows no collar): wait for 3D, so a
    // fallback on a slow machine shows as such, not as missing red.
    await expect(preview).toHaveAttribute('data-mode', '3d', { timeout: 20_000 });
    // The template's red bar is on the front of the collar (the label itself has no red).
    await expect.poll(() => redPixels(page), { timeout: 15_000 }).toBeGreaterThan(50);

    await page.getByRole('radio', { name: t('export:layout.shop') }).check();
    const { bytes } = await download(page, t('export:download'));
    const pages = await inspectPdf(bytes);
    expect(pages).toHaveLength(2);
    expect(pages[1]?.images).toHaveLength(1);
  });
}

/** The same design with a seal on the band: a red disc on the seal's middle. */
function withSeal(bottleId: string) {
  const design = withCollarTemplate(bottleId);
  return {
    ...design,
    collar: {
      ...design.collar,
      template: {
        ...design.collar.template,
        seal: {
          diameterMm: 36,
          photo: false,
          elements: [
            {
              id: 'disc',
              type: 'shape',
              shape: 'ellipse',
              x: 8,
              y: 8,
              width: 20,
              height: 20,
              rotation: 0,
              opacity: 1,
              style: { fill: '#ff0000', stroke: null, strokeWidthMm: 0, cornerRadiusMm: 0 },
            },
          ],
        },
      },
    },
  };
}

for (const bottleId of ['champagne-750', 'schlegel-750']) {
  test(`a seal on the band: on page 2 of the PDF, cut out with it (${bottleId})`, async ({
    page,
  }) => {
    const page2 = async (design: unknown) => {
      await chooseFile(page, DESIGN_INPUT, 'collar.json', 'application/json', {
        text: JSON.stringify(design),
      });
      await expect(page.getByTestId('bottle-preview')).toHaveAttribute('data-bottle', bottleId);
      await page.getByRole('radio', { name: t('export:layout.shop') }).check();
      const pages = await inspectPdf((await download(page, t('export:download'))).bytes);
      expect(pages).toHaveLength(2);
      return pages[1];
    };
    const plain = await page2(withCollarTemplate(bottleId));
    const sealed = await page2(withSeal(bottleId));
    // Same width; taller by the seal's part below the band (half a band height; the part above
    // makes a cone's shape no taller, as its band's ends hang higher than its middle).
    expect(sealed?.widthMm).toBeCloseTo(plain?.widthMm ?? 0, 1);
    expect((sealed?.heightMm ?? 0) - (plain?.heightMm ?? 0)).toBeGreaterThan(7);
    // The die line: one closed path around band and seal, longer than the band's alone (the
    // circle's arcs above and below the band replace straight pieces of its edges).
    const length = (path: { points: [number, number][] } | undefined) =>
      (path?.points ?? []).reduce((sum, point, index, all) => {
        const previous = all[index - 1];
        return previous ? sum + Math.hypot(point[0] - previous[0], point[1] - previous[1]) : sum;
      }, 0);
    const dieLine = (inspected: typeof plain) =>
      [...(inspected?.paths ?? [])].sort((a, b) => b.points.length - a.points.length)[0];
    expect(length(dieLine(sealed))).toBeGreaterThan(length(dieLine(plain)) + 5);
    // The picture now covers the seal too.
    expect(sealed?.images[0]?.heightMm).toBeGreaterThan((plain?.images[0]?.heightMm ?? 0) + 7);
  });
}

test('the seal shows on the band on the 3D bottle', async ({ page }) => {
  const preview = page.getByTestId('bottle-preview');
  const open = async (design: unknown) => {
    await chooseFile(page, DESIGN_INPUT, 'collar.json', 'application/json', {
      text: JSON.stringify(design),
    });
    await expect(preview).toHaveAttribute('data-bottle', 'champagne-750');
    // The collar is drawn in 3D only (the flat fallback shows no collar): wait for 3D, so a
    // fallback on a slow machine shows as such, not as missing red.
    await expect(preview).toHaveAttribute('data-mode', '3d', { timeout: 20_000 });
  };
  // The band without its red bar: any red on the bottle is the seal's.
  const sealOnly = (seal: boolean) => {
    const design = withSeal('champagne-750');
    const template = design.collar.template;
    return {
      ...design,
      collar: {
        ...design.collar,
        template: { ...template, elements: [], seal: seal ? template.seal : null },
      },
    };
  };
  await open(sealOnly(false));
  await expect(preview).toHaveAttribute('data-revision', /[1-9]/);
  expect(await redPixels(page)).toBeLessThan(20);
  // With the seal: its red disc.
  await open(sealOnly(true));
  await expect.poll(() => redPixels(page), { timeout: 15_000 }).toBeGreaterThan(50);
});

/** The widest run of clearly red pixels in one row of page 2's picture, in mm. */
async function widestRedRunMm(bytes: Uint8Array): Promise<number> {
  const [, collar] = await inspectPdf(bytes);
  const placed = collar?.images[0];
  const pdf = await PDFDocument.load(bytes);
  const page = pdf.getPages()[1];
  const xObjects = page?.node.Resources()?.lookup(PDFName.of('XObject'), PDFDict);
  for (const ref of xObjects?.values() ?? []) {
    const stream = pdf.context.lookup(ref);
    if (!(stream instanceof PDFRawStream)) continue;
    if (stream.dict.get(PDFName.of('ColorSpace'))?.toString() !== '/DeviceRGB') continue;
    const width = stream.dict.lookup(PDFName.of('Width'), PDFNumber).asNumber();
    const height = stream.dict.lookup(PDFName.of('Height'), PDFNumber).asNumber();
    const inflated = new Uint8Array(
      await new Response(
        new Blob([stream.contents as Uint8Array<ArrayBuffer>])
          .stream()
          .pipeThrough(new DecompressionStream('deflate')),
      ).arrayBuffer(),
    );
    let widest = 0;
    for (let y = 0; y < height; y++) {
      let run = 0;
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 3;
        const red =
          (inflated[i] ?? 0) > 200 && (inflated[i + 1] ?? 0) < 60 && (inflated[i + 2] ?? 0) < 60;
        run = red ? run + 1 : 0;
        widest = Math.max(widest, run);
      }
    }
    return (widest / width) * (placed?.widthMm ?? 0);
  }
  throw new Error('no picture on page 2');
}

test("the shopper's seal photo sits 2 mm inside the seal, framed by the background colour", async ({
  page,
}) => {
  const bottleId = 'schlegel-750';
  // A plain red photo, so its width can be measured in the print.
  const photo = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 400;
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#ff0000';
      context.fillRect(0, 0, 400, 400);
    }
    return canvas.toDataURL('image/png');
  });
  const design = withCollarTemplate(bottleId);
  const withPhoto = {
    ...design,
    assets: { ...design.assets, me: { dataUrl: photo } },
    collar: {
      ...design.collar,
      background: '#ffffff',
      sealPhoto: 'me',
      template: {
        ...design.collar.template,
        elements: [],
        seal: { diameterMm: 36, photo: true, elements: [] },
      },
    },
  };
  await chooseFile(page, DESIGN_INPUT, 'collar.json', 'application/json', {
    text: JSON.stringify(withPhoto),
  });
  await expect(page.getByTestId('bottle-preview')).toHaveAttribute('data-bottle', bottleId);
  await page.getByRole('radio', { name: t('export:layout.shop') }).check();
  const { bytes } = await download(page, t('export:download'));
  // The owner's decision of 2026-12-07: a fixed 2 mm frame around the photo, on every bottle.
  const seal = collarSheet(bottleShape(bottleId))?.seal.diameterMm ?? 0;
  expect(await widestRedRunMm(bytes)).toBeCloseTo(seal - 2 * 2, 0);
});
