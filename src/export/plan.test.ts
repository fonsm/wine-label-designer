import { describe, expect, it } from 'vitest';
import { createEmptyDesign, type Design, type DesignElement } from '../model/schema';
import { PNG_DATA_URL } from '../model/testing/fixtures';
import {
  A4_PAPER,
  BLEED_MM,
  CROP_MARK_GAP_MM,
  CROP_MARK_LENGTH_MM,
  EXPORT_DPI,
  TEXT_EXPORT_DPI,
  fullCoverGeometry,
  mmToPx,
} from '../print/geometry';
import { planCollarExport, planLabelExport, type ImageSizeLookup, type PlacedItem } from './plan';
import { collarBand, collarPattern } from '../collar/geometry';
import { sealDiameterMm } from '../collar/seal';
import { collarSheet, type CollarSheet } from '../collar/sheet';
import { bottleShape } from '../templates/catalog';
import { referenceBordeaux } from '../templates/testing/referenceBottle';

const noImages: ImageSizeLookup = () => null;

function text(overrides: Partial<DesignElement> = {}): DesignElement {
  return {
    id: 'title',
    type: 'text',
    x: 10,
    y: 20,
    width: 70,
    height: 15,
    rotation: 0,
    opacity: 1,
    text: 'Riesling',
    style: {
      fontFamily: 'Playfair Display',
      fontSizePt: 18,
      fontWeight: 'normal',
      fontStyle: 'normal',
      color: '#000000',
      align: 'center',
      lineHeight: 1.2,
    },
    ...overrides,
  } as DesignElement;
}

function image(fit: 'cover' | 'contain' | 'stretch', box = { width: 20, height: 20 }) {
  return {
    id: 'photo',
    type: 'image',
    x: 5,
    y: 5,
    ...box,
    rotation: 0,
    opacity: 1,
    assetId: 'a1',
    style: { fit },
  } as DesignElement;
}

function design(elements: DesignElement[], labelSize = { widthMm: 90, heightMm: 120 }): Design {
  return {
    ...createEmptyDesign(),
    labelSize,
    assets: { a1: { dataUrl: PNG_DATA_URL } },
    elements,
  };
}

const sizeOf =
  (width: number, height: number): ImageSizeLookup =>
  () => ({ width, height });

function only<K extends PlacedItem['kind']>(items: PlacedItem[], kind: K) {
  const found = items.filter(
    (item): item is Extract<PlacedItem, { kind: K }> => item.kind === kind,
  );
  expect(found).toHaveLength(1);
  const [item] = found;
  if (!item) throw new Error('missing item');
  return item;
}

