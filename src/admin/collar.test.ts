// Collar templates in the admin: the bottle's collar (with the shop's height), its fixed front
// area, and the designer's document for a collar template.
import { describe, expect, it } from 'vitest';
import { collarBand, collarPattern } from '../collar/geometry';
import { collarFrontArea } from '../collar/template';
import { bottleShape } from '../templates/catalog';
import type { AdminBottle } from './api';
import { collarArea, collarBottle, collarDesign, collarElements } from './collar';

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

describe('collarArea', () => {
  it("is the collar's front area, to a tenth of a millimetre", () => {
    const bottle = collarBottle(riesling);
    if (!bottle) throw new Error('no collar');
    const band = collarBand(bottle);
    if (!band) throw new Error('no band');
    const exact = collarFrontArea(band, collarPattern(band));
    const area = collarArea(bottle);
    expect(area.widthMm).toBeCloseTo(exact.widthMm, 1);
    expect(area.heightMm).toBeCloseTo(exact.heightMm, 1);
    expect(Math.round(area.widthMm * 10)).toBe(area.widthMm * 10);
  });
});

describe('collarDesign (the designer works on the front area)', () => {
  const area = { widthMm: 60, heightMm: 20 };

  it('a new template: an empty front area on the bottle', () => {
    const design = collarDesign(null, area, 'schlegel-750');
    expect(design.labelSize).toEqual(area);
    expect(design.bottleId).toBe('schlegel-750');
    expect(design.elements).toEqual([]);
  });

  it('a template made for another size: its elements stay centred', () => {
    const design = collarDesign(
      { background: '#ffffff', seal: null, widthMm: 50, heightMm: 16, elements: [bar] },
      area,
      'schlegel-750',
    );
    expect(design.elements[0]).toMatchObject({ x: 10, y: 5, width: 40, height: 10 });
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
