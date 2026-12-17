// Collar templates in the admin: the bottle's collar (with the shop's height), its fixed front
// area, and the designer's document for a collar template.
import { describe, expect, it } from 'vitest';
import { bottleShape } from '../templates/catalog';
import type { AdminBottle } from './api';
import { collarBottle, collarDesign, collarElements } from './collar';
import { collarSheet } from '../collar/sheet';

const riesling: AdminBottle = {
  id: 'gid://shopify/Metaobject/3',
  handle: 'riesling',
  name: 'Riesling',
  shape: 'schlegel-750',
  labelSize: null,
  templateIds: [],
  collar: true,
  collarHeightMm: null,
  collarTemplateIds: [],
  glassColor: null,
  capsuleColor: null,
};

const bar = {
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
} as const;

describe('collarBottle', () => {
  it('is null when the shop does not offer the collar label on the bottle', () => {
    expect(collarBottle({ ...riesling, collar: false })).toBeNull();
  });

  it("uses the bottle's built-in collar height, or the shop's when it fits", () => {
    const builtIn = bottleShape('schlegel-750');
    expect(collarBottle(riesling)?.collar).toEqual(builtIn.collar);
    expect(collarBottle({ ...riesling, collarHeightMm: 30 })?.collar).toEqual({ heightMm: 30 });
    // Too high to lie flat: the built-in height, as in the shop.
    expect(collarBottle({ ...riesling, collarHeightMm: 500 })?.collar).toEqual(builtIn.collar);
  });
});

describe('collarDesign (the designer works on the collar sheet, as printed)', () => {
  const shape = collarBottle(riesling);
  const sheet = shape && collarSheet(shape);
  if (!sheet) throw new Error('no sheet');

  it("a new template: an empty sheet, the size of the bottle's collar sheet", () => {
    const design = collarDesign(null, sheet, 'schlegel-750');
    expect(design.labelSize).toEqual({ widthMm: sheet.widthMm, heightMm: sheet.heightMm });
    expect(design.bottleId).toBe('schlegel-750');
    expect(design.elements).toEqual([]);
  });

  it("a template made for another bottle's sheet: its elements stay centred", () => {
    const design = collarDesign(
      {
        background: '#ffffff',
        seal: null,
        widthMm: sheet.widthMm - 20,
        heightMm: sheet.heightMm - 10,
        elements: [bar],
      },
      sheet,
      'schlegel-750',
    );
    expect(design.elements[0]).toMatchObject({ x: 15, y: 8, width: 40, height: 10 });
  });
});

describe('collarElements (what a collar template can hold)', () => {
  it('keeps texts, shapes and graphics; refuses a design with a photo', () => {
    expect(collarElements([bar])).toEqual([bar]);
    expect(
      collarElements([
        bar,
        { ...bar, id: 'photo', type: 'image', assetId: 'a', style: { fit: 'cover' } },
      ]),
    ).toBeNull();
  });
});