describe('planLabelExport: page', () => {
  it('print shop with bleed: the page is the label plus bleed on every side', () => {
    const plan = planLabelExport(design([]), { layout: 'shop', bleed: true }, noImages);
    expect(plan.page).toEqual({ widthMm: 90 + 2 * BLEED_MM, heightMm: 120 + 2 * BLEED_MM });
    expect(plan.trim).toEqual({ x: BLEED_MM, y: BLEED_MM, width: 90, height: 120 });
    expect(plan.clip).toEqual({ x: 0, y: 0, width: 96, height: 126 });
    expect(plan.cropMarks).toEqual([]);
  });

  it('print shop without bleed: the page is exactly the label, cut at the trim', () => {
    const plan = planLabelExport(design([]), { layout: 'shop', bleed: false }, noImages);
    expect(plan.page).toEqual({ widthMm: 90, heightMm: 120 });
    expect(plan.trim).toEqual({ x: 0, y: 0, width: 90, height: 120 });
    expect(plan.clip).toEqual(plan.trim);
  });

  it('own printer: the label is centred on A4 at true size', () => {
    const plan = planLabelExport(design([]), { layout: 'printer', bleed: true }, noImages);
    expect(plan.page).toEqual(A4_PAPER);
    expect(plan.trim).toEqual({ x: 60, y: 88.5, width: 90, height: 120 });
    expect(plan.clip).toEqual({ x: 57, y: 85.5, width: 96, height: 126 });
  });

  it('own printer: crop marks on the trim lines, outside the bleed', () => {
    for (const bleed of [true, false]) {
      const plan = planLabelExport(design([]), { layout: 'printer', bleed }, noImages);
      const { x, y, width, height } = plan.trim;
      const start = (bleed ? BLEED_MM : 0) + CROP_MARK_GAP_MM;
      expect(plan.cropMarks).toHaveLength(8);
      for (const mark of plan.cropMarks) {
        const horizontal = mark.y1 === mark.y2;
        // Along the mark: [from, to]; across it: the trim line it continues.
        const [from, to] = horizontal
          ? [Math.min(mark.x1, mark.x2), Math.max(mark.x1, mark.x2)]
          : [Math.min(mark.y1, mark.y2), Math.max(mark.y1, mark.y2)];
        const [trimStart, trimEnd] = horizontal ? [x, x + width] : [y, y + height];
        expect(horizontal ? [y, y + height] : [x, x + width]).toContain(
          horizontal ? mark.y1 : mark.x1,
        );
        expect(to - from).toBeCloseTo(CROP_MARK_LENGTH_MM, 9);
        // Starts `start` mm outside the trim (beyond the bleed) and points away from the label.
        const before = Math.abs(to - (trimStart - start)) < 1e-9;
        const after = Math.abs(from - (trimEnd + start)) < 1e-9;
        expect(before || after).toBe(true);
      }
    }
  });

  it('own printer: turns A4 sideways for a wide label', () => {
    const plan = planLabelExport(
      design([], { widthMm: 250, heightMm: 150 }),
      { layout: 'printer', bleed: true },
      noImages,
    );
    expect(plan.page).toEqual({ widthMm: A4_PAPER.heightMm, heightMm: A4_PAPER.widthMm });
  });

  it('own printer: a page just big enough for labels that do not fit on A4', () => {
    const plan = planLabelExport(
      design([], { widthMm: 300, heightMm: 300 }),
      { layout: 'printer', bleed: true },
      noImages,
    );
    const margin = BLEED_MM + CROP_MARK_GAP_MM + CROP_MARK_LENGTH_MM;
    expect(plan.page).toEqual({ widthMm: 300 + 2 * margin, heightMm: 300 + 2 * margin });
    expect(plan.trim.x).toBeCloseTo(margin, 9);
  });
});

describe('planLabelExport: elements', () => {
  it('places text at its size and position, as a 600 DPI picture', () => {
    const plan = planLabelExport(
      design([text({ rotation: 30, opacity: 0.5 })]),
      { layout: 'shop', bleed: true },
      noImages,
    );
    const item = only(plan.items, 'text');
    expect(item.frame).toEqual({ centerX: 3 + 10 + 35, centerY: 3 + 20 + 7.5, rotation: 30 });
    expect(item.box).toEqual({ x: -35, y: -7.5, width: 70, height: 15 });
    expect(item.opacity).toBe(0.5);
    expect(item.pixelWidth).toBe(mmToPx(70, TEXT_EXPORT_DPI));
    expect(item.pixelHeight).toBe(mmToPx(15, TEXT_EXPORT_DPI));
    expect(item.reach).toEqual({ left: 0, top: 0, right: 0, bottom: 0 });
  });

  it('a text with effects: its picture grows by how far they reach, so none is cut off', () => {
    const plain = text();
    if (plain.type !== 'text') throw new Error('expected text');
    const withEffects = {
      ...plain,
      style: {
        ...plain.style,
        outline: { color: '#ffffff', widthMm: 0.5 },
        shadow: { color: '#000000', offsetXMm: 1, offsetYMm: 2, blurMm: 0.5 },
      },
    };
    const plan = planLabelExport(design([withEffects]), { layout: 'shop', bleed: true }, noImages);
    const item = only(plan.items, 'text');
    // The text's own box stays where it is: the frame is its centre.
    expect(item.frame).toEqual({ centerX: 3 + 10 + 35, centerY: 3 + 20 + 7.5, rotation: 0 });
    expect(item.reach).toEqual({ left: 0.5, top: 0.5, right: 2, bottom: 3 });
    expect(item.box).toEqual({ x: -35.5, y: -8, width: 72.5, height: 18.5 });
    expect(item.pixelWidth).toBe(mmToPx(72.5, TEXT_EXPORT_DPI));
    expect(item.pixelHeight).toBe(mmToPx(18.5, TEXT_EXPORT_DPI));
  });

  it('keeps the design order (back to front)', () => {
    const plan = planLabelExport(
      design([image('stretch'), text()]),
      { layout: 'shop', bleed: false },
      sizeOf(100, 100),
    );
    expect(plan.items.map((item) => item.elementId)).toEqual(['photo', 'title']);
  });

  it('places large photos at 300 DPI, cropped like the editor (cover)', () => {
    const plan = planLabelExport(
      design([image('cover')]),
      { layout: 'shop', bleed: false },
      sizeOf(2000, 1000),
    );
    const item = only(plan.items, 'image');
    expect(item.crop).toEqual({ x: 500, y: 0, width: 1000, height: 1000 });
    expect(item.box).toEqual({ x: -10, y: -10, width: 20, height: 20 });
    expect(item.dpi).toEqual({ x: EXPORT_DPI, y: EXPORT_DPI });
    expect(item.pixelWidth).toBe(mmToPx(20, EXPORT_DPI));
    expect(item.pixelHeight).toBe(mmToPx(20, EXPORT_DPI));
  });

  it('never enlarges small photos: they keep their pixels and get a lower DPI', () => {
    const plan = planLabelExport(
      design([image('stretch')]),
      { layout: 'shop', bleed: false },
      sizeOf(100, 50),
    );
    const item = only(plan.items, 'image');
    expect(item.pixelWidth).toBe(100);
    expect(item.pixelHeight).toBe(50);
    expect(item.dpi.x).toBeCloseTo(100 / (20 / 25.4), 9);
    expect(item.dpi.y).toBeCloseTo(50 / (20 / 25.4), 9);
  });

  it('fits the whole photo inside its box (contain), centred', () => {
    const plan = planLabelExport(
      design([image('contain', { width: 40, height: 40 })]),
      { layout: 'shop', bleed: false },
      sizeOf(200, 100),
    );
    const item = only(plan.items, 'image');
    expect(item.box).toEqual({ x: -20, y: -10, width: 40, height: 20 });
    expect(item.crop).toEqual({ x: 0, y: 0, width: 200, height: 100 });
  });

  it('prints nothing for an empty photo spot', () => {
    const spot = { ...image('cover'), assetId: null } as DesignElement;
    const asked: string[] = [];
    const plan = planLabelExport(design([spot]), { layout: 'shop', bleed: false }, (assetId) => {
      asked.push(assetId);
      return { width: 100, height: 100 };
    });
    expect(plan.items).toEqual([]);
    expect(asked).toEqual([]);
  });

  it("a photo with an outline: cut to it, the outline over the element's whole box", () => {
    const base = image('cover', { width: 20, height: 30 });
    if (base.type !== 'image') throw new Error('expected an image');
    const arch = { ...base, style: { fit: 'cover' as const, clip: 'arch' as const } };
    const plan = planLabelExport(
      design([arch]),
      { layout: 'shop', bleed: false },
      sizeOf(200, 200),
    );
    const item = only(plan.items, 'image');
    expect(item.clip).toEqual({ shape: 'arch', box: { x: -10, y: -15, width: 20, height: 30 } });
    // A rectangle (or none) needs no cut.
    const rect = { ...arch, style: { fit: 'cover' as const, clip: 'rect' as const } };
    const plain = planLabelExport(design([rect]), { layout: 'shop', bleed: false }, sizeOf(9, 9));
    expect(only(plain.items, 'image').clip).toBeUndefined();
  });

  it('leaves out images that could not be decoded', () => {
    const plan = planLabelExport(
      design([image('cover')]),
      { layout: 'shop', bleed: false },
      noImages,
    );
    expect(plan.items).toEqual([]);
  });

  it('keeps shapes as vector drawings', () => {
    const frame: DesignElement = {
      id: 'frame',
      type: 'shape',
      shape: 'rect',
      x: 5,
      y: 5,
      width: 80,
      height: 110,
      rotation: 0,
      opacity: 1,
      style: { fill: null, stroke: '#7b1e3a', strokeWidthMm: 0.5, cornerRadiusMm: 2 },
    };
    const plan = planLabelExport(design([frame]), { layout: 'shop', bleed: false }, noImages);
    const item = only(plan.items, 'shape');
    expect(item.box).toEqual({ x: -40, y: -55, width: 80, height: 110 });
    expect(item.frame).toEqual({ centerX: 45, centerY: 60, rotation: 0 });
    expect(item.element).toBe(frame);
  });
});

describe('planCollarExport (page 2: the collar label)', () => {
  const withCollar = (bottleId: string, enabled = true): Design => ({
    ...createEmptyDesign(),
    bottleId,
    collar: { enabled, text: 'Cuvée Anna', background: '#7b1e3a' },
  });
  const box = (points: { x: number; y: number }[]) => ({
    minX: Math.min(...points.map((p) => p.x)),
    maxX: Math.max(...points.map((p) => p.x)),
    minY: Math.min(...points.map((p) => p.y)),
    maxY: Math.max(...points.map((p) => p.y)),
  });

  it('is null when the collar is switched off', () => {
    const design = withCollar('champagne-750', false);
    expect(
      planCollarExport(design, bottleShape(design.bottleId), { layout: 'shop', bleed: true }),
    ).toBeNull();
  });

  it('is null for a bottle without a collar position', () => {
    const bottle = { ...bottleShape('champagne-750'), collar: null };
    expect(
      planCollarExport(withCollar('champagne-750'), bottle, { layout: 'shop', bleed: true }),
    ).toBeNull();
  });

  for (const bleed of [true, false]) {
    it(`shop layout, bleed ${bleed ? 'on' : 'off'}: the page is the shape plus the bleed`, () => {
      const bottle = bottleShape('champagne-750');
      const plan = planCollarExport(withCollar(bottle.id), bottle, { layout: 'shop', bleed });
      if (!plan) throw new Error('no plan');
      const band = collarBand(bottle);
      if (!band) throw new Error('no band');
      const pattern = collarPattern(band);
      const grow = bleed ? BLEED_MM : 0;
      const area = box(plan.printArea);
      expect(area.minX).toBeCloseTo(0, 6);
      expect(area.minY).toBeCloseTo(0, 6);
      expect(plan.page.widthMm).toBeCloseTo(area.maxX, 6);
      expect(plan.page.heightMm).toBeCloseTo(area.maxY, 6);
      const cut = box(plan.cutLine);
      expect(cut.maxX - cut.minX).toBeCloseTo(pattern.widthMm, 3);
      expect(cut.minX).toBeGreaterThanOrEqual(grow - 1e-6);
      // For a print shop the cut line is the die line, in its own spot colour.
      expect(plan.cutLineStyle).toBe('die');
    });
  }

  it('printer layout: on A4 (landscape if wider), centred, with the cut line drawn', () => {
    const bottle = bottleShape('champagne-750');
    const plan = planCollarExport(withCollar(bottle.id), bottle, {
      layout: 'printer',
      bleed: true,
    });
    if (!plan) throw new Error('no plan');
    expect([plan.page.widthMm, plan.page.heightMm].sort((a, b) => a - b)).toEqual([
      A4_PAPER.widthMm,
      A4_PAPER.heightMm,
    ]);
    const area = box(plan.printArea);
    expect((area.minX + area.maxX) / 2).toBeCloseTo(plan.page.widthMm / 2, 6);
    expect((area.minY + area.maxY) / 2).toBeCloseTo(plan.page.heightMm / 2, 6);
    expect(plan.cutLineStyle).toBe('print');
  });

  // A cone (Champagne) and a straight neck (the reference Bordeaux, test data).
  for (const [bottleId, shape] of [
    ['champagne-750', () => bottleShape('champagne-750')],
    ['reference-bordeaux', () => referenceBordeaux()],
  ] as const) {
    it(`${bottleId}: a template with a seal adds the seal on the band to the page and the cut`, () => {
      const bottle = shape();
      const plain = withCollar(bottleId);
      const template = { id: 'gold', widthMm: 40, heightMm: 15, elements: [] };
      const sealed: Design = {
        ...plain,
        collar: {
          ...plain.collar,
          template: { ...template, seal: { photo: false } },
        },
      };
      const options = { layout: 'shop', bleed: true } as const;
      const without = planCollarExport(
        { ...plain, collar: { ...plain.collar, template: { ...template, seal: null } } },
        bottle,
        options,
      );
      const withSeal = planCollarExport(sealed, bottle, options);
      if (!without || !withSeal) throw new Error('no plan');
      const diameter = sealDiameterMm(bottle);
      expect(withSeal.sheet.seal.diameterMm).toBeCloseTo(diameter, 6);
      // The cut runs around the seal: its lowest point is the seal's, on the page; without a
      // seal the cut stays above it.
      const sealBottom = (plan: typeof withSeal) =>
        plan.picture.y - plan.frame.y + plan.sheet.seal.centre.y + diameter / 2;
      expect(box(withSeal.cutLine).maxY).toBeCloseTo(sealBottom(withSeal), 1);
      expect(box(without.cutLine).maxY).toBeLessThan(sealBottom(without) - 1);
      expect(withSeal.page.heightMm).toBeGreaterThan(without.page.heightMm);
      expect(withSeal.page.widthMm).toBeCloseTo(without.page.widthMm, 6);
      expect(box(withSeal.printArea).maxY).toBeCloseTo(withSeal.page.heightMm, 6);
    });
  }

  it('places the picture over the whole printed area, at the export resolution', () => {
    // A straight, cylindrical neck: the reference Bordeaux (test data).
    const bottle = referenceBordeaux();
    const plan = planCollarExport(withCollar(bottle.id), bottle, { layout: 'shop', bleed: true });
    if (!plan) throw new Error('no plan');
    const area = box(plan.printArea);
    expect(plan.picture).toEqual({
      x: area.minX,
      y: area.minY,
      width: area.maxX - area.minX,
      height: area.maxY - area.minY,
    });
    expect(plan.pixelWidth).toBe(mmToPx(plan.picture.width, EXPORT_DPI));
    expect(plan.pixelHeight).toBe(mmToPx(plan.picture.height, EXPORT_DPI));
    expect(plan.sheet.pattern.kind).toBe('strip');
  });

  // The plan lies on the bottle's collar sheet (src/collar/sheet.ts), as the template is designed.
  for (const [bottleId, shape] of [
    ['champagne-750', () => bottleShape('champagne-750')],
    ['schlegel-750', () => bottleShape('schlegel-750')],
    ['reference-bordeaux', () => referenceBordeaux()],
  ] as const) {
    for (const seal of [false, true]) {
      for (const options of [
        { layout: 'shop', bleed: true },
        { layout: 'shop', bleed: false },
        { layout: 'printer', bleed: true },
        { layout: 'printer', bleed: false },
      ] as const) {
        it(`${bottleId}, seal ${seal ? 'on' : 'off'}, ${options.layout} layout, bleed ${options.bleed ? 'on' : 'off'}: the sheet's outline, placed on the page`, () => {
          const bottle = shape();
          const plain = withCollar(bottleId);
          const design: Design = {
            ...plain,
            collar: {
              ...plain.collar,
              template: {
                id: 'gold',
                widthMm: 40,
                heightMm: 15,
                elements: [],
                seal: seal ? { photo: false } : null,
              },
            },
          };
          const plan = planCollarExport(design, bottle, options);
          const sheet = collarSheet(bottle);
          if (!plan || !sheet) throw new Error('no plan');
          // The bottle's own sheet (its outlines are functions, compared below by their points).
          const measures = (each: CollarSheet) => ({
            pattern: each.pattern,
            origin: each.origin,
            widthMm: each.widthMm,
            heightMm: each.heightMm,
            seal: each.seal,
            frontTop: each.frontTop,
          });
          expect(measures(plan.sheet)).toEqual(measures(sheet));
          // The picture's frame is its area in the sheet's coordinates, at the same size.
          expect(plan.frame.width).toBeCloseTo(plan.picture.width, 9);
          expect(plan.frame.height).toBeCloseTo(plan.picture.height, 9);
          const onPage = (points: { x: number; y: number }[]) =>
            points.map((point) => ({
              x: point.x - plan.frame.x + plan.picture.x,
              y: point.y - plan.frame.y + plan.picture.y,
            }));
          const close = (actual: { x: number; y: number }[], expected: typeof actual) => {
            expect(actual).toHaveLength(expected.length);
            actual.forEach((point, index) => {
              expect(point.x).toBeCloseTo(expected[index]?.x ?? NaN, 9);
              expect(point.y).toBeCloseTo(expected[index]?.y ?? NaN, 9);
            });
          };
          close(plan.cutLine, onPage(sheet.outline(seal, 0)));
          close(plan.printArea, onPage(sheet.outline(seal, options.bleed ? BLEED_MM : 0)));
          // The frame is the printed area's box on the sheet.
          const area = box(sheet.outline(seal, options.bleed ? BLEED_MM : 0));
          expect(plan.frame.x).toBeCloseTo(area.minX, 9);
          expect(plan.frame.y).toBeCloseTo(area.minY, 9);
        });
      }
    }
  }
});

describe('planLabelExport: graphics', () => {
  it('draws a graphic as a sharp picture, like text (600 dpi)', () => {
    const graphic = {
      id: 'g',
      type: 'graphic',
      x: 10,
      y: 10,
      width: 25.4,
      height: 12.7,
      rotation: 0,
      opacity: 1,
      graphicId: 'grapes',
      style: { color: '#000000', fit: 'contain' },
    } as DesignElement;
    const plan = planLabelExport(design([graphic]), { layout: 'shop', bleed: true }, noImages);
    expect(plan.items[0]).toMatchObject({ kind: 'graphic', pixelWidth: 600, pixelHeight: 300 });
  });
});

describe('planLabelExport: a full cover (the fixed panel left of the design)', () => {
  const size = { widthMm: 247, heightMm: 110, panelWidthMm: 127 };
  const result = fullCoverGeometry(size, bottleShape('schlegel-750'));
  if ('problem' in result) throw new Error(result.problem);
  const cover = result;
  const photo = { ...image('stretch', { width: 126, height: 116 }), x: -3, y: -3 };
  const plan = (bleed: boolean, layout: 'shop' | 'printer' = 'shop') =>
    planLabelExport(
      design([photo, text()], cover.designArea),
      { layout, bleed },
      () => ({ width: 3000, height: 2800 }),
      cover,
    );

  it('makes one page of the whole label, with bleed all around', () => {
    expect(plan(true).page).toEqual({ widthMm: 253, heightMm: 116 });
    expect(plan(true).trim).toEqual({ x: 3, y: 3, width: 247, height: 110 });
    expect(plan(false).page).toEqual({ widthMm: 247, heightMm: 110 });
  });

  it('places the panel on the left with its bleed, as a 600 dpi picture', () => {
    const { panel } = plan(true);
    expect(panel?.box).toEqual({ x: 0, y: 0, width: 130, height: 116 });
    expect(panel?.bleedMm).toBe(BLEED_MM);
    expect(panel?.pixelWidth).toBe(mmToPx(130, TEXT_EXPORT_DPI));
    expect(panel?.pixelHeight).toBe(mmToPx(116, TEXT_EXPORT_DPI));
    expect(plan(false).panel?.box).toEqual({ x: 0, y: 0, width: 127, height: 110 });
  });

  it('moves the design right of the panel', () => {
    const [, title] = plan(true).items;
    // The design's own 0, 0 is the design area's corner.
    expect(title?.frame.centerX).toBe(3 + 127 + 10 + 70 / 2);
    expect(title?.frame.centerY).toBe(3 + 20 + 15 / 2);
  });

  it('cuts the design at the panel: nothing of it can cover the mandatory details', () => {
    // The photo reaches 3 mm over each edge of the design area; only the outer ones are bleed.
    expect(plan(true).clip).toEqual({ x: 130, y: 0, width: 123, height: 116 });
    expect(plan(false).clip).toEqual({ x: 127, y: 0, width: 120, height: 110 });
  });

  it('puts the crop marks around the whole label', () => {
    const { cropMarks, trim } = plan(true, 'printer');
    const xs = cropMarks.filter((mark) => mark.x1 === mark.x2).map((mark) => mark.x1);
    expect(new Set(xs)).toEqual(new Set([trim.x, trim.x + 247]));
  });

  it('refuses a design of another size than the design area', () => {
    const wrong = design([], { widthMm: 90, heightMm: 120 });
    expect(() => planLabelExport(wrong, { layout: 'shop', bleed: true }, noImages, cover)).toThrow(
      /design area/,
    );
  });

  it('has no panel for a normal label', () => {
    expect(planLabelExport(design([]), { layout: 'shop', bleed: true }, noImages).panel).toBeNull();
  });
});
